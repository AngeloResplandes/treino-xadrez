import type { OpeningId } from './openings'

export type BotTier = 'beginner' | 'intermediate' | 'average' | 'expert' | 'master' | 'grandmaster'

export const TIERS: Record<BotTier, { label: string; range: string; color: string }> = {
  beginner: { label: 'Beginner', range: '0–999', color: '#5DB33D' },
  intermediate: { label: 'Intermediate', range: '1000–1599', color: '#3B8BD9' },
  average: { label: 'Average Player', range: '1600–1999', color: '#E3B130' },
  expert: { label: 'Expert', range: '2000–2199', color: '#E8802B' },
  master: { label: 'Master', range: '2200–2499', color: '#DB3A34' },
  grandmaster: { label: 'Grandmaster', range: '2500+', color: '#9A52C7' },
}

export type StockfishEngine = { kind: 'stockfish'; elo: number | null; movetimeMs: number }

/**
 * O rating interno do Maia-3 usa a escala de blitz do Lichess, e não a do chess.com.
 * Rating interno e temperatura vêm da calibração: cada bot erra como as pessoas do seu rating, nas mesmas posições.
 * Veja docs/calibracao.md.
 */
export type MaiaEngine = { kind: 'maia'; rating: number; temperature: number }

export type BotEngine = StockfishEngine | MaiaEngine

export type BotLook = {
  skin: string
  hair: string
  style: 'short' | 'long' | 'bun' | 'curly' | 'bob' | 'bald' | 'robot'
  extra?: 'glasses' | 'beard' | 'cap' | 'earrings'
}

export type Bot = {
  id: string
  name: string
  tier: BotTier
  /** Rating aproximado de blitz do chess.com. Null aparece como "Força máxima". */
  rating: number | null
  tagline: string
  engine: BotEngine
  openings: OpeningId[]
  look: BotLook
}

const maia = (rating: number, temperature: number): MaiaEngine => ({ kind: 'maia', rating, temperature })
const stockfish = (elo: number): StockfishEngine => ({ kind: 'stockfish', elo, movetimeMs: 600 })

const look = (skin: string, hair: string, style: BotLook['style'], extra?: BotLook['extra']): BotLook => ({
  skin,
  hair,
  style,
  extra,
})

const LIGHT = '#F6D3B8'
const TAN = '#E0AC84'
const BROWN = '#B07A50'
const DARK = '#7A4E32'

export const BOTS: Bot[] = [
  {
    id: 'nina', name: 'Nina', tier: 'beginner', rating: 250,
    tagline: 'Aprendeu as regras ontem e já quer dar mate.',
    engine: maia(715, 0.9), openings: ['pastor', 'doisCavalos'], look: look(TAN, '#5B3A21', 'bun'),
  },
  {
    id: 'beto', name: 'Beto', tier: 'beginner', rating: 500,
    tagline: 'Sai capturando tudo o que vê pela frente.',
    engine: maia(890, 0.9), openings: ['pastor', 'italiana', 'doisCavalos'], look: look(BROWN, '#20160F', 'short', 'cap'),
  },
  {
    id: 'lia', name: 'Lia', tier: 'beginner', rating: 750,
    tagline: 'Protege o rei, mas esquece a dama.',
    engine: maia(1058, 0.8), openings: ['italiana', 'doisCavalos', 'damaRecusada'], look: look(LIGHT, '#C65B2B', 'bob'),
  },
  {
    id: 'tomas', name: 'Tomás', tier: 'beginner', rating: 950,
    tagline: 'Joga rápido e pensa depois.',
    engine: maia(1193, 0.8), openings: ['italiana', 'londres', 'escandinava', 'damaRecusada'], look: look(DARK, '#17110D', 'curly'),
  },
  {
    id: 'ana', name: 'Ana', tier: 'intermediate', rating: 1000,
    tagline: 'Já não entrega peças de graça.',
    engine: maia(1325, 0.8), openings: ['italiana', 'escocesa', 'doisCavalos', 'damaRecusada'], look: look(BROWN, '#2A1B12', 'long'),
  },
  {
    id: 'bruno', name: 'Bruno', tier: 'intermediate', rating: 1200,
    tagline: 'Monta o mesmo esquema em toda partida.',
    engine: maia(1455, 0.8), openings: ['londres', 'caroKann', 'eslava'], look: look(LIGHT, '#3B2A1E', 'short', 'beard'),
  },
  {
    id: 'clara', name: 'Clara', tier: 'intermediate', rating: 1400,
    tagline: 'Procura garfos em cada lance.',
    engine: maia(1585, 0.8), openings: ['escocesa', 'sicilianaAberta', 'siciliana', 'indiaDoRei'], look: look(LIGHT, '#E2B44C', 'long', 'glasses'),
  },
  {
    id: 'davi', name: 'Davi', tier: 'intermediate', rating: 1550,
    tagline: 'Sacrifica um peão e vai para cima.',
    engine: maia(1685, 0.8), openings: ['gambitoDoRei', 'sicilianaAberta', 'escandinava', 'indiaDoRei'], look: look(DARK, '#17110D', 'short'),
  },
  {
    id: 'elisa', name: 'Elisa', tier: 'average', rating: 1600,
    tagline: 'Troca as damas e aposta no final.',
    engine: maia(1720, 0.7), openings: ['gambitoDaDama', 'francesa', 'damaRecusada'], look: look(TAN, '#8A8A8A', 'bun', 'glasses'),
  },
  {
    id: 'fabio', name: 'Fábio', tier: 'average', rating: 1750,
    tagline: 'Conhece bem as aberturas que joga.',
    engine: maia(1815, 0.7), openings: ['espanhola', 'sicilianaAberta', 'caroKann', 'eslava'], look: look(TAN, '#2A1B12', 'bald', 'beard'),
  },
  {
    id: 'gabi', name: 'Gabi', tier: 'average', rating: 1900,
    tagline: 'Aperta a posição até você errar.',
    engine: maia(1915, 0.7), openings: ['inglesa', 'reti', 'siciliana', 'nimzoIndia'], look: look(DARK, '#2B1A3D', 'curly', 'earrings'),
  },
  {
    id: 'hugo', name: 'Hugo', tier: 'expert', rating: 2000,
    tagline: 'Pune qualquer lance distraído.',
    engine: maia(2080, 0.7), openings: ['espanhola', 'sicilianaAberta', 'siciliana', 'nimzoIndia'], look: look(LIGHT, '#B5532A', 'short', 'glasses'),
  },
  {
    id: 'iara', name: 'Iara', tier: 'expert', rating: 2080,
    tagline: 'Prefere posições complicadas.',
    engine: maia(2132, 0.6), openings: ['gambitoDaDama', 'catala', 'siciliana', 'grunfeld'], look: look(BROWN, '#120D0A', 'long', 'earrings'),
  },
  {
    id: 'joao', name: 'João', tier: 'expert', rating: 2150,
    tagline: 'Aproveita cada casa fraca.',
    engine: maia(2178, 0.5), openings: ['catala', 'reti', 'berlinesa', 'nimzoIndia'], look: look(TAN, '#4A4A4A', 'curly', 'beard'),
  },
  {
    id: 'karina', name: 'Karina', tier: 'master', rating: 2200,
    tagline: 'Espera o seu erro sem pressa.',
    engine: stockfish(1975), openings: ['inglesa', 'gambitoDaDama', 'caroKann', 'damaRecusada'], look: look(LIGHT, '#17110D', 'bob', 'glasses'),
  },
  {
    id: 'leo', name: 'Léo', tier: 'master', rating: 2300,
    tagline: 'Gosta de posições abertas.',
    engine: stockfish(2075), openings: ['escocesa', 'sicilianaAberta', 'petrov', 'grunfeld'], look: look(BROWN, '#E0E0E0', 'short'),
  },
  {
    id: 'marta', name: 'Marta', tier: 'master', rating: 2400,
    tagline: 'Transforma um peão a mais em vitória.',
    engine: stockfish(2175), openings: ['catala', 'londres', 'berlinesa', 'eslava'], look: look(DARK, '#D9D9D9', 'bun'),
  },
  {
    id: 'nilo', name: 'Nilo', tier: 'grandmaster', rating: 2500,
    tagline: 'Conhece todos os finais.',
    engine: stockfish(2275), openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look(LIGHT, '#CFCFCF', 'bald', 'glasses'),
  },
  {
    id: 'olga', name: 'Olga', tier: 'grandmaster', rating: 2700,
    tagline: 'Calcula longe e joga simples.',
    engine: stockfish(2475), openings: ['gambitoDaDama', 'reti', 'petrov', 'grunfeld'], look: look(LIGHT, '#A33B2E', 'long'),
  },
  {
    id: 'tita', name: 'Titã', tier: 'grandmaster', rating: null,
    tagline: 'O motor sem nenhum limite.',
    engine: { kind: 'stockfish', elo: null, movetimeMs: 1000 },
    openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look('#B9C4CE', '#5F6B76', 'robot'),
  },
]

export function botById(id: string): Bot {
  const bot = BOTS.find((candidate) => candidate.id === id)
  if (!bot) throw new Error(`Bot desconhecido: ${id}`)
  return bot
}

export const ratingLabel = (bot: Bot): string => (bot.rating === null ? 'Força máxima' : String(bot.rating))

/** Menor força que o Stockfish aceita em UCI_Elo. */
export const STOCKFISH_MIN_ELO = 1320

/** Na calibração, Karina, de rating 2200, ficou com UCI_Elo 1975. */
const STOCKFISH_OFFSET = 225

/** Substituto aproximado para quando o Maia-3 não carrega. Fica sempre abaixo dos bots de Master. */
export function stockfishFor(bot: Bot): StockfishEngine {
  if (bot.engine.kind === 'stockfish') return bot.engine
  return stockfish(Math.max(STOCKFISH_MIN_ELO, (bot.rating ?? 0) - STOCKFISH_OFFSET))
}
