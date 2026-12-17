import { useState, type CSSProperties } from 'react'
import type { Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Color } from '../game/clock'
import { checkedKing, legalTargets } from '../game/game'

type BoardProps = {
  fen: string
  orientation: Color
  /** Cor que pode mover agora, ou null quando o tabuleiro está travado. */
  movable: Color | null
  lastMove: string | null
  /** Casa destacada pela dica e, na segunda etapa, o lance completo em seta. */
  hintSquare?: string
  hintMove?: string
  onMove: (uci: string) => void
}

const HIGHLIGHT: CSSProperties = { backgroundColor: 'rgba(255, 255, 51, 0.5)' }
const CHECK: CSSProperties = { background: 'radial-gradient(circle, rgb(255 0 0 / 0.9) 20%, transparent 75%)' }
const HINT: CSSProperties = { backgroundColor: 'rgb(82 176 220 / 0.8)' }
const MOVE_DOT: CSSProperties = { backgroundImage: 'radial-gradient(circle, rgb(0 0 0 / 0.2) 24%, transparent 26%)' }
const CAPTURE_RING: CSSProperties = {
  backgroundImage: 'radial-gradient(circle, transparent 62%, rgb(0 0 0 / 0.2) 64%)',
}

const PROMOTIONS = [
  { piece: 'q', label: 'Dama' },
  { piece: 'n', label: 'Cavalo' },
  { piece: 'r', label: 'Torre' },
  { piece: 'b', label: 'Bispo' },
]

export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMove, onMove }: BoardProps) {
  // A seleção vale só para a posição em que foi feita: um lance novo a descarta.
  const [selection, setSelection] = useState<{ fen: string; from: Square } | null>(null)
  const [promotion, setPromotion] = useState<{ fen: string; move: string } | null>(null)

  const selected = movable && selection?.fen === fen ? selection.from : null
  const promoting = movable && promotion?.fen === fen ? promotion.move : null
  const targets = selected ? legalTargets(fen, selected) : []

  const tryMove = (from: Square, to: Square): boolean => {
    const target = legalTargets(fen, from).find((candidate) => candidate.to === to)
    if (!target) return false
    setSelection(null)
    if (target.promotion) {
      setPromotion({ fen, move: from + to })
      return false
    }
    onMove(from + to)
    return true
  }

  const isMovable = (pieceType: string | undefined) => movable !== null && pieceType?.[0] === movable

  const styles: Record<string, CSSProperties> = {}
  if (lastMove) styles[lastMove.slice(0, 2)] = styles[lastMove.slice(2, 4)] = HIGHLIGHT
  const king = checkedKing(fen)
  if (king) styles[king] = CHECK
  if (hintSquare) styles[hintSquare] = HINT
  if (selected) styles[selected] = HIGHLIGHT
  for (const { to, capture } of targets) styles[to] = { ...styles[to], ...(capture ? CAPTURE_RING : MOVE_DOT) }

  return (
    <div className="board">
      <Chessboard
        options={{
          id: 'tabuleiro',
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          lightSquareStyle: { backgroundColor: '#EBECD0' },
          darkSquareStyle: { backgroundColor: '#739552' },
          lightSquareNotationStyle: { color: '#4B6B2F' },
          darkSquareNotationStyle: { color: '#EBECD0' },
          squareStyles: styles,
          animationDurationInMs: 200,
          allowDrawingArrows: false,
          arrows: hintMove
            ? [{ startSquare: hintMove.slice(0, 2), endSquare: hintMove.slice(2, 4), color: '#52B0DC' }]
            : [],
          dragActivationDistance: 5,
          canDragPiece: ({ piece }) => isMovable(piece.pieceType),
          onPieceDrag: ({ square }) => setSelection({ fen, from: square as Square }),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare !== null && tryMove(sourceSquare as Square, targetSquare as Square),
          onSquareClick: ({ piece, square }) => {
            if (selected && tryMove(selected, square as Square)) return
            const reselect = isMovable(piece?.pieceType) && square !== selected
            setSelection(reselect ? { fen, from: square as Square } : null)
          },
        }}
      />
      {promoting && (
        <div className="promotion" role="dialog" aria-label="Escolha a peça da promoção">
          {PROMOTIONS.map(({ piece, label }) => (
            <button key={piece} onClick={() => onMove(promoting + piece)}>
              {label}
            </button>
          ))}
          <button onClick={() => setPromotion(null)}>Cancelar</button>
        </div>
      )}
    </div>
  )
}
