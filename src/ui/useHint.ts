import { useEffect, useState } from 'react'
import { engines } from '../engines'

const HINT_MS = 1_000

/** "piece" destaca só a peça. "move" mostra também o destino. */
export type Hint = { stage: 'loading' | 'failed' } | { stage: 'piece' | 'move'; best: string }

/** Dica em duas etapas para a posição atual. Some quando a posição muda. */
export function useHint(moves: string[], available: boolean) {
  const [hint, setHint] = useState<Hint | null>(null)
  const loading = hint?.stage === 'loading'
  const position = moves.join(' ')

  useEffect(() => setHint(null), [position, available])

  useEffect(() => {
    if (!loading) return
    const abort = new AbortController()
    engines.stockfish.analyse({ moves, movetimeMs: HINT_MS }, abort.signal).then(
      ({ best }) => !abort.signal.aborted && setHint({ stage: 'piece', best }),
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setHint({ stage: 'failed' })
      },
    )
    return () => abort.abort()
  }, [loading, position])

  return {
    hint,
    /** Primeiro toque pede a dica, segundo mostra o lance. */
    advance() {
      if (!available || loading || hint?.stage === 'move') return
      setHint(hint?.stage === 'piece' ? { ...hint, stage: 'move' } : { stage: 'loading' })
    },
  }
}
