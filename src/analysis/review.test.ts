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
    expect(reviews).toEqual([{ kind: 'best', accuracy: 100 }, { kind: 'excellent', accuracy: expect.closeTo(100, 3) }])
  })
})

describe('accuracyOf', () => {
  it('separa os dois lados', () => {
    const reviews = [100, 50, 80].map((accuracy) => ({ kind: 'good' as const, accuracy }))
    expect(accuracyOf(reviews, 'w')).toBe(90)
    expect(accuracyOf(reviews, 'b')).toBe(50)
    expect(accuracyOf([], 'w')).toBeNull()
  })
})
