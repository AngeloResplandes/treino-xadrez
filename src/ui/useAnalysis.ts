import { useEffect, useState } from 'react'
import { analyseGame } from '../analysis/analyseGame'
import type { AnalysedPosition } from '../analysis/review'
import { engines } from '../engines'
import type { SavedGame } from '../game/savedGame'
import { getAnalysis, saveAnalysis } from '../storage/db'

/** "fraction" é null enquanto procura uma análise guardada. */
export type AnalysisState =
  | { stage: 'running'; fraction: number | null }
  | { stage: 'cancelled' | 'failed' }
  | { stage: 'done'; positions: AnalysedPosition[] }

/** Abre a análise guardada ou calcula uma nova. */
export function useAnalysis(game: SavedGame) {
  const [state, setState] = useState<AnalysisState>({ stage: 'running', fraction: null })
  const running = state.stage === 'running'

  useEffect(() => {
    if (!running) return
    const abort = new AbortController()
    const onProgress = (fraction: number) => !abort.signal.aborted && setState({ stage: 'running', fraction })
    loadOrAnalyse(game, abort.signal, onProgress).then(
      (positions) => !abort.signal.aborted && setState({ stage: 'done', positions }),
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setState({ stage: 'failed' })
      },
    )
    return () => abort.abort()
  }, [running])

  return {
    state,
    start: () => setState({ stage: 'running', fraction: null }),
    cancel: () => setState({ stage: 'cancelled' }),
  }
}

async function loadOrAnalyse(game: SavedGame, signal: AbortSignal, onProgress: (fraction: number) => void) {
  const moves = game.moves.map(({ uci }) => uci).join(' ')
  const saved = await getAnalysis(game.id).catch(() => undefined)
  // Desfazer reabre a partida, e a análise antiga deixa de valer.
  if (saved?.moves === moves) return saved.positions

  onProgress(0)
  const positions = await analyseGame(game, { engine: engines.stockfish, signal, onProgress })
  saveAnalysis({ gameId: game.id, version: 1, moves, positions }).catch(console.error)
  return positions
}
