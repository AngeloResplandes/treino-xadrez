import { describe, expect, it } from 'vitest'
import { estimate } from './elo'

describe('estimate', () => {
  it('dá diferença zero para um placar empatado', () => {
    expect(estimate({ wins: 40, draws: 20, losses: 40 }).elo).toBeCloseTo(0)
  })

  it('dá 191 pontos para 75% dos pontos', () => {
    const result = estimate({ wins: 150, draws: 0, losses: 50 })
    expect(result.score).toBe(0.75)
    expect(result.elo).toBeCloseTo(190.8, 1)
    expect(result.margin).toBeCloseTo(55.6, 1)
  })

  it('limita 100% dos pontos a meia partida da ponta', () => {
    const result = estimate({ wins: 200, draws: 0, losses: 0 })
    expect(result.score).toBe(1)
    expect(Number.isFinite(result.elo)).toBe(true)
    expect(Math.round(result.elo)).toBe(1040)
  })
})
