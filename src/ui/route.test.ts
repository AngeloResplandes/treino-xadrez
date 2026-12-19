import { describe, expect, it } from 'vitest'
import { parseRoute, paths } from './route'

describe('parseRoute', () => {
  it.each([
    ['', { name: 'home' }],
    [paths.home, { name: 'home' }],
    [paths.history, { name: 'history' }],
    [paths.about, { name: 'about' }],
    [paths.game('abc1'), { name: 'game', id: 'abc1' }],
    [paths.analysis('abc1'), { name: 'analysis', id: 'abc1' }],
    ['#diagnostico', { name: 'diagnostics' }],
    ['#/partida/', { name: 'home' }],
    ['#/outra/coisa', { name: 'home' }],
  ])('%s', (hash, route) => expect(parseRoute(hash)).toEqual(route))
})
