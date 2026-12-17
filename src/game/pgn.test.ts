import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { playMove, resign } from './game'
import { toPgn } from './pgn'
import { createGame, type SavedGame } from './savedGame'

const startedAt = new Date(2026, 0, 5, 23, 30).getTime()
const ana = { name: 'Ana', rating: 1000 }

function played(moves: string, playerColor: 'w' | 'b' = 'w'): SavedGame {
  const game = createGame({ botId: 'ana', playerColor, timeControl: '15+10' }, startedAt)
  return moves.split(' ').reduce<SavedGame>((current, uci) => ({ ...current, ...playMove(current, uci, startedAt) }), game)
}

describe('toPgn', () => {
  it('traz os dados da partida e volta a abrir com os mesmos lances', () => {
    const pgn = toPgn(played('f2f3 e7e5 g2g4 d8h4'), ana)
    const reopened = new Chess()
    reopened.loadPgn(pgn)
    expect(reopened.history()).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    expect(reopened.getHeaders()).toMatchObject({
      White: 'Você',
      Black: 'Ana (bot)',
      BlackElo: '1000',
      Date: '2026.01.05',
      Result: '0-1',
      TimeControl: '900+10',
    })
    expect(pgn.trimEnd()).toMatch(/Qh4# 0-1$/)
  })

  it('marca desistência e partida em andamento', () => {
    const open = played('e2e4', 'b')
    expect(toPgn(open, ana)).toContain('[White "Ana (bot)"]')
    expect(toPgn(open, ana).trimEnd()).toMatch(/1\. e4 \*$/)
    expect(toPgn({ ...open, ...resign(open, startedAt) }, ana).trimEnd()).toMatch(/1-0$/)
  })
})
