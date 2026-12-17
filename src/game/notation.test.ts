import { expect, it } from 'vitest'
import { START_FEN } from './game'
import { numberedLine } from './notation'

it('numera a sequência a partir de qualquer cor', () => {
  expect(numberedLine(START_FEN, ['e2e4', 'e7e5', 'g1f3'])).toBe('1. e4 e5 2. Nf3')
  const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
  expect(numberedLine(afterE4, ['e7e5', 'g1f3'])).toBe('1... e5 2. Nf3')
  expect(numberedLine(START_FEN, [])).toBe('')
})
