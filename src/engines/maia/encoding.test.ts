import { describe, expect, it } from 'vitest'
import { BOARD_SIZE, decodePolicy, encodeBoard, moveIndex, VOCABULARY_SIZE } from './encoding'

const WHITE = 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8'
const BLACK = WHITE.replace(' w ', ' b ')

const at = (tokens: Float32Array, square: number) => [...tokens.slice(square * 12, square * 12 + 12)].indexOf(1)

describe('encodeBoard', () => {
  it('marca uma peça por casa, com as do jogador nos seis primeiros canais', () => {
    const tokens = encodeBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(tokens).toHaveLength(BOARD_SIZE)
    expect(tokens.reduce((sum, value) => sum + value, 0)).toBe(32)
    expect(at(tokens, 0)).toBe(3) // a1: torre própria
    expect(at(tokens, 4)).toBe(5) // e1: rei próprio
    expect(at(tokens, 8)).toBe(0) // a2: peão próprio
    expect(at(tokens, 60)).toBe(11) // e8: rei adversário
    expect(at(tokens, 28)).toBe(-1) // e4: vazia
  })

  it('espelha o tabuleiro com as pretas na vez', () => {
    expect(encodeBoard(BLACK)).toEqual(encodeBoard(WHITE))
    expect(encodeBoard('4k3/8/8/8/8/8/P7/4K3 b - - 0 1')).not.toEqual(encodeBoard('4k3/8/8/8/8/8/P7/4K3 w - - 0 1'))
  })
})

describe('moveIndex', () => {
  it('segue a ordem do vocabulário oficial', () => {
    expect(moveIndex('a1a1', 'w')).toBe(0)
    expect(moveIndex('e2e4', 'w')).toBe(12 * 64 + 28)
    expect(moveIndex('a7a8q', 'w')).toBe(4096)
    expect(moveIndex('a7b8n', 'w')).toBe(4096 + 4 + 3)
    expect(moveIndex('h7h8n', 'w')).toBe(VOCABULARY_SIZE - 1)
  })

  it('espelha os lances das pretas', () => {
    expect(moveIndex('e7e5', 'b')).toBe(moveIndex('e2e4', 'w'))
    expect(moveIndex('g2h1r', 'b')).toBe(moveIndex('g7h8r', 'w'))
  })
})

describe('decodePolicy', () => {
  it('distribui a probabilidade só entre lances legais', () => {
    const fen = '4k3/8/8/8/8/8/8/K7 b - - 0 1'
    const logits = new Float32Array(VOCABULARY_SIZE)
    logits[moveIndex('a1a2', 'b')] = 100 // ilegal: não há peça preta ali
    logits[moveIndex('e8d7', 'b')] = Math.log(3)
    const { moves, win } = decodePolicy(fen, logits, new Float32Array([0, 0, Math.log(2)]))
    expect(moves).toHaveLength(5)
    expect(moves.find((move) => move.uci === 'e8d7')?.probability).toBeCloseTo(3 / 7)
    expect(moves.reduce((sum, move) => sum + move.probability, 0)).toBeCloseTo(1)
    expect(win).toBeCloseTo(0.5)
  })
})
