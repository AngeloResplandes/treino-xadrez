/**
 * Faz dois bots jogarem entre si e estima a diferença de força.
 *
 * Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]
 * Para testar outra temperatura sem mudar o catálogo: node tools/duel.mjs elisa joao@0.5 100
 */
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const [weaker, stronger, total = '100'] = process.argv.slice(2)
if (!stronger) throw new Error('Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]')

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const load = (path) => vite.ssrLoadModule(path)
const { botById } = await load('/src/bots/catalog.ts')
const { chooseMove } = await load('/src/bots/chooseMove.ts')
const { currentFen, newGame, playMove, turn } = await load('/src/game/game.ts')
const { createPredict } = await load('/src/engines/maia/session.ts')
const { decodePolicy, encodeBoard } = await load('/src/engines/maia/encoding.ts')
const { StockfishClient } = await load('/src/engines/stockfish.ts')

/** "joao@0.5" muda a temperatura de João só neste duelo. */
function contestant(text) {
  const [id, temperature] = text.split('@')
  const bot = botById(id)
  if (temperature) bot.engine.temperature = Number(temperature)
  return bot
}

/** Adapta o processo do Stockfish em Node ao formato de worker que o cliente espera. */
function stockfishProcess() {
  const path = createRequire(import.meta.url)('stockfish').findEngine('lite-single')
  const child = spawn(process.execPath, [path])
  const worker = {
    onmessage: null,
    onerror: null,
    postMessage: (command) => child.stdin.write(`${command}\n`),
    terminate: () => child.kill(),
  }
  child.stdout.on('data', (data) => worker.onmessage?.({ data: String(data) }))
  return worker
}

const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
const model = await readFile('public/engines/maia3-5m.fp16.onnx')
const predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
const stockfish = new StockfishClient(stockfishProcess)
const engines = {
  stockfish,
  maia: {
    policy: async ({ fen, rating }) => {
      const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
      return decodePolicy(fen, moveLogits, valueLogits)
    },
  },
}

async function play(white, black) {
  let game = newGame({ botId: white.id, playerColor: 'b', timeControl: 'none' })
  while (!game.result) {
    const request = {
      botId: turn(game) === 'w' ? white.id : black.id,
      fen: currentFen(game),
      moves: game.moves.map((move) => move.uci),
      remainingMs: null,
      signal: new AbortController().signal,
    }
    game = playMove(game, (await chooseMove(request, engines)).move, 0)
  }
  return game.result.winner
}

const low = contestant(weaker)
const high = contestant(stronger)
const games = Number(total)
let wins = 0
let draws = 0
for (let index = 0; index < games; index++) {
  const highIsWhite = index % 2 === 0
  const winner = await play(highIsWhite ? high : low, highIsWhite ? low : high)
  if (!winner) draws++
  else if ((winner === 'w') === highIsWhite) wins++
}

// 0% e 100% dariam diferença infinita, então o resultado é limitado a meia partida das pontas.
const score = (wins + draws / 2) / games
const bounded = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
const elo = -400 * Math.log10(1 / bounded - 1)
const margin = (1.96 * 400 * Math.sqrt((bounded * (1 - bounded)) / games)) / (Math.LN10 * bounded * (1 - bounded))
const nominal = high.rating && low.rating ? high.rating - low.rating : '?'
console.log(
  `${stronger} x ${weaker}: +${wins} =${draws} -${games - wins - draws} (${Math.round(score * 100)}%) | ` +
    `Elo ${Math.round(elo)} ± ${Math.round(margin)} | nominal ${nominal}`,
)

stockfish.dispose()
await vite.close()
