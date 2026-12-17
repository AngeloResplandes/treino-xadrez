import { Chess } from 'chess.js'

/** Entrada do modelo: 64 casas (a1 = 0, h8 = 63) × 12 peças. */
export const BOARD_SIZE = 64 * 12

/** Saída do modelo: 64 × 64 pares de casas, mais 256 promoções. */
export const VOCABULARY_SIZE = 64 * 64 + 256

const PIECES = 'pnbrqk'
const PROMOTIONS = 'qrbn'

const squareIndex = (square: string) => (Number(square[1]) - 1) * 8 + square.charCodeAt(0) - 97

const mirrorSquare = (square: string) => square[0] + (9 - Number(square[1]))

/** O modelo sempre joga de brancas. Com as pretas na vez, o tabuleiro é espelhado e as cores trocam. */
export function encodeBoard(fen: string): Float32Array {
  const chess = new Chess(fen)
  const mover = chess.turn()
  const tokens = new Float32Array(BOARD_SIZE)
  for (const piece of chess.board().flat()) {
    if (!piece) continue
    const square = squareIndex(mover === 'w' ? piece.square : mirrorSquare(piece.square))
    const channel = PIECES.indexOf(piece.type) + (piece.color === mover ? 0 : 6)
    tokens[square * 12 + channel] = 1
  }
  return tokens
}

/** Posição do lance na saída do modelo. Promoções vêm depois dos 4096 pares de casas. */
export function moveIndex(uci: string, turn: 'w' | 'b'): number {
  const side = (square: string) => (turn === 'w' ? square : mirrorSquare(square))
  const from = side(uci.slice(0, 2))
  const to = side(uci.slice(2, 4))
  if (uci.length === 4) return squareIndex(from) * 64 + squareIndex(to)
  const file = (square: string) => square.charCodeAt(0) - 97
  return 64 * 64 + file(from) * 32 + file(to) * 4 + PROMOTIONS.indexOf(uci[4])
}

export type Policy = {
  /** Probabilidade de cada lance legal. A soma é 1. */
  moves: { uci: string; probability: number }[]
  /** Chance de vitória de quem tem a vez, de 0 a 1. */
  win: number
}

/** Descarta os lances ilegais e transforma as saídas brutas do modelo em probabilidades. */
export function decodePolicy(fen: string, moveLogits: Float32Array, valueLogits: Float32Array): Policy {
  const chess = new Chess(fen)
  const legal = chess.moves({ verbose: true }).map((move) => move.lan)
  const probabilities = softmax(legal.map((uci) => moveLogits[moveIndex(uci, chess.turn())]))
  const [, , win] = softmax([...valueLogits])
  return { moves: legal.map((uci, index) => ({ uci, probability: probabilities[index] })), win }
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits)
  const weights = logits.map((logit) => Math.exp(logit - max))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => weight / total)
}
