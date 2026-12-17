import type { Color } from '../game/clock'
import type { Evaluation } from './winChance'

export type MoveClass = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

/** Avaliação de uma posição da partida. A posição 0 é a inicial, e a posição n vem depois do lance n. */
export type AnalysedPosition = Evaluation & {
  /** Continuação recomendada em UCI, começando pelo melhor lance. Vazia quando a partida acabou. */
  line: string[]
}

export type MoveReview = {
  kind: MoveClass
  /** Precisão do lance, de 0 a 100. */
  accuracy: number
}

const LIMITS: [limit: number, kind: MoveClass][] = [
  [2, 'excellent'],
  [5, 'good'],
  [10, 'inaccuracy'],
  [20, 'mistake'],
]

/** Compara a chance de vitória antes e depois de cada lance, do ponto de vista de quem jogou. */
export function reviewMoves(moves: string[], positions: AnalysedPosition[]): MoveReview[] {
  return moves.map((uci, index) => {
    const [before, after] = [positions[index], positions[index + 1]]
    if (uci === before.line[0]) return { kind: 'best', accuracy: 100 }
    const drop = before.chance - after.chance
    const loss = Math.max(0, index % 2 === 0 ? drop : -drop)
    return { kind: classify(loss), accuracy: moveAccuracy(loss) }
  })
}

export const classify = (loss: number): MoveClass => LIMITS.find(([limit]) => loss < limit)?.[1] ?? 'blunder'

export const moveAccuracy = (loss: number): number =>
  Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))

/** Média dos lances de um dos lados, ou null quando ele não jogou. */
export function accuracyOf(reviews: MoveReview[], color: Color): number | null {
  const own = reviews.filter((_, index) => (index % 2 === 0) === (color === 'w'))
  return own.length > 0 ? own.reduce((sum, { accuracy }) => sum + accuracy, 0) / own.length : null
}
