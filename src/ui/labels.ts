import type { GameState, ResultReason } from '../game/game'

const REASONS: Record<ResultReason, string> = {
  checkmate: 'por xeque-mate',
  stalemate: 'por afogamento',
  repetition: 'por repetição de posição',
  'fifty-move': 'pela regra dos 50 lances',
  insufficient: 'por material insuficiente',
  timeout: 'por tempo',
  resignation: 'por desistência',
}

export function resultLabel({ result, playerColor, assists }: GameState): { title: string; reason: string } | null {
  if (!result) return null
  const title = result.winner === null ? 'Empate' : result.winner === playerColor ? 'Você venceu' : 'Você perdeu'
  return { title, reason: REASONS[result.reason] + (assists.length > 0 ? ', com ajuda' : '') }
}

/** Abaixo de 20 s mostra os décimos de segundo. */
export function formatClock(ms: number): string {
  if (ms < 20_000) return `0:${(Math.floor(ms / 100) / 10).toFixed(1).padStart(4, '0')}`
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
