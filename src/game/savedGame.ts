import { newGame, pauseGame, type GameSetup, type GameState } from './game'

/** Partida com o que é preciso para guardar e reencontrar. */
export type SavedGame = GameState & {
  id: string
  /** Versão do formato, para converter partidas antigas se ele mudar. */
  version: 1
  startedAt: number
  savedAt: number
}

export function createGame(setup: GameSetup, now: number, random = Math.random()): SavedGame {
  const suffix = Math.floor(random * 36 ** 4).toString(36).padStart(4, '0')
  return { ...newGame(setup), id: now.toString(36) + suffix, version: 1, startedAt: now, savedAt: now }
}

/** Partida que volta do armazenamento: o tempo em que ela ficou fechada não conta. */
export const restoreGame = (saved: SavedGame): SavedGame => ({ ...saved, ...pauseGame(saved, saved.savedAt) })

/** Partida sem lances não é guardada, a não ser que eles tenham sido desfeitos. */
export const worthSaving = (game: GameState): boolean => game.moves.length > 0 || game.assists.includes('undo')
