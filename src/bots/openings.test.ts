import { describe, expect, it } from 'vitest'
import { BOTS } from './catalog'
import { bookMove, lineMoves } from './openings'

describe('repertório', () => {
  it('segue a linha e sai dela quando o adversário desvia', () => {
    const openings = ['italiana', 'siciliana'] as const
    expect(bookMove([...openings], [])).toBe('e2e4')
    expect(bookMove([...openings], ['e2e4', 'e7e5'])).toBe('g1f3')
    expect(bookMove([...openings], ['e2e4', 'a7a6'])).toBeNull()
    expect(bookMove([...openings], ['e2e4'])).toBe('c7c5')
    expect(bookMove([...openings], ['d2d4'])).toBeNull()
  })

  it('sorteia entre linhas possíveis', () => {
    expect(bookMove(['italiana', 'londres'], [], () => 0)).toBe('e2e4')
    expect(bookMove(['italiana', 'londres'], [], () => 0.99)).toBe('d2d4')
  })

  it('cada bot tem de 2 a 4 linhas válidas, com até 4 lances seus', () => {
    for (const { openings } of BOTS) {
      expect(openings.length).toBeGreaterThanOrEqual(2)
      expect(openings.length).toBeLessThanOrEqual(4)
      for (const id of openings) expect(lineMoves(id).length).toBeLessThanOrEqual(8)
    }
  })
})
