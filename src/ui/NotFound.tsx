import { paths } from './route'

export function NotFound() {
  return (
    <main className="notice">
      <h1>Não encontramos esta partida</h1>
      <p>Ela pode ter sido apagada ou jogada em outro navegador.</p>
      <a href={paths.home}>Escolher um bot</a>
    </main>
  )
}
