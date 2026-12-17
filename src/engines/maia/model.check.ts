import { readFile } from 'node:fs/promises'
import { beforeAll, describe, expect, it } from 'vitest'
import { decodePolicy, encodeBoard } from './encoding'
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

const policy = async ({ fen, rating }: { fen: string; rating: number }) => {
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
})
