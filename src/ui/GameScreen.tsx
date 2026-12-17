import { useEffect, useState, type ReactNode } from 'react'
import { botById, ratingLabel } from '../bots/catalog'
import { opposite, type Color } from '../game/clock'
import { fenAt } from '../game/game'
import type { SavedGame } from '../game/savedGame'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { EvaluationBar } from './EvaluationBar'
import { formatClock, resultLabel } from './labels'
import { MoveList } from './MoveList'
import { paths } from './route'
import { useAutosave } from './useAutosave'
import { useEvaluation } from './useEvaluation'
import { useGame } from './useGame'
import { useHint } from './useHint'
import { usePreference } from './usePreference'
import { useSound } from './useSound'

type GameScreenProps = { initial: SavedGame; onRematch: () => void; onExit: () => void }

export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
  const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(initial)
  const saveFailed = useAutosave(initial, game)
  const [orientation, setOrientation] = useState<Color>(initial.playerColor)
  const [viewedPly, setViewedPly] = useState<number | null>(null)
  const [confirmingResign, setConfirmingResign] = useState(false)

  const bot = botById(initial.botId)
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
  const fen = fenAt(game, ply)
  const uciMoves = game.moves.map((played) => played.uci)
  const { hint, advance: advanceHint } = useHint(uciMoves, canMove)
  const hintedMove = hint && 'best' in hint ? hint.best : undefined

  const [showEvaluation, toggleEvaluation] = usePreference('avaliacao', false)
  const evaluation = useEvaluation(uciMoves.slice(0, ply), fen, showEvaluation)
  const [soundOn, toggleSound] = usePreference('som', true)
  useSound(game, soundOn)
  const isOver = game.result !== null
  // Também marca a partida que volta a correr depois de desfazer o fim.
  useEffect(() => {
    if (showEvaluation) addAssist('evaluation')
  }, [showEvaluation, isOver])

  const showHint = () => {
    addAssist('hint')
    advanceHint()
  }

  const takeBack = () => {
    setViewedPly(null)
    setConfirmingResign(false)
    undo()
  }

  const player = (color: Color): ReactNode => {
    const isBot = color !== initial.playerColor
    const time = timeLeft(color)
    return (
      <div className="player">
        {color !== orientation && (
          <a className="back" href={paths.home} aria-label="Voltar ao início">
            ←
          </a>
        )}
        {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
        <span className="name">
          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && (
            <small>
              {ratingLabel(bot)}
              {initial.stockfishFallback && ' · Stockfish'}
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
        <div className="board-row">
          {showEvaluation && <EvaluationBar evaluation={evaluation} orientation={orientation} />}
          <Board
            fen={fen}
            orientation={orientation}
            movable={canMove ? initial.playerColor : null}
            lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
            hintSquare={hintedMove?.slice(0, 2)}
            hintMove={hint?.stage === 'move' ? hintedMove : undefined}
            onMove={move}
          />
        </div>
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
        {saveFailed && <p className="status">O navegador não deixou guardar esta partida. Ela some ao fechar a página.</p>}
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
        {hint?.stage === 'failed' && (
          <p className="status" role="alert">
            Não foi possível calcular a dica. Tente de novo.
          </p>
        )}
        <div className="actions">
          <button onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
            ‹
          </button>
          <button onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
            ›
          </button>
          <button onClick={showHint} disabled={!canMove || hint?.stage === 'loading' || hint?.stage === 'move'}>
            {hint?.stage === 'loading' ? 'Pensando' : hint?.stage === 'piece' ? 'Ver lance' : 'Dica'}
          </button>
          <button onClick={takeBack} disabled={!canUndo}>
            Desfazer
          </button>
          {confirmingResign && !result ? (
            <>
              <button className="danger wide" onClick={resign}>
                Confirmar
              </button>
              <button className="wide" onClick={() => setConfirmingResign(false)}>
                Voltar
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setOrientation(opposite(orientation))}>Girar</button>
              <button onClick={toggleEvaluation} aria-pressed={showEvaluation}>
                Avaliação
              </button>
              <button onClick={toggleSound} aria-pressed={soundOn}>
                Som
              </button>
              <button onClick={() => setConfirmingResign(true)} disabled={result !== null}>
                Desistir
              </button>
            </>
          )}
        </div>
      </aside>
    </main>
  )
}
