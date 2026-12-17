import { useState, type PointerEvent } from 'react'
import type { AnalysedPosition, MoveReview } from '../analysis/review'

type AnalysisGraphProps = {
  positions: AnalysedPosition[]
  reviews: MoveReview[]
  ply: number
  onSelect: (ply: number) => void
}

/**
 * Chance de vitória das brancas ao longo da partida. A linha do meio é a igualdade.
 * Pelo teclado, a mesma navegação está na lista de lances e nas setas.
 */
export function AnalysisGraph({ positions, reviews, ply, onSelect }: AnalysisGraphProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const last = positions.length - 1
  const left = (index: number) => `${(index / last) * 100}%`
  const line = positions.map(({ chance }, index) => `${index},${100 - chance}`).join(' ')

  const plyAt = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const { left: start, width } = currentTarget.getBoundingClientRect()
    return Math.min(last, Math.max(0, Math.round(((clientX - start) / width) * last)))
  }
  const onMove = (event: PointerEvent<HTMLElement>) => {
    const target = plyAt(event)
    setHovered(target)
    if (event.buttons > 0) onSelect(target)
  }

  const shown = hovered ?? ply
  return (
    <figure
      className="graph"
      role="img"
      aria-label="Gráfico da chance de vitória das brancas, lance a lance"
      onPointerDown={(event) => onSelect(plyAt(event))}
      onPointerMove={onMove}
      onPointerLeave={() => setHovered(null)}
    >
      <svg viewBox={`0 0 ${last} 100`} preserveAspectRatio="none" aria-hidden="true">
        <polygon points={`0,100 ${line} ${last},100`} />
        <line x1="0" y1="50" x2={last} y2="50" />
      </svg>
      <span className="cursor" style={{ left: left(shown) }} />
      {reviews.map(
        ({ kind }, index) =>
          (kind === 'mistake' || kind === 'blunder') && (
            <span
              key={index}
              className={`dot ${kind}`}
              style={{ left: left(index + 1), top: `${100 - positions[index + 1].chance}%` }}
            />
          ),
      )}
      <figcaption className={shown > last / 2 ? 'at-left' : 'at-right'}>{positions[shown].label}</figcaption>
    </figure>
  )
}
