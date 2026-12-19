import { useEffect, useState } from 'react'
import { STOCKFISH_MIN_ELO, stockfishFor, type Bot } from '../bots/catalog'
import { engines } from '../engines'
import { keepMaiaOffline } from '../offline/register'
import { Avatar } from './Avatar'

type LoadingScreenProps = { bot: Bot; onReady: () => void; onUseStockfish: () => void; onExit: () => void }

/** Aparece só na primeira partida contra um bot de Maia-3 depois de abrir o site. */
export function LoadingScreen({ bot, onReady, onUseStockfish, onExit }: LoadingScreenProps) {
  const [fraction, setFraction] = useState(0)
  const [attempt, setAttempt] = useState(1)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    engines.maia.load((value) => active && setFraction(value)).then(
      () => {
        keepMaiaOffline()
        if (active) onReady()
      },
      (error) => {
        console.error(error)
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
    // Cada tentativa inicia um único carregamento.
  }, [attempt])

  const retry = () => {
    setFailed(false)
    setFraction(0)
    setAttempt(attempt + 1)
  }

  const percent = Math.round(fraction * 100)
  const tooStrong = (bot.rating ?? 0) < STOCKFISH_MIN_ELO

  return (
    <main className="loading">
      <Avatar bot={bot} />
      {failed ? (
        <div role="alert">
          <h1>{bot.name} não conseguiu chegar</h1>
          <p>
            {navigator.onLine
              ? 'O primeiro jogo contra este bot precisa baixar até 26 MB. Confira sua conexão e tente de novo.'
              : 'Você está sem internet. O primeiro jogo contra este bot precisa baixar até 26 MB. Depois disso, ele funciona sem conexão.'}
          </p>
          <p>
            Você também pode jogar agora com o Stockfish no lugar deste bot.{' '}
            {tooStrong
              ? `Neste nível ele joga mais forte que o rating indicado: cerca de ${stockfishFor(bot).elo}.`
              : 'O rating é parecido, mas os erros são menos humanos.'}
          </p>
          <button className="primary" onClick={retry}>
            Tentar de novo
          </button>
          <button onClick={onUseStockfish}>Jogar com Stockfish</button>
        </div>
      ) : (
        <div>
          <h1>Preparando {bot.name}</h1>
          <progress value={fraction} aria-label="Download do bot" />
          <p>{percent < 100 ? `${percent}% de 26 MB, só na primeira vez` : 'Quase lá…'}</p>
        </div>
      )}
      <button onClick={onExit}>Trocar de bot</button>
    </main>
  )
}
