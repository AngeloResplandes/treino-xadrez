import { describe, expect, it, vi } from 'vitest'
import { EngineError } from './error'
import { parseScore, StockfishClient, type UciWorker } from './stockfish'

const search = { moves: ['e2e4'], movetimeMs: 10, elo: 2075 }
const never = new AbortController().signal

/** Worker falso: responde ao protocolo e deixa cada teste decidir o que acontece no "go". */
function fakeWorker(onGo: (reply: (line: string) => void) => void, onStop?: (reply: (line: string) => void) => void) {
  const sent: string[] = []
  const worker: UciWorker = {
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
    postMessage(command) {
      sent.push(command)
      const reply = (line: string) => queueMicrotask(() => worker.onmessage?.({ data: line }))
      if (command === 'uci') reply('uciok')
      if (command === 'isready') reply('readyok')
      if (command.startsWith('go')) onGo(reply)
      if (command === 'stop') onStop?.(reply)
    },
  }
  return { worker, sent }
}

describe('StockfishClient', () => {
  it('envia força e posição e devolve o lance', async () => {
    const { worker, sent } = fakeWorker((reply) => reply('bestmove e7e5 ponder g1f3'))
    await expect(new StockfishClient(() => worker).bestMove(search, never)).resolves.toBe('e7e5')
    expect(sent).toEqual([
      'uci',
      'setoption name UCI_LimitStrength value true',
      'setoption name UCI_Elo value 2075',
      'isready',
      'position startpos moves e2e4',
      'go movetime 10',
    ])
  })

  it('desliga o limite de força quando elo é null', async () => {
    const { worker, sent } = fakeWorker((reply) => reply('bestmove a7a8q'))
    await expect(new StockfishClient(() => worker).bestMove({ ...search, elo: null }, never)).resolves.toBe('a7a8q')
    expect(sent).toContain('setoption name UCI_LimitStrength value false')
    expect(sent.some((command) => command.includes('UCI_Elo'))).toBe(false)
  })

  it('atende um pedido por vez', async () => {
    const replies = ['bestmove e7e5', 'bestmove c7c5']
    const { worker, sent } = fakeWorker((reply) => reply(replies.shift()!))
    const client = new StockfishClient(() => worker)
    await expect(Promise.all([client.bestMove(search, never), client.bestMove(search, never)])).resolves.toEqual([
      'e7e5',
      'c7c5',
    ])
    expect(sent.filter((command) => command === 'uci')).toHaveLength(1)
  })

  it('ao cancelar, descarta a resposta antiga antes do próximo pedido', async () => {
    let searches = 0
    const abort = new AbortController()
    const { worker } = fakeWorker(
      (reply) => (++searches === 1 ? abort.abort() : reply('bestmove c7c5')),
      (reply) => reply('bestmove e7e5'),
    )
    const client = new StockfishClient(() => worker)
    const cancelled = client.bestMove(search, abort.signal)
    const next = client.bestMove(search, never)
    await expect(cancelled).rejects.toThrow()
    await expect(next).resolves.toBe('c7c5')
  })

  it('reinicia uma vez quando o motor trava', async () => {
    const stuck = fakeWorker(() => undefined)
    const healthy = fakeWorker((reply) => reply('bestmove e7e5'))
    const workers = [stuck.worker, healthy.worker]
    const client = new StockfishClient(() => workers.shift()!, 20)
    await expect(client.bestMove(search, never)).resolves.toBe('e7e5')
    expect(stuck.worker.terminate).toHaveBeenCalledOnce()
  })

  it('desiste depois da segunda falha', async () => {
    const createWorker = vi.fn(() => fakeWorker(() => undefined).worker)
    await expect(new StockfishClient(createWorker, 20).bestMove(search, never)).rejects.toThrow(EngineError)
    expect(createWorker).toHaveBeenCalledTimes(2)
  })

  it('avalia em força máxima, do ponto de vista das brancas', async () => {
    const { worker, sent } = fakeWorker((reply) => {
      reply('info depth 1 seldepth 2 score cp 80 nodes 20 pv e7e5')
      reply('info depth 9 score cp 999 lowerbound nodes 900')
      reply('info depth 10 seldepth 14 score cp 35 nodes 999 pv c7c5 g1f3 d7d6')
      reply('bestmove c7c5 ponder g1f3')
    })
    const analysis = await new StockfishClient(() => worker).analyse({ moves: ['e2e4'], movetimeMs: 10, depth: 14 }, never)
    expect(analysis).toEqual({ score: { kind: 'cp', value: -35 }, best: 'c7c5', line: ['c7c5', 'g1f3', 'd7d6'] })
    expect(sent).toContain('go depth 14 movetime 10')
    expect(sent).toContain('setoption name UCI_LimitStrength value false')
  })

  it('limpa a memória do motor quando um bot joga depois de uma avaliação', async () => {
    const { worker, sent } = fakeWorker((reply) => {
      reply('info depth 1 score cp 0')
      reply('bestmove e7e5')
    })
    const client = new StockfishClient(() => worker)
    const resets = () => sent.filter((command) => command === 'ucinewgame').length
    await client.bestMove(search, never)
    expect(resets()).toBe(0)
    await client.analyse(search, never)
    await client.bestMove(search, never)
    expect(resets()).toBe(1)
    await client.bestMove(search, never)
    expect(resets()).toBe(1)
  })
})

describe('parseScore', () => {
  it('lê mate e ignora linhas sem avaliação', () => {
    expect(parseScore('info depth 5 score mate 2 pv h5f7', true)).toEqual({ kind: 'mate', value: 2 })
    expect(parseScore('info depth 5 score mate -2 pv h5f7', false)).toEqual({ kind: 'mate', value: 2 })
    expect(parseScore('info string NNUE evaluation', true)).toBeNull()
    expect(parseScore('bestmove e2e4', true)).toBeNull()
  })
})
