/**
 * Coleta partidas públicas de blitz do chess.com perto do rating de cada bot numerado.
 *
 * Uso: node tools/collect-games.mjs [partidas por rating] [--max-mb 200]
 *
 * Parte do ranking de blitz e desce pelos adversários, um jogador por vez. As requisições são feitas em sequência,
 * como a API pede. Tudo fica em .calibracao/, fora do repositório, e uma nova execução reaproveita o que já baixou.
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'
import { loadSite } from './engines.mjs'

const API = 'https://api.chess.com/pub'
const DIR = '.calibracao/humanos'
const CACHE = '.calibracao/cache'
/** Distância máxima entre o rating do jogador e o do bot. */
const WINDOW = 50
/** Nenhum jogador responde por mais de 5% das partidas de um rating. */
const PER_PLAYER = 10
/** Partidas mais curtas costumam ser abandono ou queda de conexão. */
const MIN_PLIES = 20

const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'max-mb': { type: 'string' } } })
const wanted = Number(positionals[0] ?? 200)
const budget = Number(values['max-mb'] ?? 200) * 1e6

const { Chess } = createRequire(import.meta.url)('chess.js')
const START = new Chess().fen()
const site = await loadSite()
const { BOTS } = await site.load('/src/bots/catalog.ts')
await site.close()
const targets = BOTS.filter((bot) => bot.rating !== null).map((bot) => bot.rating)

await mkdir(DIR, { recursive: true })
await mkdir(CACHE, { recursive: true })

let downloaded = 0
async function get(url) {
  const file = `${CACHE}/${url.slice(API.length + 1).replaceAll('/', '_')}.json`
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {}
  const response = await fetch(url, { headers: { 'User-Agent': 'treino-xadrez-calibracao/0.1' } })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  const text = await response.text()
  downloaded += text.length
  await writeFile(file, text)
  return JSON.parse(text)
}

/** Lances em UCI, ou null se o PGN não for de uma partida comum desde a posição inicial. */
function uciMoves(pgn) {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  return chess.history({ verbose: true }).map(({ from, to, promotion }) => from + to + (promotion ?? ''))
}

const counts = new Map(targets.map((rating) => [rating, 0]))
const perPlayer = new Map(targets.map((rating) => [rating, new Map()]))
const seen = new Set()
for (const rating of targets) {
  const lines = (await readFile(`${DIR}/${rating}.jsonl`, 'utf8').catch(() => '')).split('\n').filter(Boolean)
  for (const line of lines) {
    const game = JSON.parse(line)
    counts.set(rating, counts.get(rating) + 1)
    const players = perPlayer.get(rating)
    players.set(game.player, (players.get(game.player) ?? 0) + 1)
    seen.add(`${rating} ${game.url} ${game.color}`)
  }
}

/** Jogadores conhecidos e o último rating de blitz visto de cada um. */
const frontier = new Map()
const visited = new Set()
const leaders = await get(`${API}/leaderboards`)
for (const { username, score } of leaders.live_blitz) frontier.set(username.toLowerCase(), score)

const missing = () => targets.filter((rating) => counts.get(rating) < wanted)
while (missing().length > 0 && downloaded < budget) {
  const target = missing().sort((a, b) => counts.get(a) - counts.get(b))[0]
  let next = null
  for (const [username, rating] of frontier) {
    if (visited.has(username)) continue
    if (!next || Math.abs(rating - target) < Math.abs(next[1] - target)) next = [username, rating]
  }
  if (!next) break
  const [username] = next
  visited.add(username)
  const archives = (await get(`${API}/player/${username}/games/archives`))?.archives ?? []
  const month = archives.length > 0 ? await get(archives.at(-1)) : null
  for (const game of month?.games ?? []) {
    // Partidas de uma posição montada não começam pela inicial e ficam de fora.
    if (game.rules !== 'chess' || game.time_class !== 'blitz' || !game.rated || game.initial_setup !== START) continue
    for (const color of ['white', 'black']) {
      const side = game[color]
      const name = side.username.toLowerCase()
      if (!visited.has(name)) frontier.set(name, side.rating)
    }
    let moves
    for (const color of ['white', 'black']) {
      const side = game[color]
      const name = side.username.toLowerCase()
      for (const rating of targets) {
        if (Math.abs(side.rating - rating) > WINDOW || counts.get(rating) >= wanted) continue
        const key = `${rating} ${game.url} ${color}`
        const players = perPlayer.get(rating)
        if (seen.has(key) || (players.get(name) ?? 0) >= PER_PLAYER) continue
        moves ??= uciMoves(game.pgn)
        if (!moves || moves.length < MIN_PLIES) continue
        seen.add(key)
        players.set(name, (players.get(name) ?? 0) + 1)
        counts.set(rating, counts.get(rating) + 1)
        const record = { url: game.url, player: name, rating: side.rating, color: color[0], moves }
        await appendFile(`${DIR}/${rating}.jsonl`, `${JSON.stringify(record)}\n`)
      }
    }
  }
  console.error(`${visited.size} jogadores, ${(downloaded / 1e6).toFixed(1)} MB | ${targets.map((r) => `${r}:${counts.get(r)}`).join(' ')}`)
}

console.log(`Baixados ${(downloaded / 1e6).toFixed(1)} MB de ${visited.size} jogadores.`)
for (const rating of targets) console.log(`${rating}: ${counts.get(rating)} partidas`)
