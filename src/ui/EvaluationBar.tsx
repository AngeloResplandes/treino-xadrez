import type { Evaluation } from '../analysis/winChance'
import type { Color } from '../game/clock'

type EvaluationBarProps = { evaluation: Evaluation | null; orientation: Color }

/** A parte branca cresce com a vantagem das brancas e fica do lado delas no tabuleiro. */
export function EvaluationBar({ evaluation, orientation }: EvaluationBarProps) {
  const { chance, label } = evaluation ?? { chance: 50, label: '…' }
  const leader: Color = chance >= 50 ? 'w' : 'b'
  return (
    <div
      className={orientation === 'w' ? 'evaluation' : 'evaluation flipped'}
      role="img"
      aria-label={`Avaliação: ${evaluation ? label : 'calculando'}`}
    >
      <div className="white" style={{ height: `${chance}%` }} />
      {/* O número fica na ponta de quem está melhor. */}
      <span className={leader}>{label}</span>
    </div>
  )
}
