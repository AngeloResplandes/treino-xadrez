import { describe, expect, it } from 'vitest'
import { scoreLabel, winChance } from './winChance'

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
