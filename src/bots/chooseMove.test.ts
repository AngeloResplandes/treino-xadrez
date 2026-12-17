import { afterEach, describe, expect, it, vi } from 'vitest'
import { START_FEN } from '../game/game'
import { BOTS, TIERS } from './catalog'
import { chooseMove, replyDelayMs, type BotRequest } from './chooseMove'

const request = (overrides: Partial<BotRequest> = {}): BotRequest => ({
  botId: 'nilo',
  fen: START_FEN,
  moves: [],
  remainingMs: null,
  signal: new AbortController().signal,
  ...overrides,
})

const engines = (...moves: string[]) => {
  const bestMove = vi.fn(async () => moves.shift()!)
  return { stockfish: { bestMove } }
}

afterEach(() => vi.restoreAllMocks())

describe('chooseMove', () => {
  it('usa os parâmetros do bot', async () => {
    const fake = engines('e2e4')
    await expect(chooseMove(request(), fake)).resolves.toEqual({ move: 'e2e4', source: 'stockfish' })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith({ moves: [], movetimeMs: 600, elo: 2245 }, expect.anything())
  })

  it('pensa menos quando resta pouco tempo', async () => {
    const fake = engines('e2e4')
    await chooseMove(request({ remainingMs: 19_999 }), fake)
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(expect.objectContaining({ movetimeMs: 300 }), expect.anything())
  })

  it('pede outro lance uma vez quando o primeiro é ilegal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(chooseMove(request(), engines('e2e5', 'd2d4'))).resolves.toMatchObject({ move: 'd2d4' })
    await expect(chooseMove(request(), engines('e2e5', 'e2e5'))).rejects.toThrow('dois lances ilegais')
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

  it('só pede ao Stockfish forças que ele aceita', () => {
    for (const { engine } of BOTS) {
      expect(engine.elo ?? 3190).toBeGreaterThanOrEqual(1320)
      expect(engine.elo ?? 3190).toBeLessThanOrEqual(3190)
    }
  })
})
