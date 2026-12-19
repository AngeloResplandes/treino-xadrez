import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Color } from '../game/clock'
import { checkedKing, legalTargets } from '../game/game'
import { describeSquare, stepSquare } from './speech'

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
const CURSOR: CSSProperties = { boxShadow: 'inset 0 0 0 4px #1f6feb' }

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
  // Casa escolhida pelas setas do teclado. Só aparece com o tabuleiro em foco.
  const [cursor, setCursor] = useState<Square | null>(null)
  const [focused, setFocused] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  const helpId = useId()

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

  /** Toque, clique ou Enter em uma casa: move a peça escolhida ou escolhe outra. */
  const activate = (square: Square, pieceType: string | undefined) => {
    if (selected && tryMove(selected, square)) return
    const reselect = isMovable(pieceType) && square !== selected
    setSelection(reselect ? { fen, from: square } : null)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const current = cursor ?? (orientation === 'w' ? 'e2' : 'e7')
    if (event.key.startsWith('Arrow')) setCursor(stepSquare(current, event.key, orientation))
    else if (event.key === 'Enter' || event.key === ' ') {
      const piece = new Chess(fen).get(current)
      activate(current, piece ? piece.color + piece.type.toUpperCase() : undefined)
    } else if (event.key === 'Escape') setSelection(null)
    else return
    event.preventDefault()
    setFocused(true)
  }

  const shown = focused ? (cursor ?? (orientation === 'w' ? 'e2' : 'e7')) : null
  const announcement = shown
    ? describeSquare(fen, shown) +
      (shown === selected ? ', escolhida' : '') +
      (targets.some(({ to }) => to === shown) ? ', lance possível' : '')
    : ''

  const styles: Record<string, CSSProperties> = {}
  if (lastMove) styles[lastMove.slice(0, 2)] = styles[lastMove.slice(2, 4)] = HIGHLIGHT
  const king = checkedKing(fen)
  if (king) styles[king] = CHECK
  if (hintSquare) styles[hintSquare] = HINT
  if (selected) styles[selected] = HIGHLIGHT
  for (const { to, capture } of targets) styles[to] = { ...styles[to], ...(capture ? CAPTURE_RING : MOVE_DOT) }
  if (shown) styles[shown] = { ...styles[shown], ...CURSOR }

  return (
    <div
      className="board"
      ref={boardRef}
      tabIndex={0}
      role="application"
      aria-label="Tabuleiro"
      aria-describedby={helpId}
      onKeyDown={onKeyDown}
      // Com o mouse ou o dedo, o foco não mostra a casa escolhida pelo teclado.
      onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
    >
      <p id={helpId} className="visually-hidden">
        Use as setas para escolher uma casa, Enter para pegar ou soltar a peça e Esc para cancelar.
      </p>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      <Chessboard
        options={{
          id: 'tabuleiro',
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          lightSquareStyle: { backgroundColor: '#EBECD0' },
          darkSquareStyle: { backgroundColor: '#739552' },
          lightSquareNotationStyle: { color: '#4B6B2F' },
          // Contraste de 4,7:1 sobre a casa escura. O tom claro de antes ficava em 2,8:1.
          darkSquareNotationStyle: { color: '#16260C' },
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
          onSquareClick: ({ piece, square }) => activate(square as Square, piece?.pieceType),
        }}
      />
      {promoting && (
        <div className="promotion" role="dialog" aria-label="Escolha a peça da promoção">
          {PROMOTIONS.map(({ piece, label }, index) => (
            <button
              key={piece}
              autoFocus={index === 0}
              onClick={() => {
                onMove(promoting + piece)
                boardRef.current?.focus()
              }}
            >
              {label}
            </button>
          ))}
          <button
            onClick={() => {
              setPromotion(null)
              boardRef.current?.focus()
            }}
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  )
}
