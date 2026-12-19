import { describe, expect, it } from 'vitest'
import { START_FEN } from '../game/game'
import { describeSquare, spokenMove, stepSquare } from './speech'

describe('spokenMove', () => {
  it.each([
    ['e4', 'peão para e4'],
    ['Nf3', 'cavalo para f3'],
    ['exd5', 'peão de e captura em d5'],
    ['Nbd7', 'cavalo de b para d7'],
    ['Qxf7#', 'dama captura em f7, xeque-mate'],
    ['Bb5+', 'bispo para b5, xeque'],
    ['e8=Q+', 'peão para e8, promove a dama, xeque'],
    ['O-O', 'roque pequeno'],
    ['O-O-O+', 'roque grande, xeque'],
  ])('%s vira "%s"', (san, spoken) => expect(spokenMove(san)).toBe(spoken))
})

describe('describeSquare', () => {
  it('diz a peça e a cor, ou que a casa está vazia', () => {
    expect(describeSquare(START_FEN, 'e2')).toBe('e2, peão branco')
    expect(describeSquare(START_FEN, 'd8')).toBe('d8, dama preta')
    expect(describeSquare(START_FEN, 'e4')).toBe('e4, vazia')
  })
})

describe('stepSquare', () => {
  it('segue as setas como o jogador vê o tabuleiro', () => {
    expect(stepSquare('e2', 'ArrowUp', 'w')).toBe('e3')
    expect(stepSquare('e2', 'ArrowRight', 'w')).toBe('f2')
    expect(stepSquare('e7', 'ArrowUp', 'b')).toBe('e6')
    expect(stepSquare('e7', 'ArrowRight', 'b')).toBe('d7')
  })

  it('para na borda', () => {
    expect(stepSquare('h8', 'ArrowUp', 'w')).toBe('h8')
    expect(stepSquare('a1', 'ArrowLeft', 'w')).toBe('a1')
  })
})
