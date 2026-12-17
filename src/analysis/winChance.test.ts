import { describe, expect, it } from 'vitest'
import { finalEvaluation, scoreLabel, winChance } from './winChance'

describe('winChance', () => {
  it('é 50 na igualdade e simétrica entre as cores', () => {
    expect(winChance({ kind: 'cp', value: 0 })).toBe(50)
    expect(winChance({ kind: 'cp', value: 100 })).toBeCloseTo(59.1, 1)
    expect(winChance({ kind: 'cp', value: 100 }) + winChance({ kind: 'cp', value: -100 })).toBeCloseTo(100)
  })

  it('vale 100 ou 0 quando há mate', () => {
    expect(winChance({ kind: 'mate', value: 3 })).toBe(100)
    expect(winChance({ kind: 'mate', value: -1 })).toBe(0)
  })
})

describe('scoreLabel', () => {
  it.each([
    [{ kind: 'cp', value: 130 }, '+1,3'],
    [{ kind: 'cp', value: -45 }, '-0,5'],
    [{ kind: 'cp', value: -3 }, '0,0'],
    [{ kind: 'cp', value: 994 }, '+9,9'],
    [{ kind: 'cp', value: -1234 }, '-12'],
    [{ kind: 'mate', value: 4 }, 'M4'],
    [{ kind: 'mate', value: -2 }, '-M2'],
  ] as const)('%o vira %s', (score, label) => expect(scoreLabel(score)).toBe(label))
})

describe('finalEvaluation', () => {
  it('reconhece mate e empate, e deixa o resto para o motor', () => {
    expect(finalEvaluation('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')?.label).toBe('0–1')
    expect(finalEvaluation('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1')).toEqual({ chance: 100, label: '1–0' })
    expect(finalEvaluation('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ chance: 50, label: '½' })
    expect(finalEvaluation('4k3/8/8/8/8/8/8/4KR2 w - - 0 1')).toBeNull()
  })
})
