import { useState } from 'react'
import { botById } from '../bots/catalog'
import { engines } from '../engines'
import type { GameSetup } from '../game/game'
import type { SavedGame } from '../game/savedGame'
import { GameScreen } from './GameScreen'
import { LoadingScreen } from './LoadingScreen'
import { navigate, paths } from './route'

type GameRouteProps = { initial: SavedGame; onStart: (setup: GameSetup) => void }

/** Prepara o motor do bot antes de abrir a partida. */
export function GameRoute({ initial, onStart }: GameRouteProps) {
  const [game, setGame] = useState(initial)
  const [maiaReady, setMaiaReady] = useState(engines.maia.ready)
  const bot = botById(game.botId)
  const exit = () => navigate(paths.home)

  if (bot.engine.kind === 'maia' && !game.stockfishFallback && !game.result && !maiaReady) {
    return (
      <LoadingScreen
        bot={bot}
        onReady={() => setMaiaReady(true)}
        onUseStockfish={() => setGame({ ...game, stockfishFallback: true })}
        onExit={exit}
      />
    )
  }

  return <GameScreen initial={game} onRematch={() => onStart(game)} onExit={exit} />
}
