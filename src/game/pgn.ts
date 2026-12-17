import { Chess } from 'chess.js'
import { TIME_CONTROLS } from './game'
import type { SavedGame } from './savedGame'

type Opponent = { name: string; rating: number | null }

/** Partida em PGN, o formato que outros sites e programas de xadrez abrem. */
export function toPgn(game: SavedGame, bot: Opponent): string {
  const chess = new Chess()
  for (const { uci } of game.moves) chess.move(uci)

  const control = TIME_CONTROLS[game.timeControl]
  const botName = `${bot.name} (bot)`
  const youAreWhite = game.playerColor === 'w'
  const tags = {
    Event: 'Treino de xadrez',
    Site: '?',
    Date: localDate(game.startedAt),
    Round: '-',
    White: youAreWhite ? 'Você' : botName,
    Black: youAreWhite ? botName : 'Você',
    Result: pgnResult(game),
    ...(bot.rating && { [youAreWhite ? 'BlackElo' : 'WhiteElo']: String(bot.rating) }),
    TimeControl: control ? `${control.initialMs / 1000}+${control.incrementMs / 1000}` : '-',
  }
  for (const [name, value] of Object.entries(tags)) chess.setHeader(name, value)
  return `${chess.pgn()}\n`
}

function localDate(time: number): string {
  const date = new Date(time)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('.')
}

function pgnResult({ result }: SavedGame): string {
  if (!result) return '*'
  if (result.winner === null) return '1/2-1/2'
  return result.winner === 'w' ? '1-0' : '0-1'
}
