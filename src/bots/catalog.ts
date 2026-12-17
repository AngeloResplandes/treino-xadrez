export type BotTier = 'beginner' | 'intermediate' | 'average' | 'expert' | 'master' | 'grandmaster'

export const TIERS: Record<BotTier, { label: string; range: string; color: string }> = {
  beginner: { label: 'Beginner', range: '0–999', color: '#5DB33D' },
  intermediate: { label: 'Intermediate', range: '1000–1599', color: '#3B8BD9' },
  average: { label: 'Average Player', range: '1600–1999', color: '#E3B130' },
  expert: { label: 'Expert', range: '2000–2199', color: '#E8802B' },
  master: { label: 'Master', range: '2200–2499', color: '#DB3A34' },
  grandmaster: { label: 'Grandmaster', range: '2500+', color: '#9A52C7' },
}

export type BotEngine = { kind: 'stockfish'; elo: number | null; movetimeMs: number }

export type Bot = {
  id: string
  name: string
  tier: BotTier
  /** Rating aproximado de blitz do chess.com. Null aparece como "Força máxima". */
  rating: number | null
  tagline: string
  engine: BotEngine
}

const stockfish = (elo: number): BotEngine => ({ kind: 'stockfish', elo, movetimeMs: 600 })

export const BOTS: Bot[] = [
  { id: 'karina', name: 'Karina', tier: 'master', rating: 2200, tagline: 'Espera o seu erro sem pressa.', engine: stockfish(2075) },
  { id: 'leo', name: 'Léo', tier: 'master', rating: 2300, tagline: 'Gosta de posições abertas.', engine: stockfish(2135) },
  { id: 'marta', name: 'Marta', tier: 'master', rating: 2400, tagline: 'Transforma um peão a mais em vitória.', engine: stockfish(2190) },
  { id: 'nilo', name: 'Nilo', tier: 'grandmaster', rating: 2500, tagline: 'Conhece todos os finais.', engine: stockfish(2245) },
  { id: 'olga', name: 'Olga', tier: 'grandmaster', rating: 2700, tagline: 'Calcula longe e joga simples.', engine: stockfish(2350) },
  {
    id: 'tita',
    name: 'Titã',
    tier: 'grandmaster',
    rating: null,
    tagline: 'O motor sem nenhum limite.',
    engine: { kind: 'stockfish', elo: null, movetimeMs: 1000 },
  },
]

export function botById(id: string): Bot {
  const bot = BOTS.find((candidate) => candidate.id === id)
  if (!bot) throw new Error(`Bot desconhecido: ${id}`)
  return bot
}

export const ratingLabel = (bot: Bot): string => (bot.rating === null ? 'Força máxima' : String(bot.rating))
