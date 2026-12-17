import { describe, expect, it } from 'vitest'
import { newGame, type GameState } from './game'
import { scoreAgainst } from './score'

const game = (changes: Partial<GameState>): GameState => ({
  ...newGame({ botId: 'ana', playerColor: 'b', timeControl: 'none' }),
  ...changes,
})
const won = { winner: 'b', reason: 'checkmate' } as const
const lost = { winner: 'w', reason: 'timeout' } as const
const drawn = { winner: null, reason: 'stalemate' } as const

describe('scoreAgainst', () => {
  it('separa as partidas com ajuda', () => {
    const games = [
      game({ result: won }),
      game({ result: lost }),
      game({ result: drawn }),
      game({ result: won, assists: ['hint'] }),
    ]
    expect(scoreAgainst(games, 'ana')).toEqual({
      clean: { wins: 1, draws: 1, losses: 1 },
      assisted: { wins: 1, draws: 0, losses: 0 },
    })
  })

  it('ignora outros bots, partidas abertas e as jogadas com o Stockfish de emergência', () => {
    const games = [game({}), game({ botId: 'nina', result: won }), game({ result: won, stockfishFallback: true })]
    const empty = { wins: 0, draws: 0, losses: 0 }
    expect(scoreAgainst(games, 'ana')).toEqual({ clean: empty, assisted: empty })
  })
})
