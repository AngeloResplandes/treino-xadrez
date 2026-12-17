import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  checkedKing,
  checkFlag,
  currentFen,
  legalTargets,
  newGame,
  pauseGame,
  playMove,
  repeatsPosition,
  resign,
  resultOf,
  resumeGame,
  turn,
  undo,
  undoPly,
  withAssist,
  type GameState,
  type TimeControlId,
} from './game'

const start = (timeControl: TimeControlId = 'none') => newGame({ botId: 'nilo', playerColor: 'w', timeControl })

const play = (game: GameState, moves: string, now = 0) =>
  moves.split(' ').reduce((state, uci) => playMove(state, uci, now), game)

describe('lances', () => {
  it('registra o lance em UCI e SAN e passa a vez', () => {
    const game = play(start(), 'e2e4 e7e5 g1f3')
    expect(game.moves.map((move) => move.san)).toEqual(['e4', 'e5', 'Nf3'])
    expect(turn(game)).toBe('b')
  })

  it('ignora lance ilegal', () => {
    const game = start()
    expect(playMove(game, 'e2e5', 0)).toBe(game)
  })

  it('aceita roque e en passant', () => {
    expect(play(start(), 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1').moves.at(-1)?.san).toBe('O-O')
    expect(play(start(), 'e2e4 a7a6 e4e5 d7d5 e5d6').moves.at(-1)?.san).toBe('exd6')
  })

  it('exige a peça na promoção', () => {
    const before = play(start(), 'h2h4 g7g5 h4g5 h7h6 g5h6 a7a6 h6h7 a6a5')
    expect(legalTargets(currentFen(before), 'h7')).toContainEqual({ to: 'g8', capture: true, promotion: true })
    expect(playMove(before, 'h7g8', 0)).toBe(before)
    expect(playMove(before, 'h7g8n', 0).moves.at(-1)?.san).toBe('hxg8=N')
  })

  it('informa o rei em xeque', () => {
    expect(checkedKing(currentFen(start()))).toBeNull()
    expect(checkedKing(currentFen(play(start(), 'e2e4 f7f6 d1h5')))).toBe('e8')
  })
})

describe('fim de jogo', () => {
  it('xeque-mate', () => {
    const game = play(start(), 'f2f3 e7e5 g2g4 d8h4')
    expect(game.result).toEqual({ winner: 'b', reason: 'checkmate' })
    expect(playMove(game, 'a2a3', 0)).toBe(game)
  })

  it('afogamento', () => {
    const moves =
      'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6'
    expect(play(start(), moves).result).toEqual({ winner: null, reason: 'stalemate' })
  })

  it('repetição tripla', () => {
    const game = play(start(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    expect(game.result).toEqual({ winner: null, reason: 'repetition' })
  })

  it('prevê a repetição antes do lance', () => {
    const moves = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'.split(' ')
    expect(repeatsPosition(moves, 'f6g8')).toBe(true)
    expect(repeatsPosition(moves, 'e7e5')).toBe(false)
  })

  it('material insuficiente e 50 lances', () => {
    expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KB2 w - - 0 1'))).toEqual({ winner: null, reason: 'insufficient' })
    expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KR2 w - - 100 80'))).toEqual({ winner: null, reason: 'fifty-move' })
  })

  it('desistência dá a vitória ao bot', () => {
    expect(resign(play(start(), 'e2e4 e7e5'), 0).result).toEqual({ winner: 'b', reason: 'resignation' })
  })
})

describe('tempo', () => {
  it('perde quem fica sem tempo', () => {
    const game = play(start('5+0'), 'e2e4')
    expect(checkFlag(game, 299_999)).toBe(game)
    expect(checkFlag(game, 300_000).result).toEqual({ winner: 'w', reason: 'timeout' })
  })

  it('recusa lance feito depois do fim do tempo', () => {
    const late = playMove(play(start('5+0'), 'e2e4'), 'e7e5', 300_000)
    expect(late.moves).toHaveLength(1)
    expect(late.result?.reason).toBe('timeout')
  })

  it('empata quando o adversário só tem rei e bispo', () => {
    const fen = '4k3/8/8/8/8/8/q7/4KB2 b - - 0 1'
    const clock = { w: 1_000, b: 1_000, running: 'b' as const, since: 0 }
    const game: GameState = { ...start('5+0'), clock, moves: [{ uci: 'e2e4', san: 'e4', fen, clock }] }
    expect(checkFlag(game, 1_000).result).toEqual({ winner: null, reason: 'timeout' })
  })

  it('para o relógio na pausa e o retoma para quem tem a vez', () => {
    const paused = pauseGame(play(start('5+0'), 'e2e4'), 1_000)
    expect(checkFlag(paused, 999_999)).toBe(paused)
    expect(resumeGame(paused, 5_000).clock).toMatchObject({ b: 299_000, running: 'b', since: 5_000 })
  })
})

describe('desfazer', () => {
  it('volta à vez do jogador, com ou sem a resposta do bot', () => {
    const afterReply = play(start(), 'e2e4 e7e5 g1f3 b8c6')
    expect(undo(afterReply, 0).moves.map((move) => move.uci)).toEqual(['e2e4', 'e7e5'])
    const botThinking = play(start(), 'e2e4 e7e5 g1f3')
    expect(undo(botThinking, 0).moves.map((move) => move.uci)).toEqual(['e2e4', 'e7e5'])
  })

  it('não desfaz antes do primeiro lance do jogador', () => {
    expect(undoPly(start())).toBeNull()
    const black = play({ ...start(), playerColor: 'b' }, 'e2e4')
    expect(undo(black, 0)).toBe(black)
    expect(undoPly(play(black, 'e7e5'))).toBe(1)
  })

  it('restaura os relógios daquele momento', () => {
    const opening = playMove(playMove(start('5+0'), 'e2e4', 0), 'e7e5', 10_000)
    const later = playMove(playMove(opening, 'g1f3', 40_000), 'b8c6', 45_000)
    expect(undo(later, 90_000).clock).toEqual({ w: 300_000, b: 290_000, running: 'w', since: 90_000 })
    expect(undo(opening, 90_000).clock).toEqual({ w: 300_000, b: 300_000, running: null, since: 0 })
  })

  it('reabre a partida terminada, menos depois da desistência', () => {
    const mated = play(start(), 'f2f3 e7e5 g2g4 d8h4')
    expect(undo(mated, 0)).toMatchObject({ result: null, assists: ['undo'] })
    const resigned = resign(play(start(), 'e2e4 e7e5'), 0)
    expect(undo(resigned, 0)).toBe(resigned)
  })
})

describe('ajudas', () => {
  it('registra cada ajuda uma vez e ignora as usadas depois do fim', () => {
    const helped = withAssist(withAssist(start(), 'hint'), 'hint')
    expect(helped.assists).toEqual(['hint'])
    const over = play(start(), 'f2f3 e7e5 g2g4 d8h4')
    expect(withAssist(over, 'evaluation')).toBe(over)
  })
})
