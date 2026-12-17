import { describe, expect, it, vi } from 'vitest'
import { newGame, playMove } from '../game/game'
import { analyseGame } from './analyseGame'

const play = (moves: string) =>
  moves
    .split(' ')
    .reduce((game, uci) => playMove(game, uci, 0), newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))

const signal = new AbortController().signal
const engine = () => ({
  analyse: vi.fn(async () => ({ score: { kind: 'cp' as const, value: 100 }, best: 'a2a3', line: ['a2a3', 'a7a6'] })),
})

describe('analyseGame', () => {
  it('avalia cada posição e informa o progresso', async () => {
    const stockfish = engine()
    const onProgress = vi.fn()
    const positions = await analyseGame(play('e2e4 e7e5'), { engine: stockfish, signal, onProgress })
    expect(positions).toHaveLength(3)
    expect(positions[0]).toMatchObject({ label: '+1,0', line: ['a2a3', 'a7a6'] })
    expect(stockfish.analyse).toHaveBeenLastCalledWith({ moves: ['e2e4', 'e7e5'], movetimeMs: 1_000, depth: 14 }, signal)
    expect(onProgress.mock.calls.map(([fraction]) => fraction)).toEqual([1 / 3, 2 / 3, 1])
  })

  it('não pede ao motor a posição final de mate ou de empate por repetição', async () => {
    const stockfish = engine()
    const mate = await analyseGame(play('f2f3 e7e5 g2g4 d8h4'), { engine: stockfish, signal, onProgress: () => {} })
    expect(mate.at(-1)).toEqual({ chance: 0, label: '0–1', line: [] })
    expect(stockfish.analyse).toHaveBeenCalledTimes(4)
    const repetition = play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    const draw = await analyseGame(repetition, { engine: engine(), signal, onProgress: () => {} })
    expect(draw.at(-1)).toEqual({ chance: 50, label: '½', line: [] })
  })
})
