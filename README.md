# Treino de xadrez

Site para jogar xadrez contra bots no celular ou no computador. Sem conta e sem servidor: o motor roda no seu navegador.

O rating de cada bot é aproximado e usa a escala de blitz do chess.com. Este projeto não tem ligação com o chess.com.

Durante a partida você pode pedir dica, desfazer lances e ligar a barra de avaliação. A partida em que você usa uma dessas ajudas fica marcada "com ajuda".

As partidas ficam guardadas neste navegador. No histórico, você pode continuar, analisar lance a lance, exportar em PGN ou apagar cada uma.

Depois da primeira visita, o site funciona sem internet e pode ser adicionado à tela inicial. No computador, dá para jogar pelo teclado: Tab até o tabuleiro, setas para escolher a casa e Enter para mover.

## Rodar

Requer Node 22 ou mais novo.

    npm install
    npm run dev

## Testar no celular

    npm run phone

Abra o endereço "Network" no celular, na mesma rede Wi-Fi, e aceite o aviso de certificado. O HTTPS é necessário: sem ele, o Safari fica cerca de 50 vezes mais lento.

## Testar

    npm test
    npx playwright install chromium webkit
    npm run e2e

Testes com o modelo Maia-3 real, que levam cerca de um minuto:

    npm run test:model

Comparar a força de dois bots:

    node tools/duel.mjs ana elisa 100

Medir o Maia-3 em um aparelho: abra o site com `#diagnostico` no fim do endereço.

## Calibrar os bots

Compare os erros de cada bot com os de pessoas do mesmo rating, nas mesmas posições:

    node tools/collect-games.mjs 200
    node tools/compare.mjs

O primeiro comando baixa cerca de 37 MB de partidas públicas da API do chess.com para `.calibracao/`, que fica fora do repositório. O segundo leva cerca de 1 hora na primeira vez e reaproveita as avaliações depois. Com `--tune`, ele sugere rating interno e temperatura para os bots de Maia-3.

Torneio entre bots vizinhos, com 200 partidas por par. Leva cerca de 3 horas, por causa dos bots de Stockfish. Deixe o computador na tomada, sem modo de economia de energia e sem repouso: o Stockfish joga com tempo fixo por lance e fica mais fraco num processador mais lento.

    node tools/tournament.mjs 200

Os resultados ficam em `docs/calibracao.md`.

## Publicar

A Vercel publica o site a cada envio ao GitHub. Para conferir um endereço:

    node tools/check-site.mjs https://seu-site.vercel.app/

## Documentação

- Especificação: `docs/superpowers/specs/2026-12-17-chess-pve-design.md`
- Roteiro: `docs/superpowers/plans/2026-12-17-roteiro.md`
- Calibração: `docs/calibracao.md`

## Licença

AGPL-3.0. Inclui o modelo [Maia-3](https://github.com/CSSLab/maia3) (AGPL-3.0), da Universidade de Toronto, em uma [conversão para ONNX](https://huggingface.co/bqrio/maia3-onnx), o [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), o [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), o [react-chessboard](https://github.com/Clariity/react-chessboard) (MIT) e o [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT).
