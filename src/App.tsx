import { useState } from 'react'
import type { GameSetup } from './game/game'
import { Diagnostics } from './ui/Diagnostics'
import { GameScreen } from './ui/GameScreen'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const [setup, setSetup] = useState<GameSetup | null>(null)
  const [gameNumber, setGameNumber] = useState(0)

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

  return (
    <GameScreen
      key={gameNumber}
      setup={setup}
      onRematch={() => setGameNumber((current) => current + 1)}
      onExit={() => setSetup(null)}
    />
  )
}
