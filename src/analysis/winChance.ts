/** Avaliação do ponto de vista das brancas: centésimos de peão, ou lances até o mate. */
export type Score = { kind: 'cp' | 'mate'; value: number }

/** Chance de vitória das brancas, de 0 a 100. */
export function winChance({ kind, value }: Score): number {
  if (kind === 'mate') return value > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * value)) - 1)
}

/** Texto curto da avaliação, como "+1,3", "+12" ou "M4". Cabe na barra estreita do celular. */
export function scoreLabel({ kind, value }: Score): string {
  if (kind === 'mate') return `${value < 0 ? '-' : ''}M${Math.abs(value)}`
  const size = Math.abs(value) / 100
  const pawns = size.toFixed(size < 9.95 ? 1 : 0).replace('.', ',')
  if (pawns === '0,0') return pawns
  return `${value < 0 ? '-' : '+'}${pawns}`
}
