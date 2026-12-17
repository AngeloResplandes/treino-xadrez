export type UciWorker = {
  postMessage(command: string): void
  terminate(): void
  onmessage: ((event: { data: string }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export type Search = {
  /** Lances em UCI desde a posição inicial. */
  moves: string[]
  movetimeMs: number
  /** Limite de força, de 1320 a 3190. Null joga com força máxima. */
  elo: number | null
}

export class EngineError extends Error {}

type Pending = { matches: (line: string) => boolean; resolve: (line: string) => void; reject: (error: Error) => void }

const ENGINE_URL = `${import.meta.env.BASE_URL}engines/stockfish-19-lite-single.js`

/** Conversa em UCI com um único worker. Atende um pedido por vez, na ordem em que chegam. */
export class StockfishClient {
  private worker: UciWorker | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly createWorker: () => UciWorker = () => new Worker(ENGINE_URL) as UciWorker,
    private readonly timeoutMs = 10_000,
  ) {}

  bestMove(search: Search, signal: AbortSignal): Promise<string> {
    const answer = this.queue.then(() => this.searchWithRetry(search, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.pending?.reject(new EngineError('O motor foi encerrado.'))
  }

  /** Se o motor travar, reinicia o worker e tenta só mais uma vez. */
  private async searchWithRetry(search: Search, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted()
    try {
      return await this.search(search, signal)
    } catch {
      signal.throwIfAborted()
      this.dispose()
      try {
        return await this.search(search, signal)
      } catch (error) {
        signal.throwIfAborted()
        this.dispose()
        throw error
      }
    }
  }

  private async search({ moves, movetimeMs, elo }: Search, signal: AbortSignal): Promise<string> {
    if (!this.worker) await this.start()
    const strength = [`setoption name UCI_LimitStrength value ${elo !== null}`]
    if (elo !== null) strength.push(`setoption name UCI_Elo value ${elo}`)
    await this.ask([...strength, 'isready'], (line) => line === 'readyok', this.timeoutMs)
    signal.throwIfAborted()

    // Ao cancelar, espera o "bestmove" que responde ao "stop". Sem isso, ele seria lido pelo pedido seguinte.
    const stop = () => this.worker?.postMessage('stop')
    signal.addEventListener('abort', stop)
    try {
      const position = moves.length > 0 ? `position startpos moves ${moves.join(' ')}` : 'position startpos'
      const line = await this.ask(
        [position, `go movetime ${movetimeMs}`],
        (text) => text.startsWith('bestmove'),
        this.timeoutMs + movetimeMs,
      )
      signal.throwIfAborted()
      const move = line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/)?.[1]
      if (!move) throw new EngineError(`Resposta inesperada do motor: ${line}`)
      return move
    } finally {
      signal.removeEventListener('abort', stop)
    }
  }

  private async start(): Promise<void> {
    const worker = this.createWorker()
    worker.onmessage = ({ data }) => {
      for (const line of data.split('\n')) {
        if (this.pending?.matches(line)) this.pending.resolve(line)
      }
    }
    worker.onerror = () => this.pending?.reject(new EngineError('O motor não carregou.'))
    this.worker = worker
    await this.ask(['uci'], (line) => line === 'uciok', this.timeoutMs)
  }

  private ask(commands: string[], matches: Pending['matches'], timeoutMs: number): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => this.pending?.reject(new EngineError('O motor não respondeu.')), timeoutMs)
      const settle = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        matches,
        resolve: (line) => (settle(), resolve(line)),
        reject: (error) => (settle(), reject(error)),
      }
      for (const command of commands) this.worker!.postMessage(command)
    })
  }
}
