import { useEffect, useState } from 'react'

/** Posição mostrada na tela, com as setas do teclado. Acompanha o último lance até a pessoa voltar. */
export function useViewedPly(lastPly: number, initial: number | null = null) {
  const [viewed, setViewed] = useState(initial)
  const ply = viewed ?? lastPly
  const view = (next: number) => setViewed(next >= lastPly ? null : Math.max(0, next))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') view(ply - 1)
      if (event.key === 'ArrowRight') view(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return { ply, view, isLive: ply === lastPly }
}
