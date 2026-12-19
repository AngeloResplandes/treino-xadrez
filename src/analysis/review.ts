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
  /** Chance de vitória perdida, em pontos percentuais, do ponto de vista de quem jogou. */
  loss: number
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
    if (uci === before.line[0]) return { kind: 'best', accuracy: 100, loss: 0 }
    const loss = moveLoss(before.chance, after.chance, index % 2 === 0 ? 'w' : 'b')
    return { kind: classify(loss), accuracy: moveAccuracy(loss), loss }
  })
}

/** Chance de vitória perdida por quem jogou. As chances são do ponto de vista das brancas. */
export function moveLoss(before: number, after: number, mover: Color): number {
  const drop = before - after
  return Math.max(0, mover === 'w' ? drop : -drop)
}

export const classify = (loss: number): MoveClass => LIMITS.find(([limit]) => loss < limit)?.[1] ?? 'blunder'

export const moveAccuracy = (loss: number): number =>
  Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))

/**
 * Precisão de um dos lados na partida, ou null quando ele não jogou.
 *
 * Uma média simples ficaria alta demais quando a partida já está decidida: ali, quase nenhum lance muda a chance
 * de vitória. Por isso a conta segue a do Lichess: metade vem da média ponderada pela agitação da partida em torno
 * do lance, e metade da média harmônica, que pesa mais os lances ruins.
 */
export function accuracyOf(reviews: MoveReview[], positions: AnalysedPosition[], color: Color): number | null {
  const chances = positions.map(({ chance }) => chance)
  const size = Math.min(8, Math.max(2, Math.round(reviews.length / 10)))
  const own = reviews.flatMap((review, index) => {
    if ((index % 2 === 0) !== (color === 'w')) return []
    const start = Math.max(0, Math.min(index + 2, chances.length) - size)
    const weight = Math.min(12, Math.max(0.5, deviation(chances.slice(start, start + size))))
    return [{ accuracy: review.accuracy, weight }]
  })
  if (own.length === 0) return null
  const weighted = own.reduce((sum, { accuracy, weight }) => sum + accuracy * weight, 0) /
    own.reduce((sum, { weight }) => sum + weight, 0)
  // A precisão de um lance pode ser 0. O piso de 1 evita a divisão por zero sem mudar o resultado de forma visível.
  const harmonic = own.length / own.reduce((sum, { accuracy }) => sum + 1 / Math.max(1, accuracy), 0)
  return (weighted + harmonic) / 2
}

function deviation(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
}
