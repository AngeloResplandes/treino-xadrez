import type { GameState } from './game'

export type Tally = { wins: number; draws: number; losses: number }

/** Placar contra um bot, separado entre partidas sem e com ajuda. */
export function scoreAgainst(games: GameState[], botId: string): { clean: Tally; assisted: Tally } {
  const score = { clean: { wins: 0, draws: 0, losses: 0 }, assisted: { wins: 0, draws: 0, losses: 0 } }
  for (const { botId: opponent, result, playerColor, assists, stockfishFallback } of games) {
    // No lugar do Maia-3, o Stockfish joga com outra força. Essas partidas ficam só no histórico.
    if (opponent !== botId || !result || stockfishFallback) continue
    const side = assists.length > 0 ? score.assisted : score.clean
    if (result.winner === null) side.draws++
    else if (result.winner === playerColor) side.wins++
    else side.losses++
  }
  return score
}
