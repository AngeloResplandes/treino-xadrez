import { describe, expect, it } from 'vitest'
import { newGame, playMove, resign, withAssist } from '../game/game'
import { formatClock, resultLabel } from './labels'

describe('formatClock', () => {
  it.each([
    [300_000, '5:00'],
    [299_100, '5:00'],
    [61_000, '1:01'],
    [20_000, '0:20'],
    [19_990, '0:19.9'],
    [9_040, '0:09.0'],
    [0, '0:00.0'],
  ])('%i ms vira %s', (ms, label) => expect(formatClock(ms)).toBe(label))
})

describe('resultLabel', () => {
  it('fala do ponto de vista do jogador', () => {
    const game = newGame({ botId: 'nilo', playerColor: 'b', timeControl: 'none' })
    expect(resultLabel(game)).toBeNull()
    expect(resultLabel(resign(game, 0))).toEqual({ title: 'Você perdeu', reason: 'por desistência' })
    expect(resultLabel(resign(withAssist(game, 'hint'), 0))?.reason).toBe('por desistência, com ajuda')
    const mate = ['f2f3', 'e7e5', 'g2g4', 'd8h4'].reduce((state, uci) => playMove(state, uci, 0), game)
    expect(resultLabel(mate)).toEqual({ title: 'Você venceu', reason: 'por xeque-mate' })
  })
})
