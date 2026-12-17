import { useEffect, useRef } from 'react'
import type { GameState } from '../game/game'
import { playSound, soundFor } from './sound'

/** Toca a cada lance novo e no fim da partida. Desfazer e reabrir uma partida não fazem som. */
export function useSound(game: GameState, enabled: boolean) {
  const heard = useRef({ plies: game.moves.length, over: game.result !== null })

  useEffect(() => {
    const { plies, over } = heard.current
    const now = { plies: game.moves.length, over: game.result !== null }
    heard.current = now
    const sound = now.plies > plies || (now.over && !over) ? soundFor(game) : null
    if (enabled && sound) playSound(sound)
  }, [game.moves.length, game.result, enabled])
}
