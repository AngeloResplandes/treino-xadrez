import { EngineError } from '../error'
import { decodePolicy, encodeBoard, type Policy } from './encoding'
import type { MaiaCommand, MaiaEvent } from './protocol'

export type MaiaWorker = {
  postMessage(command: MaiaCommand): void
  terminate(): void
  onmessage: ((event: { data: MaiaEvent }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export type PolicyRequest = { fen: string; rating: number }

type Pending = { settle: (event: MaiaEvent) => void; fail: (error: Error) => void; keepAlive: () => void }

const spawn = () => new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' }) as MaiaWorker

/** Conversa com o worker do Maia-3. Atende um pedido por vez, na ordem em que chegam. */
export class MaiaClient {
  /** Verdadeiro quando o modelo já está na memória. */
  ready = false

  private worker: MaiaWorker | null = null
  private loading: Promise<void> | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private readonly listeners = new Set<(fraction: number) => void>()

  constructor(
    private readonly createWorker: () => MaiaWorker = spawn,
    private readonly timeoutMs = 10_000,
    private readonly stallMs = 30_000,
  ) {}

  /** Baixa e prepara o modelo. Chamadas simultâneas dividem o mesmo download. */
  async load(onProgress?: (fraction: number) => void): Promise<void> {
    if (onProgress) this.listeners.add(onProgress)
    this.loading ??= this.start()
    try {
      await this.loading
    } finally {
      if (onProgress) this.listeners.delete(onProgress)
    }
  }

  policy(request: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    const answer = this.queue.then(() => this.predictWithRetry(request, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.loading = null
    this.ready = false
    this.pending?.fail(new EngineError('O Maia-3 foi encerrado.'))
  }

  private async start(): Promise<void> {
    try {
      const worker = this.createWorker()
      worker.onmessage = ({ data }) => {
        if (data.type !== 'progress') return this.pending?.settle(data)
        this.pending?.keepAlive()
        for (const listener of this.listeners) listener(data.fraction)
      }
      worker.onerror = () => this.pending?.fail(new EngineError('O worker do Maia-3 não carregou.'))
      this.worker = worker
      await this.ask({ type: 'load' }, this.stallMs)
      this.ready = true
    } catch (error) {
      this.dispose()
      throw error
    }
  }

  /** Se o modelo travar, recarrega e tenta só mais uma vez. */
  private async predictWithRetry(request: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    signal.throwIfAborted()
    try {
      return await this.predict(request, signal)
    } catch {
      signal.throwIfAborted()
      this.dispose()
      return await this.predict(request, signal)
    }
  }

  private async predict({ fen, rating }: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    await this.load()
    signal.throwIfAborted()
    const event = await this.ask({ type: 'predict', tokens: encodeBoard(fen), rating }, this.timeoutMs)
    signal.throwIfAborted()
    if (event.type !== 'prediction') throw new EngineError(`Resposta inesperada do Maia-3: ${event.type}`)
    return decodePolicy(fen, event.moveLogits, event.valueLogits)
  }

  /** O limite de espera recomeça a cada avanço do download, para não punir conexões lentas. */
  private ask(command: MaiaCommand, timeoutMs: number): Promise<MaiaEvent> {
    return new Promise((resolve, reject) => {
      const expire = () => this.pending?.fail(new EngineError('O Maia-3 não respondeu.'))
      let timer = setTimeout(expire, timeoutMs)
      const finish = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        settle: (event) => {
          finish()
          if (event.type === 'error') reject(new EngineError(event.message))
          else resolve(event)
        },
        fail: (error) => {
          finish()
          reject(error)
        },
        keepAlive: () => {
          clearTimeout(timer)
          timer = setTimeout(expire, timeoutMs)
        },
      }
      this.worker!.postMessage(command)
    })
  }
}
