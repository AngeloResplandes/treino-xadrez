import type { GameState } from '../game/game'

export type Sound = 'move' | 'capture' | 'check' | 'end'

/** Som do último lance, ou do fim da partida. */
export function soundFor({ moves, result }: GameState): Sound | null {
  if (result) return 'end'
  const san = moves.at(-1)?.san
  if (!san) return null
  if (san.endsWith('+')) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}

/** Cada nota: frequência em Hz, início e duração em segundos. Os sons são gerados aqui, sem arquivos. */
const NOTES: Record<Sound, [frequency: number, start: number, duration: number][]> = {
  move: [[220, 0, 0.07]],
  capture: [[300, 0, 0.05], [160, 0.04, 0.09]],
  check: [[520, 0, 0.08], [700, 0.08, 0.12]],
  end: [[392, 0, 0.18], [494, 0.14, 0.18], [587, 0.28, 0.35]],
}

let context: AudioContext | null = null

export function playSound(sound: Sound): void {
  context ??= new AudioContext()
  // O navegador só libera o áudio depois de um toque na página.
  void context.resume()
  for (const [frequency, start, duration] of NOTES[sound]) {
    const startsAt = context.currentTime + start
    const oscillator = new OscillatorNode(context, { type: 'triangle', frequency })
    const volume = new GainNode(context, { gain: 0.25 })
    volume.gain.setValueAtTime(0.25, startsAt)
    volume.gain.exponentialRampToValueAtTime(0.001, startsAt + duration)
    oscillator.connect(volume).connect(context.destination)
    oscillator.start(startsAt)
    oscillator.stop(startsAt + duration)
  }
}
