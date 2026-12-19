import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Policy } from '../engines/maia/encoding'
import { currentFen, newGame, playMove } from '../game/game'
import { BOTS, botById, STOCKFISH_MIN_ELO, stockfishFor, TIERS } from './catalog'
import { chooseMove, replyDelayMs, sample, type BotRequest } from './chooseMove'

/** 1.a3 não está em nenhum repertório, então a resposta vem sempre do motor. */
const request = (botId: string, overrides: Partial<BotRequest> = {}): BotRequest => {
  const moves = overrides.moves ?? ['a2a3']
  const game = moves.reduce(
    (state, uci) => playMove(state, uci, 0),
    newGame({ botId, playerColor: 'w', timeControl: 'none' }),
  )
  return { botId, fen: currentFen(game), moves, remainingMs: null, signal: new AbortController().signal, ...overrides }
}

const policyOf = (moves: Record<string, number>, win = 0.5): Policy => ({
  moves: Object.entries(moves).map(([uci, probability]) => ({ uci, probability })),
  win,
})

const engines = (replies: { stockfish?: string[]; maia?: Policy }) => ({
  stockfish: { bestMove: vi.fn(async () => replies.stockfish!.shift()!) },
  maia: { policy: vi.fn(async () => replies.maia!) },
})

afterEach(() => vi.restoreAllMocks())

describe('chooseMove', () => {
  it('joga o repertório sem chamar o motor', async () => {
    const fake = engines({})
    await expect(chooseMove(request('nina', { moves: [] }), fake)).resolves.toEqual({ move: 'e2e4', source: 'book' })
  })

  it('bots de Stockfish usam os próprios parâmetros', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await expect(chooseMove(request('nilo'), fake)).resolves.toEqual({ move: 'e7e5', source: 'stockfish' })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(
      { moves: ['a2a3'], movetimeMs: 600, elo: 2275 },
      expect.anything(),
    )
  })

  it('pensa menos quando resta pouco tempo', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await chooseMove(request('nilo', { remainingMs: 19_999 }), fake)
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(expect.objectContaining({ movetimeMs: 300 }), expect.anything())
  })

  it('pede outro lance uma vez quando o primeiro é ilegal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const recovered = engines({ stockfish: ['e7e4', 'd7d5'] })
    await expect(chooseMove(request('nilo'), recovered)).resolves.toMatchObject({ move: 'd7d5' })
    const broken = engines({ stockfish: ['e7e4', 'e7e4'] })
    await expect(chooseMove(request('nilo'), broken)).rejects.toThrow('dois lances ilegais')
  })

  it('bots de Maia-3 sorteiam conforme as probabilidades', async () => {
    const fake = engines({ maia: policyOf({ e7e5: 0.7, d7d5: 0.3 }) })
    // Nina usa temperatura 0,9, que leva 0,7 e 0,3 a cerca de 0,72 e 0,28.
    await expect(chooseMove(request('nina'), fake, () => 0.71)).resolves.toEqual({ move: 'e7e5', source: 'maia' })
    await expect(chooseMove(request('nina'), fake, () => 0.73)).resolves.toEqual({ move: 'd7d5', source: 'maia' })
    expect(fake.maia.policy).toHaveBeenCalledWith({ fen: request('nina').fen, rating: 715 }, expect.anything())
  })

  it('troca o Maia-3 pelo Stockfish quando pedido', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await expect(chooseMove(request('nina', { stockfishFallback: true }), fake)).resolves.toMatchObject({
      source: 'stockfish',
    })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(
      expect.objectContaining({ elo: STOCKFISH_MIN_ELO }),
      expect.anything(),
    )
  })

  it('evita a repetição tripla só quando está ganhando', async () => {
    const moves = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'.split(' ')
    const options = { f6g8: 0.9, e7e5: 0.1 }
    const winning = engines({ maia: policyOf(options, 0.61) })
    await expect(chooseMove(request('nina', { moves }), winning, () => 0)).resolves.toMatchObject({ move: 'e7e5' })
    const level = engines({ maia: policyOf(options, 0.6) })
    await expect(chooseMove(request('nina', { moves }), level, () => 0)).resolves.toMatchObject({ move: 'f6g8' })
  })
})

describe('sample', () => {
  const options = policyOf({ a: 0.6, b: 0.4 }).moves

  it('temperatura baixa favorece o lance mais provável', () => {
    expect(sample(options, 1, () => 0.65)).toBe('b')
    expect(sample(options, 0.5, () => 0.65)).toBe('a')
  })

  it('devolve o último lance quando o arredondamento passa do total', () => {
    expect(sample(options, 1, () => 1)).toBe('b')
  })
})

describe('replyDelayMs', () => {
  it('fica entre 0,6 s e 2,5 s, ou 0,3 s com pouco tempo', () => {
    expect(replyDelayMs(null, 0)).toBe(600)
    expect(replyDelayMs(300_000, 1)).toBe(2_500)
    expect(replyDelayMs(19_999, 1)).toBe(300)
  })
})

describe('catálogo', () => {
  it('tem 20 bots, com 3 ou 4 por faixa', () => {
    expect(BOTS).toHaveLength(20)
    for (const tier of Object.keys(TIERS)) {
      expect([3, 4]).toContain(BOTS.filter((bot) => bot.tier === tier).length)
    }
  })

  it('tem ids únicos, ratings crescentes e dentro da faixa', () => {
    expect(new Set(BOTS.map((bot) => bot.id)).size).toBe(BOTS.length)
    const ratings = BOTS.flatMap((bot) => bot.rating ?? [])
    expect(ratings).toEqual([...ratings].sort((a, b) => a - b))
    for (const { tier, rating } of BOTS) {
      const [min, max] = TIERS[tier].range.replace('+', '–9999').split('–').map(Number)
      expect(rating ?? min).toBeGreaterThanOrEqual(min)
      expect(rating ?? min).toBeLessThanOrEqual(max)
    }
  })

  it('quanto mais forte o bot de Maia-3, maior o rating interno e menor a temperatura', () => {
    const engines = BOTS.flatMap(({ engine }) => (engine.kind === 'maia' ? [engine] : []))
    const ratings = engines.map(({ rating }) => rating)
    const temperatures = engines.map(({ temperature }) => temperature)
    expect(ratings).toEqual([...ratings].sort((a, b) => a - b))
    expect(temperatures).toEqual([...temperatures].sort((a, b) => b - a))
  })

  it('pede a cada motor só forças que ele aceita', () => {
    for (const { engine } of BOTS) {
      if (engine.kind === 'maia') {
        expect(engine.rating).toBeGreaterThanOrEqual(600)
        expect(engine.rating).toBeLessThanOrEqual(2600)
      } else {
        expect(engine.elo ?? 3190).toBeGreaterThanOrEqual(STOCKFISH_MIN_ELO)
        expect(engine.elo ?? 3190).toBeLessThanOrEqual(3190)
      }
    }
  })

  it('o substituto do Maia-3 fica abaixo dos bots de Master', () => {
    expect(stockfishFor(botById('nina')).elo).toBe(STOCKFISH_MIN_ELO)
    expect(stockfishFor(botById('joao')).elo).toBe(1925)
    expect(stockfishFor(botById('karina')).elo).toBe(1975)
  })
})
