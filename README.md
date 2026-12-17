# Treino de xadrez

Site para jogar xadrez contra bots no celular ou no computador. Sem conta e sem servidor: o motor roda no seu navegador.

O rating de cada bot é aproximado e usa a escala de blitz do chess.com. Este projeto não tem ligação com o chess.com.

## Rodar

Requer Node 22 ou mais novo.

    npm install
    npm run dev

## Testar

    npm test
    npx playwright install chromium webkit
    npm run e2e

## Documentação

- Especificação: `docs/superpowers/specs/2026-12-17-chess-pve-design.md`
- Roteiro: `docs/superpowers/plans/2026-12-17-roteiro.md`

## Licença

AGPL-3.0. Inclui o [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), o [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause) e o [react-chessboard](https://github.com/Clariity/react-chessboard) (MIT).
