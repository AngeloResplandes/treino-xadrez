import type { StockfishClient } from '../engines/stockfish'
import { fenAt, type GameState } from '../game/game'
import type { AnalysedPosition } from './review'
import { finalEvaluation, scoreLabel, winChance, type Evaluation } from './winChance'

const DEPTH = 14
const MAX_MS = 1_000

type AnalyseOptions = {
  engine: Pick<StockfishClient, 'analyse'>
  signal: AbortSignal
  /** Fração concluída, de 0 a 1. */
  onProgress: (fraction: number) => void
}

/** Avalia todas as posições da partida, em ordem, para o motor aproveitar o que já calculou. */
export async function analyseGame(
  game: GameState,
  { engine, signal, onProgress }: AnalyseOptions,
): Promise<AnalysedPosition[]> {
  const moves = game.moves.map(({ uci }) => uci)
  const positions: AnalysedPosition[] = []
  for (let ply = 0; ply <= moves.length; ply++) {
    const over = endOf(game, ply)
    if (over) positions.push({ ...over, line: [] })
    else {
      const search = { moves: moves.slice(0, ply), movetimeMs: MAX_MS, depth: DEPTH }
      const { score, line } = await engine.analyse(search, signal)
      positions.push({ chance: winChance(score), label: scoreLabel(score), line })
    }
    onProgress((ply + 1) / (moves.length + 1))
  }
  return positions
}

/** Posição que encerrou a partida no tabuleiro. Repetição e 50 lances não aparecem na posição sozinha. */
function endOf(game: GameState, ply: number): Evaluation | null {
  const drawnByHistory = game.result?.reason === 'repetition' || game.result?.reason === 'fifty-move'
  if (ply === game.moves.length && drawnByHistory) return { chance: 50, label: '½' }
  return finalEvaluation(fenAt(game, ply))
}
