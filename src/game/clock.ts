export type Color = 'w' | 'b'

export type Clock = {
  w: number
  b: number
  running: Color | null
  since: number
}

export const opposite = (color: Color): Color => (color === 'w' ? 'b' : 'w')

export const createClock = (initialMs: number): Clock => ({ w: initialMs, b: initialMs, running: null, since: 0 })

export function remaining(clock: Clock, color: Color, now: number): number {
  const spent = clock.running === color ? now - clock.since : 0
  return Math.max(0, clock[color] - spent)
}

/** O primeiro lance da partida só liga o relógio do adversário: não gasta tempo nem ganha incremento. */
export function afterMove(clock: Clock, mover: Color, incrementMs: number, now: number): Clock {
  const left = clock.running === mover ? remaining(clock, mover, now) + incrementMs : clock[mover]
  return { ...clock, [mover]: left, running: opposite(mover), since: now }
}

export function pause(clock: Clock, now: number): Clock {
  if (!clock.running) return clock
  return { ...clock, [clock.running]: remaining(clock, clock.running, now), running: null }
}

export const resume = (clock: Clock, color: Color, now: number): Clock => ({ ...clock, running: color, since: now })

export function flagged(clock: Clock, now: number): Color | null {
  return clock.running && remaining(clock, clock.running, now) === 0 ? clock.running : null
}
