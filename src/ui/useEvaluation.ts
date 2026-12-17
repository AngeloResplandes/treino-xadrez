import { useEffect, useState } from 'react'
import { finalEvaluation, scoreLabel, winChance, type Evaluation } from '../analysis/winChance'
import { engines } from '../engines'

const EVALUATION_MS = 400

/**
 * Avaliação da posição na tela. Mantém a anterior até a nova chegar, para a barra não piscar.
 * Deve ser chamado depois de useGame: assim o pedido do bot entra primeiro na fila do motor.
 */
export function useEvaluation(moves: string[], fen: string, enabled: boolean): Evaluation | null {
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)

  useEffect(() => {
    if (!enabled) return setEvaluation(null)
    const final = finalEvaluation(fen)
    if (final) return setEvaluation(final)
    const abort = new AbortController()
    engines.stockfish.analyse({ moves, movetimeMs: EVALUATION_MS }, abort.signal).then(
      ({ score }) => {
        if (!abort.signal.aborted) setEvaluation({ chance: winChance(score), label: scoreLabel(score) })
      },
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setEvaluation(null)
      },
    )
    return () => abort.abort()
  }, [moves.join(' '), enabled])

  return evaluation
}
