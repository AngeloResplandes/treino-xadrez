import { paths, type Route } from './route'

const LINKS = [
  { name: 'home', href: paths.home, icon: '♞', label: 'Jogar' },
  { name: 'history', href: paths.history, icon: '☰', label: 'Histórico' },
  { name: 'about', href: paths.about, icon: 'ⓘ', label: 'Sobre' },
]

/** Coluna à esquerda no computador e barra no topo no celular, menos durante a partida. */
export function Nav({ current }: { current: Route['name'] }) {
  return (
    <nav className={current === 'game' ? 'nav in-game' : 'nav'} aria-label="Menu">
      {LINKS.map(({ name, href, icon, label }) => (
        <a key={name} href={href} aria-current={name === current ? 'page' : undefined}>
          <span aria-hidden="true">{icon}</span>
          {label}
        </a>
      ))}
    </nav>
  )
}
