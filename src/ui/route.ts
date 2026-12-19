import { useSyncExternalStore } from 'react'

export type Route =
  | { name: 'home' | 'history' | 'about' | 'diagnostics' }
  | { name: 'game' | 'analysis'; id: string }

/**
 * Endereços depois do "#", que funcionam em qualquer hospedagem estática.
 * Com endereços comuns, abrir "/historico" direto daria erro 404 sem configurar o servidor.
 */
export const paths = {
  home: '#/',
  history: '#/historico',
  about: '#/sobre',
  game: (id: string) => `#/partida/${id}`,
  analysis: (id: string) => `#/analise/${id}`,
}

export function parseRoute(hash: string): Route {
  if (hash === '#diagnostico') return { name: 'diagnostics' }
  if (hash === paths.history) return { name: 'history' }
  if (hash === paths.about) return { name: 'about' }
  const [, page, id] = hash.match(/^#\/(partida|analise)\/(\w+)$/) ?? []
  if (id) return { name: page === 'partida' ? 'game' : 'analysis', id }
  return { name: 'home' }
}

export function navigate(path: string): void {
  location.hash = path
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useRoute = (): Route => parseRoute(useSyncExternalStore(subscribe, () => location.hash))
