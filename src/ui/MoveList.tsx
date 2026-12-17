import { useEffect, useRef, type ReactNode } from 'react'
import type { MoveRecord } from '../game/game'

type MoveListProps = {
  moves: MoveRecord[]
  ply: number
  onSelect: (ply: number) => void
  /** Classificação ao lado de cada lance, na análise. */
  marks?: ReactNode[]
}

export function MoveList({ moves, ply, onSelect, marks }: MoveListProps) {
  const list = useRef<HTMLOListElement>(null)

  // Rola só a lista. scrollIntoView também rolaria a página no celular.
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (!list.current || !current) return
    list.current.scrollTo({
      left: current.offsetLeft - list.current.clientWidth / 2,
      top: current.offsetTop - list.current.clientHeight / 2,
    })
  }, [ply])

  return (
    <ol className="moves" ref={list} aria-label="Lances">
      {moves.map(({ san }, index) => (
        <li key={index}>
          {index % 2 === 0 && <span className="number">{index / 2 + 1}.</span>}
          <button aria-current={index + 1 === ply ? 'step' : undefined} onClick={() => onSelect(index + 1)}>
            {san}
            {marks?.[index]}
          </button>
        </li>
      ))}
    </ol>
  )
}
