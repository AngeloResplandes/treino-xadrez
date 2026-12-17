import { Chess } from 'chess.js'

/** Sequência de lances UCI com numeração, como "2. Nf3 Nc6 3. Bb5" ou "2... Nc6 3. Bb5". */
export function numberedLine(fen: string, uciMoves: string[]): string {
  const chess = new Chess(fen)
  return uciMoves
    .map((uci, index) => {
      const number = chess.moveNumber()
      const prefix = chess.turn() === 'w' ? `${number}. ` : index === 0 ? `${number}... ` : ''
      return prefix + chess.move(uci).san
    })
    .join(' ')
}
