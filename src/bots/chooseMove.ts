import { EngineError } from '../engines/error'
import type { Policy } from '../engines/maia/encoding'
import type { PolicyRequest } from '../engines/maia/client'
import type { Search } from '../engines/stockfish'
import { isLegal, repeatsPosition } from '../game/game'
import { botById, stockfishFor, type MaiaEngine, type StockfishEngine } from './catalog'
import { bookMove } from './openings'

export type BotRequest = {
  botId: string
  fen: string
  /** Lances em UCI desde o início. */
  moves: string[]
  /** Tempo no relógio do bot, ou null sem relógio. */
  remainingMs: number | null
  /** Usa o Stockfish mesmo que o bot seja do Maia-3. */
  stockfishFallback?: boolean
  signal: AbortSignal
}

export type BotReply = { move: string; source: 'book' | 'maia' | 'stockfish' }

export type Engines = {
  stockfish: { bestMove(search: Search, signal: AbortSignal): Promise<string> }
  maia: { policy(request: PolicyRequest, signal: AbortSignal): Promise<Policy> }
}

const LOW_TIME_MS = 20_000
const HURRY_MS = 300

/** Acima desta chance de vitória, o bot evita o empate por repetição. */
const WINNING = 0.6

const inHurry = (remainingMs: number | null) => remainingMs !== null && remainingMs < LOW_TIME_MS

export async function chooseMove(request: BotRequest, engines: Engines, random = Math.random): Promise<BotReply> {
  const bot = botById(request.botId)
  const engine = request.stockfishFallback ? stockfishFor(bot) : bot.engine

  const book = bookMove(bot.openings, request.moves, random)
  if (book) return { move: book, source: 'book' }
  if (engine.kind === 'maia') return { move: await maiaMove(request, engine, engines, random), source: 'maia' }
  return { move: await stockfishMove(request, engine, engines), source: 'stockfish' }
}

/** O Maia-3 recebe só a posição atual e não enxerga repetições. Por isso, elas são tratadas aqui. */
async function maiaMove(
  { fen, moves, signal }: BotRequest,
  { rating, temperature }: MaiaEngine,
  engines: Engines,
  random: () => number,
): Promise<string> {
  const policy = await engines.maia.policy({ fen, rating }, signal)
  const move = sample(policy.moves, temperature, random)
  if (policy.win <= WINNING || !repeatsPosition(moves, move)) return move
  const others = policy.moves.filter((option) => !repeatsPosition(moves, option.uci))
  return others.length > 0 ? sample(others, temperature, random) : move
}

async function stockfishMove(
  { fen, moves, remainingMs, signal }: BotRequest,
  engine: StockfishEngine,
  engines: Engines,
): Promise<string> {
  const movetimeMs = inHurry(remainingMs) ? Math.min(HURRY_MS, engine.movetimeMs) : engine.movetimeMs
  for (let attempt = 1; attempt <= 2; attempt++) {
    const move = await engines.stockfish.bestMove({ moves, movetimeMs, elo: engine.elo }, signal)
    if (isLegal(fen, move)) return move
    console.error('Lance ilegal do motor', { move, fen })
  }
  throw new EngineError('O motor devolveu dois lances ilegais.')
}

/** Temperatura 1 segue as probabilidades do modelo. Valores menores favorecem os lances mais prováveis. */
export function tempered(probabilities: number[], temperature: number): number[] {
  const weights = probabilities.map((probability) => probability ** (1 / temperature))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => weight / total)
}

export function sample(options: Policy['moves'], temperature: number, random: () => number): string {
  let target = random()
  const index = tempered(options.map(({ probability }) => probability), temperature).findIndex((weight) => (target -= weight) < 0)
  return options.at(index)!.uci
}

/** Tempo mínimo entre o seu lance e a resposta, para o bot não responder instantaneamente. */
export function replyDelayMs(remainingMs: number | null, random = Math.random()): number {
  return inHurry(remainingMs) ? HURRY_MS : 600 + random * 1_900
}
