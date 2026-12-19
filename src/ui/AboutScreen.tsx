/** Endereço do código-fonte, que a AGPL-3.0 exige oferecer a quem usa o site. Preenchido na publicação. */
export const SOURCE_URL: string | null = 'https://github.com/AngeloResplandes/treino-xadrez'

const CREDITS = [
  { name: 'Maia-3', url: 'https://github.com/CSSLab/maia3', license: 'AGPL-3.0', note: 'do CSSLab, da Universidade de Toronto' },
  { name: 'conversão do Maia-3 para ONNX', url: 'https://huggingface.co/bqrio/maia3-onnx', license: 'AGPL-3.0', note: 'feita por terceiros' },
  { name: 'Stockfish.js', url: 'https://github.com/nmrugg/stockfish.js', license: 'GPL-3.0', note: 'com o Stockfish 19' },
  { name: 'chess.js', url: 'https://github.com/jhlywa/chess.js', license: 'BSD-2-Clause' },
  { name: 'react-chessboard', url: 'https://github.com/Clariity/react-chessboard', license: 'MIT' },
  { name: 'ONNX Runtime Web', url: 'https://github.com/microsoft/onnxruntime', license: 'MIT' },
  { name: 'React', url: 'https://react.dev', license: 'MIT' },
]

export function AboutScreen() {
  return (
    <main className="notice about">
      <h1>Sobre</h1>
      <p>
        Treino de xadrez contra bots, no celular ou no computador. Não há conta nem servidor: os bots rodam no seu
        navegador, e as partidas ficam guardadas só nele.
      </p>

      <h2>O rating dos bots</h2>
      <p>O rating de cada bot é aproximado e usa a escala de blitz do chess.com.</p>
      <ul>
        <li>
          De Nina a João, os bots usam o Maia-3, um modelo treinado com partidas de pessoas de cada nível. Eles erram
          como alguém daquele rating costuma errar.
        </li>
        <li>De Karina em diante, os bots usam o Stockfish com força limitada. Jogam no nível, mas de um jeito menos humano.</li>
        <li>A conversão entre a escala do Lichess, usada pelo Maia-3, e a do chess.com tem margem de cerca de 70 pontos.</li>
      </ul>
      <p>Os resultados da calibração estão no arquivo docs/calibracao.md do código-fonte.</p>

      <h2>Sem ligação com o chess.com</h2>
      <p>
        Este site é independente e não tem ligação com o Chess.com. As faixas de rating usam os mesmos nomes para
        facilitar a comparação.
      </p>

      <h2>Código e licenças</h2>
      <p>
        O site é software livre, sob a licença AGPL-3.0.{' '}
        {SOURCE_URL ? <a href={SOURCE_URL}>Ver o código-fonte</a> : 'O código-fonte é publicado junto com o site.'}
      </p>
      <ul>
        {CREDITS.map(({ name, url, license, note }) => (
          <li key={name}>
            <a href={url}>{name}</a>
            {note && `, ${note}`} ({license})
          </li>
        ))}
      </ul>
      <p>
        <a href={`${import.meta.env.BASE_URL}engines/stockfish-LICENSE.txt`}>Licença do Stockfish</a>
      </p>
    </main>
  )
}
