import { EngineError } from '../engines/error'
import type { Search } from '../engines/stockfish'
import { isLegal } from '../game/game'
import { botById } from './catalog'

export type BotRequest = {
  botId: string
  fen: string
  /** Lances em UCI desde o início. */
  moves: string[]
  /** Tempo no relógio do bot, ou null sem relógio. */
  remainingMs: number | null
  signal: AbortSignal
}

export type BotReply = { move: string; source: 'book' | 'maia' | 'stockfish' }

export type Engines = { stockfish: { bestMove(search: Search, signal: AbortSignal): Promise<string> } }

const LOW_TIME_MS = 20_000
const HURRY_MS = 300

const inHurry = (remainingMs: number | null) => remainingMs !== null && remainingMs < LOW_TIME_MS

export async function chooseMove(request: BotRequest, engines: Engines): Promise<BotReply> {
  const { engine } = botById(request.botId)
  const movetimeMs = inHurry(request.remainingMs) ? Math.min(HURRY_MS, engine.movetimeMs) : engine.movetimeMs
  const search = { moves: request.moves, movetimeMs, elo: engine.elo }

  for (let attempt = 1; attempt <= 2; attempt++) {
    const move = await engines.stockfish.bestMove(search, request.signal)
    if (isLegal(request.fen, move)) return { move, source: 'stockfish' }
    console.error('Lance ilegal do motor', { move, fen: request.fen })
  }
  throw new EngineError('O motor devolveu dois lances ilegais.')
}

/** Tempo mínimo entre o seu lance e a resposta, para o bot não responder instantaneamente. */
export function replyDelayMs(remainingMs: number | null, random = Math.random()): number {
  return inHurry(remainingMs) ? HURRY_MS : 600 + random * 1_900
}
