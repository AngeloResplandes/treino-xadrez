import { useState } from 'react'
import { botById } from '../bots/catalog'
import { engines } from '../engines'
import type { GameSetup } from '../game/game'
import { restoreGame, type SavedGame } from '../game/savedGame'
import { getGame } from '../storage/db'
import { GameScreen } from './GameScreen'
import { LoadingScreen } from './LoadingScreen'
import { NotFound } from './NotFound'
import { navigate, paths } from './route'
import { useSaved } from './useSaved'

type GameRouteProps = {
  id: string
  /** Partida recém-criada, que só é guardada depois do primeiro lance. */
  started: SavedGame | null
  onStart: (setup: GameSetup) => void
}

export function GameRoute({ id, started, onStart }: GameRouteProps) {
  const saved = useSaved(() => getGame(id), id)
  if (saved === undefined) return <main />
  const game = saved ?? (started?.id === id ? started : null)
  return game ? <PreparedGame key={id} initial={restoreGame(game)} onStart={onStart} /> : <NotFound />
}

/** Prepara o motor do bot antes de abrir a partida. O relógio só volta a correr depois disso. */
function PreparedGame({ initial, onStart }: { initial: SavedGame; onStart: (setup: GameSetup) => void }) {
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
