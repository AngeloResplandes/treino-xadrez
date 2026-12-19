/**
 * Torneio entre cada par de bots vizinhos no catálogo, dividido entre vários processos.
 *
 * Uso: node tools/tournament.mjs [partidas por par] [--jobs 8] [--pairs nina-beto,joao-karina] [--save pasta]
 *
 * Imprime uma tabela em Markdown. Com --save, guarda as partidas de cada par em pasta/<fraco>-<forte>.jsonl.
 */
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { loadSite } from './engines.mjs'

/** Partidas por processo. Um número par mantém as cores alternadas. */
const CHUNK = 20

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { jobs: { type: 'string' }, pairs: { type: 'string' }, save: { type: 'string' } },
})
const games = Number(positionals[0] ?? 200)
const jobs = Number(values.jobs ?? Math.max(1, availableParallelism() - 2))

const site = await loadSite()
const { BOTS, botById } = await site.load('/src/bots/catalog.ts')
const { estimate } = await site.load('/src/calibration/elo.ts')
await site.close()

const pairs = values.pairs
  ? values.pairs.split(',').map((pair) => pair.split('-'))
  : BOTS.slice(1).map((bot, index) => [BOTS[index].id, bot.id])

/** Os duelos com Stockfish demoram mais e começam primeiro, para nenhum processo ficar sozinho no fim. */
const usesStockfish = ([weaker, stronger]) =>
  [weaker, stronger].some((id) => botById(id.split('@')[0]).engine.kind === 'stockfish')
const tasks = pairs
  .flatMap((pair) => Array.from({ length: Math.ceil(games / CHUNK) }, (_, index) => ({ pair, index })))
  .sort((a, b) => Number(usesStockfish(b.pair)) - Number(usesStockfish(a.pair)))

if (values.save) await mkdir(values.save, { recursive: true })

function run({ pair: [weaker, stronger], index }) {
  const count = Math.min(CHUNK, games - index * CHUNK)
  const args = ['tools/duel.mjs', weaker, stronger, String(count), '--json']
  if (values.save) args.push('--save', join(values.save, `${weaker}-${stronger}.jsonl`))
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (data) => (output += data))
    child.on('exit', (code) => (code === 0 ? resolve(JSON.parse(output.trim().split('\n').at(-1))) : reject(new Error(`${weaker} x ${stronger} saiu com ${code}`))))
  })
}

const totals = new Map(pairs.map((pair) => [pair.join('-'), { wins: 0, draws: 0, losses: 0 }]))
let done = 0
const queue = [...tasks]
await Promise.all(
  Array.from({ length: Math.min(jobs, tasks.length) }, async () => {
    for (let task = queue.shift(); task; task = queue.shift()) {
      const result = await run(task)
      const total = totals.get(task.pair.join('-'))
      for (const key of ['wins', 'draws', 'losses']) total[key] += result[key]
      console.error(`${++done}/${tasks.length} ${task.pair.join(' x ')}`)
    }
  }),
)

const name = (id) => botById(id.split('@')[0]).name + (id.includes('@') ? ` (${id.split('@')[1]})` : '')
console.log('| Duelo | Placar do mais forte | Diferença medida | Indicada | Situação |')
console.log('|---|---|---|---|---|')
for (const [weaker, stronger] of pairs) {
  const tally = totals.get(`${weaker}-${stronger}`)
  const { score, elo, margin } = estimate(tally)
  const [low, high] = [botById(weaker.split('@')[0]), botById(stronger.split('@')[0])]
  const nominal = low.rating !== null && high.rating !== null ? high.rating - low.rating : null
  const ok = score > 0.5 && (nominal === null || Math.abs(elo - nominal) <= 100)
  console.log(
    `| ${name(weaker)} × ${name(stronger)} | +${tally.wins} =${tally.draws} -${tally.losses} (${Math.round(score * 100)}%) | ` +
      `${Math.round(elo)} ± ${Math.round(margin)} | ${nominal ?? '—'} | ${ok ? 'ok' : 'fora da meta'} |`,
  )
}
