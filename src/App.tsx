import { useState } from 'react'
import { botById } from './bots/catalog'
import { engines } from './engines'
import type { GameSetup } from './game/game'
import { Diagnostics } from './ui/Diagnostics'
import { GameScreen } from './ui/GameScreen'
import { LoadingScreen } from './ui/LoadingScreen'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const [setup, setSetup] = useState<GameSetup | null>(null)
  const [gameNumber, setGameNumber] = useState(0)
  const [maiaReady, setMaiaReady] = useState(engines.maia.ready)

  if (typeof WebAssembly === 'undefined') {
    return (
      <main className="notice">
        <h1>Seu navegador não é compatível</h1>
        <p>Os bots precisam de WebAssembly. Atualize o navegador ou use uma versão recente de Chrome, Firefox ou Safari.</p>
      </main>
    )
  }

  if (location.hash === '#diagnostico') return <Diagnostics />

  if (!setup) return <SetupScreen onStart={setSetup} />

  const bot = botById(setup.botId)
  const exit = () => setSetup(null)

  if (bot.engine.kind === 'maia' && !setup.stockfishFallback && !maiaReady) {
    return (
      <LoadingScreen
        bot={bot}
        onReady={() => setMaiaReady(true)}
        onUseStockfish={() => setSetup({ ...setup, stockfishFallback: true })}
        onExit={exit}
      />
    )
  }

  return (
    <GameScreen
      key={gameNumber}
      setup={setup}
      onRematch={() => setGameNumber((current) => current + 1)}
      onExit={exit}
    />
  )
}
