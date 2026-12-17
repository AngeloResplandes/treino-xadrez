import { readFile } from 'node:fs/promises'
import { beforeAll, describe, expect, it } from 'vitest'
import { BOTS } from '../../bots/catalog'
import { chooseMove } from '../../bots/chooseMove'
import { currentFen, newGame, playMove, turn } from '../../game/game'
import { decodePolicy, encodeBoard } from './encoding'
import type { PolicyRequest } from './client'
import { createPredict, type Predict } from './session'

type ReferenceCase = { fen: string; rating: number; win: number; moves: Record<string, number> }

let predict: Predict
let reference: ReferenceCase[]

beforeAll(async () => {
  const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
  const model = await readFile('public/engines/maia3-5m.fp16.onnx')
  reference = JSON.parse(await readFile('src/engines/maia/reference.json', 'utf8'))
  predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
}, 30_000)

const policy = async ({ fen, rating }: PolicyRequest) => {
  const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
  return decodePolicy(fen, moveLogits, valueLogits)
}

describe('Maia-3 no navegador', () => {
  it('dá as mesmas probabilidades que o modelo oficial', async () => {
    expect(reference).toHaveLength(50)
    for (const { fen, rating, win, moves } of reference) {
      const actual = await policy({ fen, rating })
      expect(Math.abs(actual.win - win), `vitória em ${fen}`).toBeLessThanOrEqual(0.005)
      expect(actual.moves.map((move) => move.uci).sort(), fen).toEqual(Object.keys(moves).sort())
      for (const { uci, probability } of actual.moves) {
        expect(Math.abs(probability - moves[uci]), `${uci} em ${fen}`).toBeLessThanOrEqual(0.005)
      }
    }
  }, 30_000)

  it('todos os bots de Maia-3 terminam partidas sem lance ilegal', async () => {
    const engines = { maia: { policy }, stockfish: { bestMove: () => Promise.reject(new Error('não deveria ser usado')) } }
    const bots = BOTS.filter((bot) => bot.engine.kind === 'maia')
    for (let index = 0; index < bots.length; index += 2) {
      const [white, black] = [bots[index].id, bots[index + 1].id]
      let game = newGame({ botId: white, playerColor: 'b', timeControl: 'none' })
      while (!game.result) {
        const plies = game.moves.length
        const { move } = await chooseMove(
          {
            botId: turn(game) === 'w' ? white : black,
            fen: currentFen(game),
            moves: game.moves.map((played) => played.uci),
            remainingMs: null,
            signal: new AbortController().signal,
          },
          engines,
        )
        game = playMove(game, move, 0)
        expect(game.moves, `${move} em ${currentFen(game)}`).toHaveLength(plies + 1)
      }
    }
  }, 300_000)
})
