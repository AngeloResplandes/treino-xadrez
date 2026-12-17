import { useState } from 'react'
import type { GameSetup } from './game/game'
import { createGame, type SavedGame } from './game/savedGame'
import { Diagnostics } from './ui/Diagnostics'
import { GameRoute } from './ui/GameRoute'
import { Nav } from './ui/Nav'
import { navigate, paths, useRoute } from './ui/route'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const route = useRoute()
  const [started, setStarted] = useState<SavedGame | null>(null)

  if (typeof WebAssembly === 'undefined') {
    return (
      <main className="notice">
        <h1>Seu navegador não é compatível</h1>
        <p>Os bots precisam de WebAssembly. Atualize o navegador ou use uma versão recente de Chrome, Firefox ou Safari.</p>
      </main>
    )
  }

  const start = ({ botId, playerColor, timeControl, stockfishFallback }: GameSetup) => {
    const game = createGame({ botId, playerColor, timeControl, stockfishFallback }, Date.now())
    setStarted(game)
    navigate(paths.game(game.id))
  }

  const screen = () => {
    switch (route.name) {
      case 'diagnostics':
        return <Diagnostics />
      case 'game':
        if (started?.id === route.id) return <GameRoute key={route.id} initial={started} onStart={start} />
        return <NotFound />
      case 'home':
        return <SetupScreen onStart={start} />
      default:
        return <NotFound />
    }
  }

  return (
    <div className="app">
      <Nav current={route.name} />
      {screen()}
    </div>
  )
}

function NotFound() {
  return (
    <main className="notice">
      <h1>Não encontramos esta partida</h1>
      <p>Ela pode ter sido apagada ou jogada em outro navegador.</p>
      <a href={paths.home}>Escolher um bot</a>
    </main>
  )
}
