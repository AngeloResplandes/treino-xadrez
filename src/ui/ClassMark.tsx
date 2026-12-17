import type { MoveClass } from '../analysis/review'

export const MOVE_CLASSES: Record<MoveClass, { icon: string; label: string }> = {
  best: { icon: '★', label: 'Melhor' },
  excellent: { icon: '!', label: 'Excelente' },
  good: { icon: '✓', label: 'Bom' },
  inaccuracy: { icon: '?!', label: 'Imprecisão' },
  mistake: { icon: '?', label: 'Erro' },
  blunder: { icon: '??', label: 'Erro grave' },
}

export function ClassMark({ kind }: { kind: MoveClass }) {
  const { icon, label } = MOVE_CLASSES[kind]
  return (
    <span className={`mark ${kind}`} role="img" aria-label={label} title={label}>
      {icon}
    </span>
  )
}
