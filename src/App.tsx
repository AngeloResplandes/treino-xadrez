import { useState } from 'react'
import type { GameSetup } from './game/game'
import { createGame, type SavedGame } from './game/savedGame'
import { AboutScreen } from './ui/AboutScreen'
import { AnalysisScreen } from './ui/AnalysisScreen'
import { Diagnostics } from './ui/Diagnostics'
import { GameRoute } from './ui/GameRoute'
import { HistoryScreen } from './ui/HistoryScreen'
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
        return <GameRoute id={route.id} started={started} onStart={start} />
      case 'history':
        return <HistoryScreen />
      case 'about':
        return <AboutScreen />
      case 'home':
        return <SetupScreen onStart={start} />
      case 'analysis':
        return <AnalysisScreen id={route.id} />
    }
  }

  return (
    <div className="app">
      <Nav current={route.name} />
      {screen()}
    </div>
  )
}
