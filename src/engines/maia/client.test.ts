import { describe, expect, it, vi } from 'vitest'
import { START_FEN } from '../../game/game'
import { EngineError } from '../error'
import { MaiaClient, type MaiaWorker } from './client'
import { moveIndex, VOCABULARY_SIZE } from './encoding'
import type { MaiaCommand, MaiaEvent } from './protocol'

const request = { fen: START_FEN, rating: 1500 }
const never = new AbortController().signal

const favouring = (uci: string): MaiaEvent => {
  const moveLogits = new Float32Array(VOCABULARY_SIZE)
  moveLogits[moveIndex(uci, 'w')] = 20
  return { type: 'prediction', moveLogits, valueLogits: new Float32Array(3) }
}

type Reply = (event: MaiaEvent) => void

/** Worker falso: cada teste decide como ele responde. */
function fakeWorker(onPredict: (reply: Reply) => void, onLoad: (reply: Reply) => void = (reply) => reply({ type: 'ready' })) {
  const sent: MaiaCommand[] = []
  const worker: MaiaWorker = {
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
    postMessage(command) {
      sent.push(command)
      const reply: Reply = (data) => queueMicrotask(() => worker.onmessage?.({ data }))
      if (command.type === 'load') onLoad(reply)
      else onPredict(reply)
    },
  }
  return { worker, sent }
}

const best = async (policy: ReturnType<MaiaClient['policy']>) =>
  (await policy).moves.reduce((top, move) => (move.probability > top.probability ? move : top)).uci

describe('MaiaClient', () => {
  it('carrega uma vez, informa o progresso e responde', async () => {
    const { worker, sent } = fakeWorker(
      (reply) => reply(favouring('e2e4')),
      (reply) => (reply({ type: 'progress', fraction: 0.5 }), reply({ type: 'ready' })),
    )
    const client = new MaiaClient(() => worker)
    const onProgress = vi.fn()
    await Promise.all([client.load(onProgress), client.load()])
    expect(client.ready).toBe(true)
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(0.5)
    expect(await best(client.policy(request, never))).toBe('e2e4')
    expect(sent.map((command) => command.type)).toEqual(['load', 'predict'])
  })

  it('permite tentar de novo quando o download falha', async () => {
    const broken = fakeWorker(
      () => undefined,
      (reply) => reply({ type: 'error', message: 'sem rede' }),
    )
    const healthy = fakeWorker((reply) => reply(favouring('e2e4')))
    const workers = [broken.worker, healthy.worker]
    const client = new MaiaClient(() => workers.shift()!)
    await expect(client.load()).rejects.toThrow('sem rede')
    expect(client.ready).toBe(false)
    await client.load()
    expect(client.ready).toBe(true)
  })

  it('só desiste do download quando ele para de avançar', async () => {
    const slow = fakeWorker(
      () => undefined,
      (reply) => {
        for (const delay of [15, 30, 45]) setTimeout(() => reply({ type: 'progress', fraction: delay / 60 }), delay)
        setTimeout(() => reply({ type: 'ready' }), 60)
      },
    )
    await expect(new MaiaClient(() => slow.worker, 25, 25).load()).resolves.toBeUndefined()
    const stuck = fakeWorker(
      () => undefined,
      () => undefined,
    )
    await expect(new MaiaClient(() => stuck.worker, 25, 25).load()).rejects.toThrow(EngineError)
  })

  it('não entrega a resposta de um pedido cancelado', async () => {
    const abort = new AbortController()
    const replies = [favouring('a2a3'), favouring('d2d4')]
    const { worker } = fakeWorker((reply) => {
      abort.abort()
      reply(replies.shift()!)
    })
    const client = new MaiaClient(() => worker)
    const cancelled = client.policy(request, abort.signal)
    const next = client.policy(request, never)
    await expect(cancelled).rejects.toThrow()
    expect(await best(next)).toBe('d2d4')
  })

  it('recarrega uma vez quando trava e depois desiste', async () => {
    const stuck = fakeWorker(() => undefined)
    const healthy = fakeWorker((reply) => reply(favouring('e2e4')))
    const workers = [stuck.worker, healthy.worker]
    expect(await best(new MaiaClient(() => workers.shift()!, 20).policy(request, never))).toBe('e2e4')
    expect(stuck.worker.terminate).toHaveBeenCalledOnce()

    const createWorker = vi.fn(() => fakeWorker(() => undefined).worker)
    await expect(new MaiaClient(createWorker, 20).policy(request, never)).rejects.toThrow(EngineError)
    expect(createWorker).toHaveBeenCalledTimes(2)
  })
})
