/**
 * Faz dois bots jogarem entre si e estima a diferença de força.
 *
 * Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas] [--json] [--save partidas.jsonl]
 * Para testar outra temperatura sem mudar o catálogo: node tools/duel.mjs elisa joao@0.5 100
 *
 * --json imprime o placar em JSON, para o torneio somar. --save acrescenta cada partida ao arquivo.
 */
import { appendFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { loadSite, maiaPolicy, stockfishProcess } from './engines.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { json: { type: 'boolean' }, save: { type: 'string' } },
})
const [weaker, stronger, total = '100'] = positionals
if (!stronger) throw new Error('Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]')

const site = await loadSite()
const { load } = site
const { botById } = await load('/src/bots/catalog.ts')
const { chooseMove } = await load('/src/bots/chooseMove.ts')
const { currentFen, newGame, playMove, turn } = await load('/src/game/game.ts')
const { StockfishClient } = await load('/src/engines/stockfish.ts')
const { estimate } = await load('/src/calibration/elo.ts')

/** "joao@0.5" muda a temperatura de João só neste duelo. */
function contestant(text) {
  const [id, temperature] = text.split('@')
  const bot = botById(id)
  if (temperature) bot.engine.temperature = Number(temperature)
  return bot
}

const stockfish = new StockfishClient(stockfishProcess)
const engines = { stockfish, maia: { policy: await maiaPolicy(load) } }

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
  if (values.save) {
    const record = { white: white.id, black: black.id, moves: game.moves.map((move) => move.uci), result: game.result }
    await appendFile(values.save, `${JSON.stringify(record)}\n`)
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

const losses = games - wins - draws
if (values.json) console.log(JSON.stringify({ weaker, stronger, wins, draws, losses }))
else {
  const { score, elo, margin } = estimate({ wins, draws, losses })
  const nominal = high.rating && low.rating ? high.rating - low.rating : '?'
  console.log(
    `${stronger} x ${weaker}: +${wins} =${draws} -${losses} (${Math.round(score * 100)}%) | ` +
      `Elo ${Math.round(elo)} ± ${Math.round(margin)} | nominal ${nominal}`,
  )
}

stockfish.dispose()
await site.close()
