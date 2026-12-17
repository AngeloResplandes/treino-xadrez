import { describe, expect, it } from 'vitest'
import { playMove, undo } from './game'
import { createGame, restoreGame, worthSaving } from './savedGame'

const start = () => createGame({ botId: 'ana', playerColor: 'w', timeControl: '5+0' }, 1_000, 0.5)

describe('partida guardada', () => {
  it('tem um id próprio', () => {
    expect(start().id).toMatch(/^\w{6}$/)
    expect(start().id).not.toBe(createGame(start(), 1_000, 0.6).id)
  })

  it('não conta o tempo em que ficou fechada', () => {
    const played = playMove(start(), 'e2e4', 2_000)
    const restored = restoreGame({ ...start(), ...played, savedAt: 12_000 })
    expect(restored.clock).toMatchObject({ w: 300_000, b: 290_000, running: null })
    expect(restored.id).toBe(start().id)
  })

  it('só guarda depois do primeiro lance', () => {
    expect(worthSaving(start())).toBe(false)
    expect(worthSaving({ ...start(), assists: ['evaluation'] })).toBe(false)
    const played = playMove(start(), 'e2e4', 0)
    expect(worthSaving(played)).toBe(true)
    expect(worthSaving(undo(played, 0))).toBe(true)
  })
})
