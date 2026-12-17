import { describe, expect, it } from 'vitest'
import { newGame, playMove } from '../game/game'
import { soundFor } from './sound'

const after = (moves: string) =>
  moves
    .split(' ')
    .reduce((game, uci) => playMove(game, uci, 0), newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))

describe('soundFor', () => {
  it.each([
    ['e2e4', 'move'],
    ['e2e4 d7d5 e4d5', 'capture'],
    ['e2e4 f7f6 d1h5', 'check'],
    ['f2f3 e7e5 g2g4 d8h4', 'end'],
  ])('%s toca %s', (moves, sound) => expect(soundFor(after(moves))).toBe(sound))

  it('fica em silêncio antes do primeiro lance', () => {
    expect(soundFor(newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))).toBeNull()
  })
})
