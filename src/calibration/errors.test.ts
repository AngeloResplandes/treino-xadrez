import { describe, expect, it } from 'vitest'
import { moveLoss } from '../analysis/review'
import { tempered } from '../bots/chooseMove'
import { chooseInOrder, errorTrend, expectedErrors, gap, maiaStrength, MIN_STEP, withinTarget } from './errors'

describe('moveLoss', () => {
  it('mede do ponto de vista de quem jogou e não fica negativa', () => {
    expect(moveLoss(60, 45, 'w')).toBe(15)
    expect(moveLoss(60, 45, 'b')).toBe(0)
    expect(moveLoss(40, 70, 'b')).toBe(30)
  })
})

describe('expectedErrors', () => {
  it('pesa cada lance pela chance de ser jogado', () => {
    const positions = [
      [{ probability: 1, loss: 4 }],
      [
        { probability: 0.75, loss: 0 },
        { probability: 0.25, loss: 40 },
      ],
    ]
    expect(expectedErrors(positions)).toEqual({ loss: 7, blunders: 0.125 })
  })
})

describe('tempered', () => {
  it('mantém as probabilidades com 1, concentra abaixo de 1 e espalha acima', () => {
    expect(tempered([0.75, 0.25], 1)).toEqual([0.75, 0.25])
    expect(tempered([0.75, 0.25], 0.5)[0]).toBeCloseTo(0.9)
    expect(tempered([0.75, 0.25], 2)[0]).toBeCloseTo(0.634, 3)
  })
})

describe('meta', () => {
  const people = { loss: 10, blunders: 0.2 }

  it('compara com as pessoas em termos relativos', () => {
    expect(gap({ loss: 12, blunders: 0.15 }, people)).toEqual({ loss: expect.closeTo(0.2), blunders: expect.closeTo(-0.25) })
    expect(withinTarget({ loss: 11.9, blunders: 0.17 }, people)).toBe(true)
    expect(withinTarget({ loss: 12.5, blunders: 0.2 }, people)).toBe(false)
  })

})

describe('errorTrend', () => {
  it('passa uma curva exponencial pelos ratings medidos', () => {
    const points = [1000, 1500, 2000].map((rating) => ({
      rating,
      errors: { loss: 8 * 0.5 ** ((rating - 1000) / 500), blunders: 0.1 },
    }))
    const trend = errorTrend(points)
    expect(trend(1250).loss).toBeCloseTo(8 * Math.SQRT1_2)
    expect(trend(2500).loss).toBeCloseTo(1)
    expect(trend(700).blunders).toBeCloseTo(0.1)
  })
})

describe('maiaStrength', () => {
  it('soma rating interno e temperatura na mesma escala', () => {
    expect(maiaStrength({ rating: 1600, temperature: 1 }) - maiaStrength({ rating: 1500, temperature: 1 })).toBeCloseTo(52.5)
    expect(maiaStrength({ rating: 1500, temperature: 0.8 }) - maiaStrength({ rating: 1500, temperature: 1 })).toBeCloseTo(38.2, 1)
  })
})

describe('chooseInOrder', () => {
  const people = { loss: 10, blunders: 0.2 }
  const candidate = (rating: number, temperature: number, loss = 10) => ({
    rating,
    temperature,
    errors: { loss, blunders: loss / 50 },
  })
  const weaker = { candidates: [candidate(1000, 1)], target: people, nominalStep: 0 }

  it('aproxima a diferença de força da diferença entre os ratings', () => {
    // Com rating 1000 e temperatura 1 como base, 1100 fica 52 pontos acima; 1300, 157; 1600, 315.
    const stronger = { candidates: [candidate(1100, 1), candidate(1300, 1), candidate(1600, 1)], target: people, nominalStep: 150 }
    expect(chooseInOrder([weaker, stronger]).at(-1)!.rating).toBe(1300)
  })

  it('usa só ajustes dentro da meta de erros, quando há algum', () => {
    const stronger = { candidates: [candidate(1300, 1, 13), candidate(1600, 1)], target: people, nominalStep: 150 }
    expect(chooseInOrder([weaker, stronger]).at(-1)!.rating).toBe(1600)
  })

  it('deixa cada bot pelo menos MIN_STEP acima do anterior, sem baixar o rating nem subir a temperatura', () => {
    const stronger = { candidates: [candidate(1000, 1), candidate(900, 0.6), candidate(1100, 1)], target: people, nominalStep: 0 }
    expect(chooseInOrder([weaker, stronger]).at(-1)).toEqual(candidate(1100, 1))
    expect(maiaStrength(candidate(1100, 1)) - maiaStrength(candidate(1000, 1))).toBeGreaterThanOrEqual(MIN_STEP)
  })
})
