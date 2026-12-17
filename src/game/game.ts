import { Chess, type Square } from 'chess.js'
import { afterMove, createClock, flagged, opposite, pause, resume, type Clock, type Color } from './clock'

export type TimeControlId = 'none' | '5+0' | '10+0' | '15+10'

export const TIME_CONTROLS: Record<TimeControlId, { label: string; initialMs: number; incrementMs: number } | null> = {
  none: null,
  '5+0': { label: '5 min', initialMs: 300_000, incrementMs: 0 },
  '10+0': { label: '10 min', initialMs: 600_000, incrementMs: 0 },
  '15+10': { label: '15+10', initialMs: 900_000, incrementMs: 10_000 },
}

export type ResultReason =
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty-move'
  | 'insufficient'
  | 'timeout'
  | 'resignation'

export type GameResult = { winner: Color | null; reason: ResultReason }

export type MoveRecord = { uci: string; san: string; fen: string; clock: Clock | null }

export type GameSetup = {
  botId: string
  playerColor: Color
  timeControl: TimeControlId
  /** Joga com o Stockfish no lugar do Maia-3, quando ele não carrega. */
  stockfishFallback?: boolean
}

/** Ajudas que separam a partida no placar. */
export type Assist = 'hint' | 'undo' | 'evaluation'

export type GameState = GameSetup & {
  moves: MoveRecord[]
  clock: Clock | null
  result: GameResult | null
  assists: Assist[]
}

export const START_FEN = new Chess().fen()

export function newGame(setup: GameSetup): GameState {
  const control = TIME_CONTROLS[setup.timeControl]
  return { ...setup, moves: [], clock: control && createClock(control.initialMs), result: null, assists: [] }
}

export const fenAt = (game: GameState, ply: number): string => (ply === 0 ? START_FEN : game.moves[ply - 1].fen)

export const currentFen = (game: GameState): string => fenAt(game, game.moves.length)

export const turn = (game: GameState): Color => (game.moves.length % 2 === 0 ? 'w' : 'b')

export type MoveTarget = { to: Square; capture: boolean; promotion: boolean }

export function legalTargets(fen: string, from: Square): MoveTarget[] {
  const targets = new Map<Square, MoveTarget>()
  for (const move of new Chess(fen).moves({ square: from, verbose: true })) {
    targets.set(move.to, { to: move.to, capture: move.isCapture() || move.isEnPassant(), promotion: move.isPromotion() })
  }
  return [...targets.values()]
}

export function isLegal(fen: string, uci: string): boolean {
  return new Chess(fen).moves({ verbose: true }).some((move) => move.lan === uci)
}

/** Casa do rei em xeque, ou null. */
export function checkedKing(fen: string): Square | null {
  const chess = new Chess(fen)
  return chess.isCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null
}

/** Refaz a partida desde o início, porque a repetição tripla depende do histórico. */
function replay(moves: string[]): Chess {
  const chess = new Chess()
  for (const uci of moves) chess.move(uci)
  return chess
}

export function resultOf(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) return { winner: opposite(chess.turn()), reason: 'checkmate' }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' }
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'repetition' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move' }
  return null
}

/** Devolve a mesma partida quando ela já acabou, o lance é ilegal ou o tempo já se esgotou. */
export function playMove(game: GameState, uci: string, now: number): GameState {
  const timed = checkFlag(game, now)
  if (timed.result || !isLegal(currentFen(game), uci)) return timed

  const mover = turn(game)
  const chess = replay(game.moves.map((move) => move.uci))
  const { san } = chess.move(uci)
  const increment = TIME_CONTROLS[game.timeControl]?.incrementMs ?? 0
  const moved = game.clock && afterMove(game.clock, mover, increment, now)
  const result = resultOf(chess)
  const clock = moved && result ? pause(moved, now) : moved
  return { ...game, moves: [...game.moves, { uci, san, fen: chess.fen(), clock }], clock, result }
}

/** Diz se o lance levaria a partida ao empate por repetição tripla. */
export const repeatsPosition = (moves: string[], uci: string): boolean => replay([...moves, uci]).isThreefoldRepetition()

export function resign(game: GameState, now: number): GameState {
  if (game.result) return game
  return finish(game, { winner: opposite(game.playerColor), reason: 'resignation' }, now)
}

/** Registra uma ajuda. Depois do fim, só desfazer conta, porque reabre a partida. */
export function withAssist(game: GameState, assist: Assist): GameState {
  if (game.assists.includes(assist) || (game.result && assist !== 'undo')) return game
  return { ...game, assists: [...game.assists, assist] }
}

/** Quantos lances restam ao voltar à vez anterior do jogador, ou null quando não há o que desfazer. */
export function undoPly(game: GameState): number | null {
  if (game.result?.reason === 'resignation') return null
  const ply = game.moves.length - (turn(game) === game.playerColor ? 2 : 1)
  return ply >= 0 ? ply : null
}

/** Volta à vez anterior do jogador, com os relógios daquele momento. */
export function undo(game: GameState, now: number): GameState {
  const ply = undoPly(game)
  if (ply === null) return game
  const fresh = newGame(game)
  const moves = game.moves.slice(0, ply)
  const clock = moves.at(-1)?.clock ?? fresh.clock
  const rewound = { ...game, moves, clock, result: null }
  return withAssist(resumeGame(rewound, now), 'undo')
}

export function checkFlag(game: GameState, now: number): GameState {
  const loser = !game.result && game.clock ? flagged(game.clock, now) : null
  if (!loser) return game
  const winner = opposite(loser)
  return finish(game, { winner: canMate(currentFen(game), winner) ? winner : null, reason: 'timeout' }, now)
}

export const pauseGame = (game: GameState, now: number): GameState =>
  game.clock ? { ...game, clock: pause(game.clock, now) } : game

/** Antes do primeiro lance o relógio ainda não começou, então não há o que retomar. */
export const resumeGame = (game: GameState, now: number): GameState =>
  game.clock && game.moves.length > 0 && !game.result ? { ...game, clock: resume(game.clock, turn(game), now) } : game

function finish(game: GameState, result: GameResult, now: number): GameState {
  return { ...pauseGame(game, now), result }
}

/** Rei sozinho, ou rei com um único bispo ou cavalo, não consegue dar mate. */
function canMate(fen: string, color: Color): boolean {
  const pieces = new Chess(fen)
    .board()
    .flat()
    .filter((piece) => piece?.color === color && piece.type !== 'k')
  return pieces.length > 1 || (pieces.length === 1 && !'bn'.includes(pieces[0]!.type))
}
