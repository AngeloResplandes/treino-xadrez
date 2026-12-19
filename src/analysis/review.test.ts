import { describe, expect, it } from 'vitest'
import { accuracyOf, classify, moveAccuracy, reviewMoves } from './review'

const position = (chance: number, ...line: string[]) => ({ chance, label: '', line })

describe('classify', () => {
  it.each([
    [0, 'excellent'],
    [1.99, 'excellent'],
    [2, 'good'],
    [5, 'inaccuracy'],
    [10, 'mistake'],
    [19.99, 'mistake'],
    [20, 'blunder'],
  ])('perder %d é %s', (loss, kind) => expect(classify(loss)).toBe(kind))
})

describe('moveAccuracy', () => {
  it('vai de 100 a 0', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 3)
    expect(moveAccuracy(10)).toBeCloseTo(63.6, 1)
    expect(moveAccuracy(100)).toBe(0)
  })
})

describe('reviewMoves', () => {
  it('mede a perda do ponto de vista de quem jogou', () => {
    const positions = [position(55, 'e2e4'), position(40, 'e7e5'), position(62, 'd2d4')]
    expect(reviewMoves(['f2f3', 'g7g5'], positions).map(({ kind }) => kind)).toEqual(['mistake', 'blunder'])
  })

  it('não desconta quando a avaliação melhora nem quando o lance é o do motor', () => {
    const positions = [position(50, 'e2e4'), position(45, 'c7c5'), position(44)]
    const reviews = reviewMoves(['e2e4', 'e7e5'], positions)
    expect(reviews).toEqual([
      { kind: 'best', accuracy: 100, loss: 0 },
      { kind: 'excellent', accuracy: expect.closeTo(100, 3), loss: 0 },
    ])
  })
})

describe('accuracyOf', () => {
  const review = (accuracy: number) => ({ kind: 'good' as const, accuracy, loss: 0 })

  it('separa os dois lados e dá 100 a quem não perdeu nada', () => {
    const positions = [50, 50, 30, 30].map((chance) => position(chance))
    const reviews = [100, 40, 100].map(review)
    expect(accuracyOf(reviews, positions, 'w')).toBe(100)
    expect(accuracyOf(reviews, positions, 'b')).toBe(40)
    expect(accuracyOf([], [position(50)], 'w')).toBeNull()
  })

  it('não deixa os lances de uma partida decidida esconderem o erro que a decidiu', () => {
    // As brancas entregam a partida no primeiro lance e depois perdem pouco a cada lance, já perdidas.
    const chances = [50, 8, 8, ...Array.from({ length: 37 }, (_, index) => 7 - index * 0.1)]
    const positions = chances.map((chance) => position(chance))
    const reviews = reviewMoves(Array.from({ length: chances.length - 1 }, () => 'a1a1'), positions)
    const simple = reviews.filter((_, index) => index % 2 === 0).reduce((sum, { accuracy }) => sum + accuracy, 0) / 20
    expect(simple).toBeGreaterThan(90)
    expect(accuracyOf(reviews, positions, 'w')).toBeLessThan(75)
  })
})
