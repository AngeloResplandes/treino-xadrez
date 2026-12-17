import type { Score } from '../analysis/winChance'
import { EngineError } from './error'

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

export type Analysis = {
  /** Do ponto de vista das brancas. */
  score: Score
  /** Melhor lance em UCI. */
  best: string
}

type Pending = {
  matches: (line: string) => boolean
  onLine?: (line: string) => void
  resolve: (line: string) => void
  reject: (error: Error) => void
}

const ENGINE_URL = `${import.meta.env.BASE_URL}engines/stockfish-19-lite-single.js`

/** Conversa em UCI com um único worker. Atende um pedido por vez, na ordem em que chegam. */
export class StockfishClient {
  private worker: UciWorker | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private hasAnalysisInMemory = false

  constructor(
    private readonly createWorker: () => UciWorker = () => new Worker(ENGINE_URL) as UciWorker,
    private readonly timeoutMs = 10_000,
  ) {}

  /** Lance de um bot. */
  bestMove(search: Search, signal: AbortSignal): Promise<string> {
    return this.enqueue(async () => {
      // Sem isso, o bot aproveitaria o que a dica e a barra calcularam e jogaria acima do seu nível.
      const reset = this.hasAnalysisInMemory ? ['ucinewgame'] : []
      const move = await this.search(search, signal, { before: reset })
      this.hasAnalysisInMemory = false
      return move
    }, signal)
  }

  /** Avaliação em força máxima, para a dica e a barra. A partida não pode ter terminado na posição. */
  analyse({ moves, movetimeMs }: Omit<Search, 'elo'>, signal: AbortSignal): Promise<Analysis> {
    return this.enqueue(async () => {
      this.hasAnalysisInMemory = true
      let score: Score | null = null
      const onLine = (line: string) => {
        score = parseScore(line, moves.length % 2 === 0) ?? score
      }
      const best = await this.search({ moves, movetimeMs, elo: null }, signal, { onLine })
      if (!score) throw new EngineError('O motor não enviou a avaliação.')
      return { score, best }
    }, signal)
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.pending?.reject(new EngineError('O motor foi encerrado.'))
  }

  private enqueue<T>(task: () => Promise<T>, signal: AbortSignal): Promise<T> {
    const answer = this.queue.then(() => this.withRetry(task, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  /** Se o motor travar, reinicia o worker e tenta só mais uma vez. */
  private async withRetry<T>(task: () => Promise<T>, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted()
    try {
      return await task()
    } catch {
      signal.throwIfAborted()
      this.dispose()
      try {
        return await task()
      } catch (error) {
        signal.throwIfAborted()
        this.dispose()
        throw error
      }
    }
  }

  private async search(
    { moves, movetimeMs, elo }: Search,
    signal: AbortSignal,
    { before = [], onLine }: { before?: string[]; onLine?: (line: string) => void },
  ): Promise<string> {
    if (!this.worker) await this.start()
    const setup = [...before, `setoption name UCI_LimitStrength value ${elo !== null}`]
    if (elo !== null) setup.push(`setoption name UCI_Elo value ${elo}`)
    await this.ask([...setup, 'isready'], (line) => line === 'readyok', this.timeoutMs)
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
        onLine,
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
        this.pending?.onLine?.(line)
        if (this.pending?.matches(line)) this.pending.resolve(line)
      }
    }
    worker.onerror = () => this.pending?.reject(new EngineError('O motor não carregou.'))
    this.worker = worker
    await this.ask(['uci'], (line) => line === 'uciok', this.timeoutMs)
  }

  private ask(
    commands: string[],
    matches: Pending['matches'],
    timeoutMs: number,
    onLine?: Pending['onLine'],
  ): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => this.pending?.reject(new EngineError('O motor não respondeu.')), timeoutMs)
      const settle = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        matches,
        onLine,
        resolve: (line) => (settle(), resolve(line)),
        reject: (error) => (settle(), reject(error)),
      }
      for (const command of commands) this.worker!.postMessage(command)
    })
  }
}

/** Lê "info ... score cp 35 ...". O motor fala de quem tem a vez, e o resultado fala das brancas. */
export function parseScore(line: string, whiteToMove: boolean): Score | null {
  if (line.includes('lowerbound') || line.includes('upperbound')) return null
  const match = line.match(/^info .*\bscore (cp|mate) (-?\d+)/)
  if (!match) return null
  const value = Number(match[2])
  return { kind: match[1] as Score['kind'], value: whiteToMove ? value : 0 - value }
}
