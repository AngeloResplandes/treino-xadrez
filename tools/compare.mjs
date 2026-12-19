/**
 * Compara os erros de cada bot com os de pessoas do mesmo rating, nas mesmas posições.
 *
 * Uso: node tools/compare.mjs [--bots nina,ana] [--positions 600] [--jobs 8] [--tune] [--save arquivo] [--load arquivo]
 *
 * Usa as partidas baixadas por tools/collect-games.mjs. Para cada rating, sorteia posições em que a pessoa medida
 * tinha a vez e avalia com o Stockfish todos os lances legais. O bot de Maia-3 é medido pela probabilidade de cada
 * lance, sem sorteio. O de Stockfish joga uma vez em cada posição. As avaliações ficam em .calibracao/avaliacoes e
 * são reaproveitadas.
 *
 * A meta é a tendência dos erros das pessoas ao longo dos ratings: a medida de um rating sozinho oscila tanto
 * quanto a meta de 20%. Por isso, rode sempre com todos os bots.
 *
 * Com --tune, testa outros ratings internos e temperaturas nos bots de Maia-3 e sugere um ajuste para cada um: dentro
 * da meta de erros, com a diferença de força entre vizinhos o mais perto possível da diferença entre os ratings. Os bots
 * de Stockfish entram só com as pessoas, para a tendência.
 *
 * --save guarda as medidas em um arquivo, e --load as lê de volta sem medir de novo.
 */
import { spawn } from 'node:child_process'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { loadSite, maiaPolicy, stockfishProcess } from './engines.mjs'

/** Profundidade das avaliações. A análise do site usa 14, mas aqui são dezenas de milhares de posições. */
const DEPTH = 10
/** As aberturas ficam de fora: pessoas e bots seguem linhas decoradas. Os finais muito longos também. */
const FIRST_PLY = 10
const LAST_PLY = 120
const TEMPERATURES = Array.from({ length: 19 }, (_, index) => Math.round((0.2 + index * 0.1) * 10) / 10)

const { values } = parseArgs({
  options: {
    bots: { type: 'string' },
    positions: { type: 'string' },
    jobs: { type: 'string' },
    tune: { type: 'boolean' },
    save: { type: 'string' },
    load: { type: 'string' },
    child: { type: 'string' },
  },
})
const positionCount = Number(values.positions ?? 600)

const site = await loadSite()
const { load } = site
const { BOTS, botById } = await load('/src/bots/catalog.ts')

if (values.child) await measure(botById(values.child))
else await report()
await site.close()

async function report() {
  const { chooseInOrder, errorTrend, gap, maiaStrength, withinTarget } = await load('/src/calibration/errors.ts')
  const bots = values.bots ? values.bots.split(',').map(botById) : BOTS.filter((bot) => bot.rating !== null)
  const jobs = Number(values.jobs ?? Math.max(1, availableParallelism() - 2))
  const queue = [...bots]
  const results = new Map(values.load ? JSON.parse(await readFile(values.load, 'utf8')).map(({ id, ...result }) => [id, result]) : [])
  if (!values.load) await Promise.all(
    Array.from({ length: Math.min(jobs, bots.length) }, async () => {
      for (let bot = queue.shift(); bot; bot = queue.shift()) {
        results.set(bot.id, await runChild(bot.id))
        console.error(`${results.size}/${bots.length} ${bot.name}`)
      }
    }),
  )
  if (values.save) await writeFile(values.save, JSON.stringify(bots.map((bot) => ({ id: bot.id, ...results.get(bot.id) }))))

  const trend = errorTrend(bots.map((bot) => ({ rating: bot.rating, errors: results.get(bot.id).people })))
  const number = (value, digits = 1) => value.toFixed(digits).replace('.', ',')
  const percent = (value) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}%`
  const row = (errors, people) => {
    const difference = gap(errors, people)
    return (
      `${number(errors.loss)} / ${number(people.loss)} (${percent(difference.loss)}) | ` +
      `${number(errors.blunders * 100)} / ${number(people.blunders * 100)} (${percent(difference.blunders)})`
    )
  }
  console.log('Pessoas: medida em cada rating e tendência usada como meta.\n')
  console.log('| Rating | Perda média: medida / tendência | Erros graves a cada 100 lances: medida / tendência |')
  console.log('|---|---|---|')
  for (const bot of bots) {
    const { people } = results.get(bot.id)
    const target = trend(bot.rating)
    console.log(
      `| ${bot.rating} | ${number(people.loss)} / ${number(target.loss)} | ` +
        `${number(people.blunders * 100)} / ${number(target.blunders * 100)} |`,
    )
  }

  const measured = bots.filter((bot) => results.get(bot.id).errors)
  console.log('\n| Bot | Rating | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Situação |')
  console.log('|---|---|---|---|---|')
  for (const bot of measured) {
    const { errors } = results.get(bot.id)
    const target = trend(bot.rating)
    console.log(`| ${bot.name} | ${bot.rating} | ${row(errors, target)} | ${withinTarget(errors, target) ? 'ok' : 'fora da meta'} |`)
  }
  if (!values.tune) return

  const maia = bots.filter(({ engine }) => engine.kind === 'maia')
  const chosen = chooseInOrder(
    maia.map((bot, index) => ({
      candidates: results.get(bot.id).candidates,
      target: trend(bot.rating),
      nominalStep: index === 0 ? 0 : bot.rating - maia[index - 1].rating,
    })),
  )
  console.log('\nForça prevista: diferença para o bot anterior, pelo modelo ajustado aos torneios.\n')
  console.log('| Bot | Atual | Sugerido | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Força prevista / indicada |')
  console.log('|---|---|---|---|---|---|')
  maia.forEach((bot, index) => {
    const { rating, temperature, errors } = chosen[index]
    const step = index === 0 ? '–' : `${Math.round(maiaStrength(chosen[index]) - maiaStrength(chosen[index - 1]))} / ${bot.rating - maia[index - 1].rating}`
    console.log(
      `| ${bot.name} | ${bot.engine.rating} @ ${number(bot.engine.temperature)} | ${rating} @ ${number(temperature)} | ` +
        `${row(errors, trend(bot.rating))} | ${step} |`,
    )
  })
}

function runChild(id) {
  const args = ['tools/compare.mjs', '--child', id, '--positions', String(positionCount)]
  if (values.tune) args.push('--tune')
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (data) => (output += data))
    child.on('exit', (code) =>
      code === 0 ? resolve(JSON.parse(output.trim().split('\n').at(-1))) : reject(new Error(`${id} saiu com ${code}`)),
    )
  })
}

/** Números sorteados sempre na mesma ordem, para as posições serem as mesmas a cada execução. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

async function measure(bot) {
  const { StockfishClient } = await load('/src/engines/stockfish.ts')
  const { finalEvaluation, winChance } = await load('/src/analysis/winChance.ts')
  const { moveLoss } = await load('/src/analysis/review.ts')
  const { tempered } = await load('/src/bots/chooseMove.ts')
  const { expectedErrors } = await load('/src/calibration/errors.ts')
  const { Chess } = createRequire(import.meta.url)('chess.js')
  const engine = new StockfishClient(stockfishProcess, 60_000)
  const signal = new AbortController().signal

  const games = (await readFile(`.calibracao/humanos/${bot.rating}.jsonl`, 'utf8')).split('\n').filter(Boolean).map(JSON.parse)
  const random = seeded(bot.rating)
  const perGame = Math.ceil(positionCount / games.length)
  const picks = games.flatMap(({ moves, color }) => {
    const plies = []
    for (let ply = FIRST_PLY; ply < Math.min(moves.length, LAST_PLY); ply++) if ((ply % 2 === 0) === (color === 'w')) plies.push(ply)
    const chosen = []
    while (chosen.length < perGame && plies.length > 0) chosen.push(...plies.splice(Math.floor(random() * plies.length), 1))
    return chosen.map((ply) => ({ moves: moves.slice(0, ply), played: moves[ply], color }))
  }).slice(0, positionCount)

  const cacheFile = `.calibracao/avaliacoes/${bot.rating}.jsonl`
  await mkdir('.calibracao/avaliacoes', { recursive: true })
  const positions = (await readFile(cacheFile, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(JSON.parse)
  const evaluate = async (moves, fen) => {
    const over = finalEvaluation(fen)
    if (over) return { chance: over.chance, best: null }
    const { score, best } = await engine.analyse({ moves, movetimeMs: 10_000, depth: DEPTH }, signal)
    return { chance: winChance(score), best }
  }
  for (const { moves, played, color } of picks.slice(positions.length)) {
    const chess = new Chess()
    // Com texto, o chess.js tenta ler o lance como SAN primeiro e pode recusar um lance em UCI.
    for (const uci of moves) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const fen = chess.fen()
    const { chance: before, best } = await evaluate(moves, fen)
    const after = {}
    for (const { lan, after: next } of chess.moves({ verbose: true })) after[lan] = (await evaluate([...moves, lan], next)).chance
    const position = { moves, fen, color, played, best, before, after }
    positions.push(position)
    await appendFile(cacheFile, `${JSON.stringify(position)}\n`)
  }

  const lossOf = ({ best, before, after, color }, uci) => (uci === best ? 0 : moveLoss(before, after[uci], color))
  const people = expectedErrors(positions.map((position) => [{ probability: 1, loss: lossOf(position, position.played) }]))

  const result = { people }
  if (bot.engine.kind === 'stockfish' && !values.tune) {
    const choices = []
    for (const position of positions) {
      const move = await engine.bestMove({ moves: position.moves, movetimeMs: bot.engine.movetimeMs, elo: bot.engine.elo }, signal)
      choices.push([{ probability: 1, loss: lossOf(position, move) }])
    }
    result.errors = expectedErrors(choices)
  } else if (bot.engine.kind === 'maia') {
    const policy = await maiaPolicy(load)
    const tryRating = async (rating, temperatures) => {
      const perTemperature = temperatures.map(() => [])
      for (const position of positions) {
        const { moves } = await policy({ fen: position.fen, rating })
        const losses = moves.map(({ uci }) => lossOf(position, uci))
        temperatures.forEach((temperature, index) => {
          const weights = tempered(moves.map(({ probability }) => probability), temperature)
          perTemperature[index].push(weights.map((probability, move) => ({ probability, loss: losses[move] })))
        })
      }
      return temperatures.map((temperature, index) => ({ rating, temperature, errors: expectedErrors(perTemperature[index]) }))
    }
    const { rating, temperature } = bot.engine
    result.errors = (await tryRating(rating, [temperature]))[0].errors
    if (values.tune) {
      result.candidates = []
      for (let offset = -500; offset <= 500; offset += 100)
        if (rating + offset >= 600) result.candidates.push(...(await tryRating(rating + offset, TEMPERATURES)))
    }
  }
  engine.dispose()
  console.log(JSON.stringify(result))
}
