import { describe, expect, it } from 'vitest'
import { afterMove, createClock, flagged, pause, remaining, resume } from './clock'

describe('relógio', () => {
  it('só começa a contar depois do primeiro lance das brancas', () => {
    const clock = createClock(300_000)
    expect(remaining(clock, 'w', 50_000)).toBe(300_000)

    const started = afterMove(clock, 'w', 10_000, 50_000)
    expect(remaining(started, 'w', 60_000)).toBe(300_000)
    expect(remaining(started, 'b', 60_000)).toBe(290_000)
  })

  it('desconta o tempo gasto e soma o incremento', () => {
    const started = afterMove(createClock(300_000), 'w', 10_000, 0)
    const replied = afterMove(started, 'b', 10_000, 4_000)
    expect(remaining(replied, 'b', 4_000)).toBe(306_000)
    expect(replied.running).toBe('w')
  })

  it('usa a diferença entre horários, mesmo sem atualizações no meio', () => {
    const started = afterMove(createClock(300_000), 'w', 0, 0)
    expect(remaining(started, 'b', 299_999)).toBe(1)
    expect(flagged(started, 299_999)).toBeNull()
    expect(flagged(started, 300_000)).toBe('b')
    expect(remaining(started, 'b', 999_999)).toBe(0)
  })

  it('não consome tempo enquanto está pausado', () => {
    const started = afterMove(createClock(300_000), 'w', 0, 0)
    const paused = pause(started, 10_000)
    expect(remaining(paused, 'b', 100_000)).toBe(290_000)
    const resumed = resume(paused, 'b', 100_000)
    expect(remaining(resumed, 'b', 101_000)).toBe(289_000)
  })
})
