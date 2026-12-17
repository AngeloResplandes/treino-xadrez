import { useEffect, useState, type ReactNode } from 'react'
import { botById, ratingLabel } from '../bots/catalog'
import { opposite, type Color } from '../game/clock'
import { fenAt, type GameSetup } from '../game/game'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { formatClock, resultLabel } from './labels'
import { MoveList } from './MoveList'
import { useGame } from './useGame'

type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }

export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
  const { game, engineFailed, botThinking, timeLeft, move, resign, retryEngine } = useGame(setup)
  const [orientation, setOrientation] = useState<Color>(setup.playerColor)
  const [viewedPly, setViewedPly] = useState<number | null>(null)
  const [confirmingResign, setConfirmingResign] = useState(false)

  const bot = botById(setup.botId)
  const lastPly = game.moves.length
  const ply = viewedPly ?? lastPly
  const isLive = ply === lastPly
  const view = (next: number) => setViewedPly(next >= lastPly ? null : Math.max(0, next))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') view(ply - 1)
      if (event.key === 'ArrowRight') view(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const result = resultLabel(game)
  const canMove = isLive && !result && !botThinking && !engineFailed
  const lastSan = game.moves.at(-1)?.san

  const player = (color: Color): ReactNode => {
    const isBot = color !== setup.playerColor
    const time = timeLeft(color)
    return (
      <div className="player">
        {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
        <span className="name">
          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && (
            <small>
              {ratingLabel(bot)}
              {setup.stockfishFallback && ' · Stockfish'}
            </small>
          )}
          {isBot && botThinking && <small>pensando…</small>}
        </span>
        {time !== null && (
          <time className={game.clock?.running === color ? 'clock running' : 'clock'}>{formatClock(time)}</time>
        )}
      </div>
    )
  }

  return (
    <main className="game">
      <section className="table">
        {player(opposite(orientation))}
        <Board
          fen={fenAt(game, ply)}
          orientation={orientation}
          movable={canMove ? setup.playerColor : null}
          lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
          onMove={move}
        />
        {player(orientation)}
      </section>

      <aside className="side panel">
        <p className="visually-hidden" aria-live="polite">
          {lastSan && `${botThinking ? 'Você jogou' : `${bot.name} jogou`} ${lastSan}`}
        </p>
        {engineFailed && (
          <div className="status" role="alert">
            <p>O bot parou de responder. O relógio está pausado.</p>
            <button className="primary" onClick={retryEngine}>
              Tentar de novo
            </button>
          </div>
        )}
        {result && (
          <div className="status" role="status">
            <p>
              <strong>{result.title}</strong> {result.reason}
            </p>
            <button className="primary" onClick={onRematch}>
              Revanche
            </button>
            <button onClick={onExit}>Trocar de bot</button>
          </div>
        )}
        <MoveList moves={game.moves} ply={ply} onSelect={view} />
        <div className="actions">
          <button onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
            ‹
          </button>
          <button onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
            ›
          </button>
          <button onClick={() => setOrientation(opposite(orientation))}>Girar</button>
          {!result && !confirmingResign && <button onClick={() => setConfirmingResign(true)}>Desistir</button>}
          {!result && confirmingResign && (
            <>
              <button className="danger" onClick={resign}>
                Confirmar
              </button>
              <button onClick={() => setConfirmingResign(false)}>Voltar</button>
            </>
          )}
        </div>
      </aside>
    </main>
  )
}
