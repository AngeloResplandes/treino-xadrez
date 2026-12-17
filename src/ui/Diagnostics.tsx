import { useState } from 'react'
import { engines } from '../engines'
import { currentFen, newGame, playMove } from '../game/game'

const MOVES = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 f1e1 a7a6 a2a4 c5a7 h2h3 h7h6 b1d2 f8e8'.split(' ')

type Report = { loadMs: number; medianMs: number; slowestMs: number }

async function measure(): Promise<Report> {
  engines.maia.dispose()
  const startedAt = performance.now()
  await engines.maia.load()
  const loadMs = performance.now() - startedAt

  let game = newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' })
  const times: number[] = []
  for (const uci of MOVES) {
    const askedAt = performance.now()
    await engines.maia.policy({ fen: currentFen(game), rating: 1500 }, new AbortController().signal)
    times.push(performance.now() - askedAt)
    game = playMove(game, uci, 0)
  }
  times.sort((a, b) => a - b)
  return { loadMs, medianMs: times[times.length / 2], slowestMs: times.at(-1)! }
}

/** Página de medição, aberta em #diagnostico. Serve para testar o Maia-3 em aparelhos reais. */
export function Diagnostics() {
  const [status, setStatus] = useState<'idle' | 'running' | 'failed' | Report>('idle')

  const run = () => {
    setStatus('running')
    measure().then(setStatus, (error) => {
      console.error(error)
      setStatus('failed')
    })
  }

  return (
    <main className="notice">
      <h1>Diagnóstico do Maia-3</h1>
      {!isSecureContext && <p role="alert">Página sem HTTPS: no iPhone, a medição fica muito mais lenta que o real.</p>}
      <button className="primary" onClick={run} disabled={status === 'running'}>
        Medir
      </button>
      <div role="status">
        {status === 'running' && <p>Medindo…</p>}
        {status === 'failed' && <p>O Maia-3 não carregou neste aparelho.</p>}
        {typeof status === 'object' && (
          <ul>
            <li>Carregar: {(status.loadMs / 1000).toFixed(1)} s</li>
            <li>Lance mediano: {Math.round(status.medianMs)} ms</li>
            <li>Lance mais lento: {Math.round(status.slowestMs)} ms</li>
          </ul>
        )}
      </div>
    </main>
  )
}
