import { useState } from 'react'
import { botById, BOTS, ratingLabel } from '../bots/catalog'
import { toPgn } from '../game/pgn'
import type { SavedGame } from '../game/savedGame'
import { deleteAllGames, deleteGame, listGames } from '../storage/db'
import { isPersisted } from '../storage/persist'
import { Avatar } from './Avatar'
import { resultLabel } from './labels'
import { paths } from './route'
import { useSaved } from './useSaved'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function HistoryScreen() {
  const [version, setVersion] = useState(0)
  const [botId, setBotId] = useState('')
  const [deleteFailed, setDeleteFailed] = useState(false)
  const games = useSaved(listGames, String(version))
  const persisted = useSaved(isPersisted, 'persisted')

  const remove = (action: Promise<void>) => {
    action.then(
      () => setDeleteFailed(false),
      (error) => {
        console.error(error)
        setDeleteFailed(true)
      },
    ).then(() => setVersion((current) => current + 1))
  }

  const opponents = BOTS.filter((bot) => games?.some((game) => game.botId === bot.id))
  // Se a última partida contra o bot filtrado for apagada, volta a mostrar todas.
  const filter = opponents.some((bot) => bot.id === botId) ? botId : ''
  const shown = games?.filter((game) => !filter || game.botId === filter)

  return (
    <main className="setup">
      <h1>Histórico</h1>
      {games === null && <p role="alert">O navegador não deixou ler as partidas guardadas.</p>}
      {deleteFailed && <p role="alert">Não foi possível apagar. Tente de novo.</p>}
      {games?.length === 0 && <p>Suas partidas aparecem aqui. Elas ficam guardadas só neste navegador.</p>}
      {games && games.length > 0 && persisted === false && (
        <p className="hint">
          O navegador pode apagar estas partidas se o site ficar muitos dias sem ser aberto. Para evitar, adicione o
          site à tela inicial.
        </p>
      )}
      {games && games.length > 0 && (
        <div className="history-tools">
          <label>
            Bot{' '}
            <select value={filter} onChange={(event) => setBotId(event.target.value)}>
              <option value="">Todos</option>
              {opponents.map((bot) => (
                <option key={bot.id} value={bot.id}>
                  {bot.name}
                </option>
              ))}
            </select>
          </label>
          <ConfirmButton
            label="Apagar tudo"
            question={games.length === 1 ? 'Apagar 1 partida' : `Apagar as ${games.length} partidas`}
            onConfirm={() => remove(deleteAllGames())}
          />
        </div>
      )}
      <ul className="history">
        {shown?.map((game) => <HistoryItem key={game.id} game={game} onDelete={() => remove(deleteGame(game.id))} />)}
      </ul>
    </main>
  )
}

function HistoryItem({ game, onDelete }: { game: SavedGame; onDelete: () => void }) {
  const bot = botById(game.botId)
  const result = resultLabel(game)
  return (
    <li className="panel">
      <Avatar bot={bot} />
      <div className="about">
        <strong>{bot.name}</strong>{' '}
        <small>
          {ratingLabel(bot)}
          {game.stockfishFallback && ' · Stockfish'}
        </small>
        <p>{result ? `${result.title} ${result.reason}` : 'Em andamento'}</p>
        <small>{DATE.format(game.startedAt)}</small>
      </div>
      <div className="item-actions">
        <a className="button" href={result ? paths.analysis(game.id) : paths.game(game.id)}>
          {result ? 'Analisar' : 'Continuar'}
        </a>
        <button onClick={() => download(game)}>PGN</button>
        <ConfirmButton label="Apagar" question="Confirmar" onConfirm={onDelete} />
      </div>
    </li>
  )
}

function ConfirmButton({ label, question, onConfirm }: { label: string; question: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button onClick={() => setAsking(true)}>{label}</button>
  return (
    <>
      <button className="danger" onClick={() => (setAsking(false), onConfirm())}>
        {question}
      </button>
      <button onClick={() => setAsking(false)}>Voltar</button>
    </>
  )
}

function download(game: SavedGame): void {
  const url = URL.createObjectURL(new Blob([toPgn(game, botById(game.botId))], { type: 'application/x-chess-pgn' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${game.botId}-${game.id}.pgn`
  link.click()
  // O Safari lê o arquivo só depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
