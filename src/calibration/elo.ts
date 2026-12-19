import type { Tally } from '../game/score'

export type Estimate = {
  /** Fração dos pontos, de 0 a 1. */
  score: number
  /** Diferença de Elo correspondente ao placar. */
  elo: number
  /** Meia largura do intervalo de 95%, em pontos de Elo. */
  margin: number
}

/** Diferença de força indicada por um placar, do ponto de vista de quem somou `wins`. */
export function estimate({ wins, draws, losses }: Tally): Estimate {
  const games = wins + draws + losses
  const score = (wins + draws / 2) / games
  // 0% e 100% dariam diferença infinita, então o placar é limitado a meia partida das pontas.
  const bounded = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
  const elo = -400 * Math.log10(1 / bounded - 1)
  const spread = Math.sqrt((bounded * (1 - bounded)) / games)
  const margin = (1.96 * 400 * spread) / (Math.LN10 * bounded * (1 - bounded))
  return { score, elo, margin }
}
