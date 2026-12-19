import { accuracyOf, reviewMoves, type AnalysedPosition, type MoveClass, type MoveReview } from '../analysis/review'
import { botById, ratingLabel } from '../bots/catalog'
import { opposite, type Color } from '../game/clock'
import { fenAt } from '../game/game'
import { numberedLine } from '../game/notation'
import type { SavedGame } from '../game/savedGame'
import { getGame } from '../storage/db'
import { AnalysisGraph } from './AnalysisGraph'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { ClassMark, MOVE_CLASSES } from './ClassMark'
import { EvaluationBar } from './EvaluationBar'
import { resultLabel } from './labels'
import { MoveList } from './MoveList'
import { NotFound } from './NotFound'
import { useAnalysis } from './useAnalysis'
import { useSaved } from './useSaved'
import { useViewedPly } from './useViewedPly'

/** Nestas classificações, a tela mostra o que teria sido melhor. */
const ERRORS: MoveClass[] = ['inaccuracy', 'mistake', 'blunder']
const LINE_LENGTH = 6

export function AnalysisScreen({ id }: { id: string }) {
  const game = useSaved(() => getGame(id), id)
  if (game === undefined) return <main />
  return game?.result && game.moves.length > 0 ? <AnalysedGame key={id} game={game} /> : <NotFound />
}

function AnalysedGame({ game }: { game: SavedGame }) {
  const { state, start, cancel } = useAnalysis(game)
  const lastPly = game.moves.length
  const { ply, view, isLive } = useViewedPly(lastPly, 0)

  const bot = botById(game.botId)
  const result = resultLabel(game)
  const positions = state.stage === 'done' ? state.positions : null
  const reviews = positions && reviewMoves(game.moves.map(({ uci }) => uci), positions)
  const review = ply > 0 ? reviews?.[ply - 1] : undefined
  const better = positions && review && ERRORS.includes(review.kind) ? positions[ply - 1].line : []

  const player = (color: Color) => {
    const isBot = color !== game.playerColor
    const accuracy = positions && reviews && accuracyOf(reviews, positions, color)
    return (
      <div className="player">
        {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
        <span className="name">
          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && <small>{ratingLabel(bot)}</small>}
        </span>
        {accuracy != null && (
          <span className="accuracy">
            <small>Precisão</small> <strong>{accuracy.toFixed(1).replace('.', ',')}</strong>
          </span>
        )}
      </div>
    )
  }

  return (
    <main className="game analysis">
      <section className="table">
        {player(opposite(game.playerColor))}
        <div className="board-row">
          <EvaluationBar evaluation={positions && positions[ply]} orientation={game.playerColor} />
          <Board
            fen={fenAt(game, ply)}
            orientation={game.playerColor}
            movable={null}
            lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
            hintMove={better[0]}
            onMove={() => {}}
          />
        </div>
        {player(game.playerColor)}
      </section>

      <aside className="side panel">
        <div className="actions">
          <button className="wide" onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
            ‹
          </button>
          <button className="wide" onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
            ›
          </button>
        </div>
        {state.stage === 'running' && state.fraction !== null && (
          <div className="status">
            <p>Analisando a partida…</p>
            <button onClick={cancel}>Cancelar</button>
            <progress value={state.fraction} aria-label="Progresso da análise" />
          </div>
        )}
        {(state.stage === 'cancelled' || state.stage === 'failed') && (
          <div className="status" role={state.stage === 'failed' ? 'alert' : undefined}>
            <p>{state.stage === 'failed' ? 'A análise falhou.' : 'Análise cancelada.'}</p>
            <button className="primary" onClick={start}>
              {state.stage === 'failed' ? 'Tentar de novo' : 'Analisar'}
            </button>
          </div>
        )}
        {positions && reviews && (
          <>
            <div className="verdict" aria-live="polite">
              {review ? (
                <MoveVerdict game={game} ply={ply} review={review} positions={positions} better={better} />
              ) : (
                <>
                  <p>
                    <strong>{result?.title}</strong> {result?.reason}
                  </p>
                  <p>{errorSummary(reviews, game.playerColor)}</p>
                </>
              )}
            </div>
            <AnalysisGraph positions={positions} reviews={reviews} ply={ply} onSelect={view} />
          </>
        )}
        <MoveList
          moves={game.moves}
          ply={ply}
          onSelect={view}
          marks={reviews?.map(({ kind }) => <ClassMark kind={kind} />)}
        />
      </aside>
    </main>
  )
}

type MoveVerdictProps = {
  game: SavedGame
  ply: number
  review: MoveReview
  positions: AnalysedPosition[]
  better: string[]
}

function MoveVerdict({ game, ply, review, positions, better }: MoveVerdictProps) {
  const before = fenAt(game, ply - 1)
  return (
    <>
      <p>
        <ClassMark kind={review.kind} /> <strong>{numberedLine(before, [game.moves[ply - 1].uci])}</strong>{' '}
        {MOVE_CLASSES[review.kind].label} <small>({positions[ply].label})</small>
      </p>
      {better.length > 0 && (
        <p>
          Melhor era <strong>{numberedLine(before, better.slice(0, LINE_LENGTH))}</strong>
        </p>
      )}
    </>
  )
}

/** Como "Seus lances: 1 erro grave, 2 imprecisões." */
function errorSummary(reviews: MoveReview[], color: Color): string {
  const own = reviews.filter((_, index) => (index % 2 === 0) === (color === 'w'))
  const count = (kind: MoveClass, one: string, many: string) => {
    const total = own.filter((review) => review.kind === kind).length
    return total > 0 && `${total} ${total === 1 ? one : many}`
  }
  const parts = [
    count('blunder', 'erro grave', 'erros graves'),
    count('mistake', 'erro', 'erros'),
    count('inaccuracy', 'imprecisão', 'imprecisões'),
  ].filter(Boolean)
  return `Seus lances: ${parts.join(', ') || 'nenhum erro'}.`
}
