import { Chess, type Square } from 'chess.js'
import type { Color } from '../game/clock'

const PIECES: Record<string, { name: string; white: string; black: string }> = {
  p: { name: 'peão', white: 'branco', black: 'preto' },
  n: { name: 'cavalo', white: 'branco', black: 'preto' },
  b: { name: 'bispo', white: 'branco', black: 'preto' },
  r: { name: 'torre', white: 'branca', black: 'preta' },
  q: { name: 'dama', white: 'branca', black: 'preta' },
  k: { name: 'rei', white: 'branco', black: 'preto' },
}

/** Um lance em SAN do jeito que um leitor de tela consegue falar, como "cavalo para f3". */
export function spokenMove(san: string): string {
  const ending = san.endsWith('#') ? ', xeque-mate' : san.endsWith('+') ? ', xeque' : ''
  const move = san.replace(/[+#]$/, '')
  if (move === 'O-O') return `roque pequeno${ending}`
  if (move === 'O-O-O') return `roque grande${ending}`
  const [, piece = 'P', from, capture, to, promotion] = move.match(/^([NBRQK])?([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([NBRQ]))?$/) ?? []
  if (!to) return san
  const parts = [PIECES[piece.toLowerCase()].name]
  if (from) parts.push(`de ${from}`)
  parts.push(capture ? `captura em ${to}` : `para ${to}`)
  const promoted = promotion ? `, promove a ${PIECES[promotion.toLowerCase()].name}` : ''
  return parts.join(' ') + promoted + ending
}

/** O que há em uma casa, como "e2, peão branco" ou "e4, vazia". */
export function describeSquare(fen: string, square: Square): string {
  const piece = new Chess(fen).get(square)
  if (!piece) return `${square}, vazia`
  const { name, white, black } = PIECES[piece.type]
  return `${square}, ${name} ${piece.color === 'w' ? white : black}`
}

const STEPS: Record<string, [file: number, rank: number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/** Casa vizinha na direção da seta, como o jogador vê o tabuleiro. Fica parada na borda. */
export function stepSquare(square: Square, key: string, orientation: Color): Square {
  const [file, rank] = STEPS[key] ?? [0, 0]
  const sign = orientation === 'w' ? 1 : -1
  const nextFile = Math.min(7, Math.max(0, square.charCodeAt(0) - 97 + file * sign))
  const nextRank = Math.min(8, Math.max(1, Number(square[1]) + rank * sign))
  return `${String.fromCharCode(97 + nextFile)}${nextRank}` as Square
}
