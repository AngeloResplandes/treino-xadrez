import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game/game'
import { worthSaving, type SavedGame } from '../game/savedGame'
import { saveGame } from '../storage/db'
import { persistStorage } from '../storage/persist'

const CLOCK_SAVE_MS = 5_000

/**
 * Guarda a partida a cada mudança e devolve true quando o navegador não deixa.
 * Com o relógio correndo, guarda também de tempos em tempos: se o navegador fechar sem avisar, perdem-se só segundos.
 */
export function useAutosave({ id, version, startedAt }: SavedGame, game: GameState): boolean {
  const [failed, setFailed] = useState(false)
  const latest = useRef(game)
  latest.current = game
  const askedToPersist = useRef(false)

  const save = () => {
    if (!worthSaving(latest.current)) return
    saveGame({ ...latest.current, id, version, startedAt, savedAt: Date.now() }).then(
      () => {
        setFailed(false)
        if (askedToPersist.current) return
        askedToPersist.current = true
        persistStorage().catch((error) => console.error(error))
      },
      (error) => {
        console.error(error)
        setFailed(true)
      },
    )
  }

  useEffect(save, [game.moves, game.result, game.assists])

  const clockRunning = game.clock?.running != null
  useEffect(() => {
    if (!clockRunning) return
    const timer = setInterval(save, CLOCK_SAVE_MS)
    return () => clearInterval(timer)
  }, [clockRunning])

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [])

  return failed
}
