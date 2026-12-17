# Etapa 1: partida completa — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** jogar uma partida inteira de xadrez no celular ou no computador contra seis bots de Stockfish, com relógio e todas as regras de fim de jogo.

**Arquitetura:** site estático. As regras e o relógio são funções puras sobre um estado imutável. O Stockfish roda em um Web Worker atrás de um cliente com fila, e as telas só falam com ele por `chooseMove`.

**Tecnologias:** React 19, TypeScript 7, Vite 8, `chess.js` 1.4, `react-chessboard` 5, Stockfish.js 19, Vitest e Playwright.

**Especificação:** [2026-12-17-chess-pve-design.md](../specs/2026-12-17-chess-pve-design.md) · **Roteiro:** [2026-12-17-roteiro.md](2026-12-17-roteiro.md)

## Restrições globais

- Textos da interface em português do Brasil. Nomes das faixas em inglês, como na especificação.
- Licença do projeto: AGPL-3.0.
- Site estático, sem servidor próprio. Nenhum dado sai do navegador.
- Nenhum arquivo do chess.com: logo, peças, avatares e sons são próprios ou de licença livre.
- Cores: página `#302E2B`, painéis `#262421`, casas `#EBECD0` e `#739552`, botão principal `#81B64C`.
- Áreas de toque de pelo menos 44 px nos botões. Ações visíveis sem rolar a partir de 375 × 667.
- Stockfish na versão lite de uma thread, que não exige cabeçalhos especiais na hospedagem.
- Versões de dependências fixas, sem `^`.
- Node 22 ou mais novo.

## Fora desta etapa

Maia-3, bots abaixo de 2200, repertórios, dica, desfazer, barra de avaliação, sons, histórico, menu lateral, rotas e uso offline. O [roteiro](2026-12-17-roteiro.md) diz em que etapa cada um entra.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `scripts/copy-engines.mjs` | Copiar o Stockfish do pacote npm para `public/engines` |
| `src/game/clock.ts` | Relógio: tempo restante, incremento, pausa e queda da bandeira |
| `src/game/game.ts` | Estado da partida, lances legais e resultado |
| `src/engines/stockfish.ts` | Cliente UCI: fila, cancelamento, limite de espera e reinício |
| `src/bots/catalog.ts` | Faixas e bots |
| `src/bots/chooseMove.ts` | "Qual é o lance deste bot aqui?" e o ritmo da resposta |
| `src/ui/labels.ts` | Textos do resultado e formato do relógio |
| `src/ui/Avatar.tsx`, `Board.tsx`, `MoveList.tsx` | Componentes sem estado da partida |
| `src/ui/useGame.ts` | Liga partida, relógio e bot |
| `src/ui/SetupScreen.tsx`, `GameScreen.tsx` | As duas telas |
| `src/App.tsx`, `src/main.tsx`, `src/styles.css` | Entrada, troca de telas e estilos |
| `e2e/game.spec.ts` | Partidas no navegador |

---

### Tarefa 1: projeto e relógio

**Arquivos:**
- Criar: `package.json`, `.gitignore`, `tsconfig.json`, `vite.config.ts`, `scripts/copy-engines.mjs`, `src/game/clock.ts`
- Testar: `src/game/clock.test.ts`

**Interfaces:**
- Consome: nada.
- Produz: `type Color = 'w' | 'b'`, `type Clock = { w: number; b: number; running: Color | null; since: number }`, `opposite(color)`, `createClock(initialMs)`, `remaining(clock, color, now)`, `afterMove(clock, mover, incrementMs, now)`, `pause(clock, now)`, `resume(clock, color, now)` e `flagged(clock, now): Color | null`. Tempos em milissegundos. Nenhuma função lê a hora por conta própria.

- [x] **Passo 1: iniciar o repositório**

```bash
git init -b main
git add docs
git commit -m "docs: especificação e planos da v1"
```

- [x] **Passo 2: criar a configuração**

`package.json`:

```json
{
  "name": "treino-xadrez",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "license": "AGPL-3.0-only",
  "scripts": {
    "engines": "node scripts/copy-engines.mjs",
    "predev": "npm run engines",
    "dev": "vite",
    "prebuild": "npm run engines",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "e2e": "playwright test"
  },
  "dependencies": {
    "chess.js": "1.4.0",
    "react": "19.3.1",
    "react-chessboard": "5.12.4",
    "react-dom": "19.3.1",
    "stockfish": "19.0.2"
  },
  "devDependencies": {
    "@playwright/test": "1.66.0",
    "@types/node": "26.6.12",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "typescript": "7.0.2",
    "vite": "8.4.4",
    "vitest": "5.1.2"
  }
}
```

`.gitignore`:

```text
node_modules
dist
public/engines
test-results
playwright-report
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "e2e", "vite.config.ts", "playwright.config.ts"]
}
```

`vite.config.ts`:

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
})
```

`scripts/copy-engines.mjs`:

```js
import { copyFile, mkdir } from 'node:fs/promises'

const source = new URL('../node_modules/stockfish/', import.meta.url)
const target = new URL('../public/engines/', import.meta.url)

await mkdir(target, { recursive: true })
await copyFile(new URL('bin/stockfish-19-lite-single.js', source), new URL('stockfish-19-lite-single.js', target))
await copyFile(new URL('bin/stockfish-19-lite-single.wasm', source), new URL('stockfish-19-lite-single.wasm', target))
await copyFile(new URL('Copying.txt', source), new URL('stockfish-LICENSE.txt', target))
```

- [x] **Passo 3: instalar**

Comando: `npm install`
Esperado: `found 0 vulnerabilities` e um `package-lock.json` novo. O pacote `stockfish` ocupa cerca de 200 MB em disco porque traz todas as versões do motor. Só 1,9 MB vai para o site.

- [x] **Passo 4: escrever o teste do relógio**

`src/game/clock.test.ts`:

```ts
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
```

- [x] **Passo 5: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./clock` não existe.

- [x] **Passo 6: implementar o relógio**

`src/game/clock.ts`:

```ts
export type Color = 'w' | 'b'

export type Clock = {
  w: number
  b: number
  running: Color | null
  since: number
}

export const opposite = (color: Color): Color => (color === 'w' ? 'b' : 'w')

export const createClock = (initialMs: number): Clock => ({ w: initialMs, b: initialMs, running: null, since: 0 })

export function remaining(clock: Clock, color: Color, now: number): number {
  const spent = clock.running === color ? now - clock.since : 0
  return Math.max(0, clock[color] - spent)
}

/** O primeiro lance da partida só liga o relógio do adversário: não gasta tempo nem ganha incremento. */
export function afterMove(clock: Clock, mover: Color, incrementMs: number, now: number): Clock {
  const left = clock.running === mover ? remaining(clock, mover, now) + incrementMs : clock[mover]
  return { ...clock, [mover]: left, running: opposite(mover), since: now }
}

export function pause(clock: Clock, now: number): Clock {
  if (!clock.running) return clock
  return { ...clock, [clock.running]: remaining(clock, clock.running, now), running: null }
}

export const resume = (clock: Clock, color: Color, now: number): Clock => ({ ...clock, running: color, since: now })

export function flagged(clock: Clock, now: number): Color | null {
  return clock.running && remaining(clock, clock.running, now) === 0 ? clock.running : null
}
```

- [x] **Passo 7: ver o teste passar**

Comando: `npm test`
Esperado: 4 testes passam.

- [x] **Passo 8: commit**

```bash
git add -A
git commit -m "feat: projeto inicial e relógio"
```

---

### Tarefa 2: regras da partida

**Arquivos:**
- Criar: `src/game/game.ts`
- Testar: `src/game/game.test.ts`

**Interfaces:**
- Consome: tudo de `src/game/clock.ts`.
- Produz:
  - `type TimeControlId = 'none' | '5+0' | '10+0' | '15+10'` e `TIME_CONTROLS`
  - `type GameSetup = { botId: string; playerColor: Color; timeControl: TimeControlId }`
  - `type MoveRecord = { uci: string; san: string; fen: string; clock: Clock | null }`, com FEN e relógio de depois do lance
  - `type GameResult = { winner: Color | null; reason: ResultReason }`
  - `type GameState = GameSetup & { moves: MoveRecord[]; clock: Clock | null; result: GameResult | null }`
  - `newGame(setup)`, `playMove(game, uci, now)`, `resign(game, now)`, `checkFlag(game, now)`, `pauseGame(game, now)`, `resumeGame(game, now)`, todas devolvendo `GameState`
  - `fenAt(game, ply)`, `currentFen(game)`, `turn(game)`, `legalTargets(fen, from)`, `isLegal(fen, uci)`, `checkedKing(fen)` e `START_FEN`

Dois cuidados: a repetição tripla depende do histórico, então a partida é refeita a partir dos lances, e não do FEN. E as funções devolvem o mesmo objeto quando nada muda, o que evita renderizações a cada atualização do relógio.

- [x] **Passo 1: escrever o teste**

`src/game/game.test.ts`:

```ts
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  checkedKing,
  checkFlag,
  currentFen,
  legalTargets,
  newGame,
  pauseGame,
  playMove,
  resign,
  resultOf,
  resumeGame,
  turn,
  type GameState,
  type TimeControlId,
} from './game'

const start = (timeControl: TimeControlId = 'none') => newGame({ botId: 'nilo', playerColor: 'w', timeControl })

const play = (game: GameState, moves: string, now = 0) =>
  moves.split(' ').reduce((state, uci) => playMove(state, uci, now), game)

describe('lances', () => {
  it('registra o lance em UCI e SAN e passa a vez', () => {
    const game = play(start(), 'e2e4 e7e5 g1f3')
    expect(game.moves.map((move) => move.san)).toEqual(['e4', 'e5', 'Nf3'])
    expect(turn(game)).toBe('b')
  })

  it('ignora lance ilegal', () => {
    const game = start()
    expect(playMove(game, 'e2e5', 0)).toBe(game)
  })

  it('aceita roque e en passant', () => {
    expect(play(start(), 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1').moves.at(-1)?.san).toBe('O-O')
    expect(play(start(), 'e2e4 a7a6 e4e5 d7d5 e5d6').moves.at(-1)?.san).toBe('exd6')
  })

  it('exige a peça na promoção', () => {
    const before = play(start(), 'h2h4 g7g5 h4g5 h7h6 g5h6 a7a6 h6h7 a6a5')
    expect(legalTargets(currentFen(before), 'h7')).toContainEqual({ to: 'g8', capture: true, promotion: true })
    expect(playMove(before, 'h7g8', 0)).toBe(before)
    expect(playMove(before, 'h7g8n', 0).moves.at(-1)?.san).toBe('hxg8=N')
  })

  it('informa o rei em xeque', () => {
    expect(checkedKing(currentFen(start()))).toBeNull()
    expect(checkedKing(currentFen(play(start(), 'e2e4 f7f6 d1h5')))).toBe('e8')
  })
})

describe('fim de jogo', () => {
  it('xeque-mate', () => {
    const game = play(start(), 'f2f3 e7e5 g2g4 d8h4')
    expect(game.result).toEqual({ winner: 'b', reason: 'checkmate' })
    expect(playMove(game, 'a2a3', 0)).toBe(game)
  })

  it('afogamento', () => {
    const moves =
      'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6'
    expect(play(start(), moves).result).toEqual({ winner: null, reason: 'stalemate' })
  })

  it('repetição tripla', () => {
    const game = play(start(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    expect(game.result).toEqual({ winner: null, reason: 'repetition' })
  })

  it('material insuficiente e 50 lances', () => {
    expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KB2 w - - 0 1'))).toEqual({ winner: null, reason: 'insufficient' })
    expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KR2 w - - 100 80'))).toEqual({ winner: null, reason: 'fifty-move' })
  })

  it('desistência dá a vitória ao bot', () => {
    expect(resign(play(start(), 'e2e4 e7e5'), 0).result).toEqual({ winner: 'b', reason: 'resignation' })
  })
})

describe('tempo', () => {
  it('perde quem fica sem tempo', () => {
    const game = play(start('5+0'), 'e2e4')
    expect(checkFlag(game, 299_999)).toBe(game)
    expect(checkFlag(game, 300_000).result).toEqual({ winner: 'w', reason: 'timeout' })
  })

  it('recusa lance feito depois do fim do tempo', () => {
    const late = playMove(play(start('5+0'), 'e2e4'), 'e7e5', 300_000)
    expect(late.moves).toHaveLength(1)
    expect(late.result?.reason).toBe('timeout')
  })

  it('empata quando o adversário só tem rei e bispo', () => {
    const fen = '4k3/8/8/8/8/8/q7/4KB2 b - - 0 1'
    const clock = { w: 1_000, b: 1_000, running: 'b' as const, since: 0 }
    const game: GameState = { ...start('5+0'), clock, moves: [{ uci: 'e2e4', san: 'e4', fen, clock }] }
    expect(checkFlag(game, 1_000).result).toEqual({ winner: null, reason: 'timeout' })
  })

  it('para o relógio na pausa e o retoma para quem tem a vez', () => {
    const paused = pauseGame(play(start('5+0'), 'e2e4'), 1_000)
    expect(checkFlag(paused, 999_999)).toBe(paused)
    expect(resumeGame(paused, 5_000).clock).toMatchObject({ b: 299_000, running: 'b', since: 5_000 })
  })
})
```

- [x] **Passo 2: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./game` não existe.

- [x] **Passo 3: implementar**

`src/game/game.ts`:

```ts
import { Chess, type Square } from 'chess.js'
import { afterMove, createClock, flagged, opposite, pause, resume, type Clock, type Color } from './clock'

export type TimeControlId = 'none' | '5+0' | '10+0' | '15+10'

export const TIME_CONTROLS: Record<TimeControlId, { label: string; initialMs: number; incrementMs: number } | null> = {
  none: null,
  '5+0': { label: '5 min', initialMs: 300_000, incrementMs: 0 },
  '10+0': { label: '10 min', initialMs: 600_000, incrementMs: 0 },
  '15+10': { label: '15+10', initialMs: 900_000, incrementMs: 10_000 },
}

export type ResultReason =
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty-move'
  | 'insufficient'
  | 'timeout'
  | 'resignation'

export type GameResult = { winner: Color | null; reason: ResultReason }

export type MoveRecord = { uci: string; san: string; fen: string; clock: Clock | null }

export type GameSetup = { botId: string; playerColor: Color; timeControl: TimeControlId }

export type GameState = GameSetup & { moves: MoveRecord[]; clock: Clock | null; result: GameResult | null }

export const START_FEN = new Chess().fen()

export function newGame(setup: GameSetup): GameState {
  const control = TIME_CONTROLS[setup.timeControl]
  return { ...setup, moves: [], clock: control && createClock(control.initialMs), result: null }
}

export const fenAt = (game: GameState, ply: number): string => (ply === 0 ? START_FEN : game.moves[ply - 1].fen)

export const currentFen = (game: GameState): string => fenAt(game, game.moves.length)

export const turn = (game: GameState): Color => (game.moves.length % 2 === 0 ? 'w' : 'b')

export type MoveTarget = { to: Square; capture: boolean; promotion: boolean }

export function legalTargets(fen: string, from: Square): MoveTarget[] {
  const targets = new Map<Square, MoveTarget>()
  for (const move of new Chess(fen).moves({ square: from, verbose: true })) {
    targets.set(move.to, { to: move.to, capture: move.isCapture() || move.isEnPassant(), promotion: move.isPromotion() })
  }
  return [...targets.values()]
}

export function isLegal(fen: string, uci: string): boolean {
  return new Chess(fen).moves({ verbose: true }).some((move) => move.lan === uci)
}

/** Casa do rei em xeque, ou null. */
export function checkedKing(fen: string): Square | null {
  const chess = new Chess(fen)
  return chess.isCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null
}

/** Refaz a partida desde o início, porque a repetição tripla depende do histórico. */
function replay(moves: MoveRecord[]): Chess {
  const chess = new Chess()
  for (const { uci } of moves) chess.move(uci)
  return chess
}

export function resultOf(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) return { winner: opposite(chess.turn()), reason: 'checkmate' }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' }
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'repetition' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move' }
  return null
}

/** Devolve a mesma partida quando ela já acabou, o lance é ilegal ou o tempo já se esgotou. */
export function playMove(game: GameState, uci: string, now: number): GameState {
  const timed = checkFlag(game, now)
  if (timed.result || !isLegal(currentFen(game), uci)) return timed

  const mover = turn(game)
  const chess = replay(game.moves)
  const { san } = chess.move(uci)
  const increment = TIME_CONTROLS[game.timeControl]?.incrementMs ?? 0
  const moved = game.clock && afterMove(game.clock, mover, increment, now)
  const result = resultOf(chess)
  const clock = moved && result ? pause(moved, now) : moved
  return { ...game, moves: [...game.moves, { uci, san, fen: chess.fen(), clock }], clock, result }
}

export function resign(game: GameState, now: number): GameState {
  if (game.result) return game
  return finish(game, { winner: opposite(game.playerColor), reason: 'resignation' }, now)
}

export function checkFlag(game: GameState, now: number): GameState {
  const loser = !game.result && game.clock ? flagged(game.clock, now) : null
  if (!loser) return game
  const winner = opposite(loser)
  return finish(game, { winner: canMate(currentFen(game), winner) ? winner : null, reason: 'timeout' }, now)
}

export const pauseGame = (game: GameState, now: number): GameState =>
  game.clock ? { ...game, clock: pause(game.clock, now) } : game

/** Antes do primeiro lance o relógio ainda não começou, então não há o que retomar. */
export const resumeGame = (game: GameState, now: number): GameState =>
  game.clock && game.moves.length > 0 && !game.result ? { ...game, clock: resume(game.clock, turn(game), now) } : game

function finish(game: GameState, result: GameResult, now: number): GameState {
  return { ...pauseGame(game, now), result }
}

/** Rei sozinho, ou rei com um único bispo ou cavalo, não consegue dar mate. */
function canMate(fen: string, color: Color): boolean {
  const pieces = new Chess(fen)
    .board()
    .flat()
    .filter((piece) => piece?.color === color && piece.type !== 'k')
  return pieces.length > 1 || (pieces.length === 1 && !'bn'.includes(pieces[0]!.type))
}
```

- [x] **Passo 4: ver o teste passar**

Comando: `npm test`
Esperado: 18 testes passam.

- [x] **Passo 5: commit**

```bash
git add src/game
git commit -m "feat: regras e resultado da partida"
```

---

### Tarefa 3: cliente do Stockfish

**Arquivos:**
- Criar: `src/engines/stockfish.ts`
- Testar: `src/engines/stockfish.test.ts`

**Interfaces:**
- Consome: `public/engines/stockfish-19-lite-single.js`, gerado por `npm run engines`.
- Produz: `type Search = { moves: string[]; movetimeMs: number; elo: number | null }`, `class EngineError` e `class StockfishClient` com `bestMove(search, signal): Promise<string>` (lance em UCI) e `dispose()`. O construtor aceita um criador de worker e um limite de espera, para os testes.

O ponto delicado é o cancelamento. Depois de um `stop`, o motor ainda envia um `bestmove`. O cliente precisa consumi-lo antes do próximo pedido, ou o bot jogaria um lance calculado para outra posição.

- [x] **Passo 1: escrever o teste**

`src/engines/stockfish.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { EngineError, StockfishClient, type UciWorker } from './stockfish'

const search = { moves: ['e2e4'], movetimeMs: 10, elo: 2075 }
const never = new AbortController().signal

/** Worker falso: responde ao protocolo e deixa cada teste decidir o que acontece no "go". */
function fakeWorker(onGo: (reply: (line: string) => void) => void, onStop?: (reply: (line: string) => void) => void) {
  const sent: string[] = []
  const worker: UciWorker = {
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
    postMessage(command) {
      sent.push(command)
      const reply = (line: string) => queueMicrotask(() => worker.onmessage?.({ data: line }))
      if (command === 'uci') reply('uciok')
      if (command === 'isready') reply('readyok')
      if (command.startsWith('go')) onGo(reply)
      if (command === 'stop') onStop?.(reply)
    },
  }
  return { worker, sent }
}

describe('StockfishClient', () => {
  it('envia força e posição e devolve o lance', async () => {
    const { worker, sent } = fakeWorker((reply) => reply('bestmove e7e5 ponder g1f3'))
    await expect(new StockfishClient(() => worker).bestMove(search, never)).resolves.toBe('e7e5')
    expect(sent).toEqual([
      'uci',
      'setoption name UCI_LimitStrength value true',
      'setoption name UCI_Elo value 2075',
      'isready',
      'position startpos moves e2e4',
      'go movetime 10',
    ])
  })

  it('desliga o limite de força quando elo é null', async () => {
    const { worker, sent } = fakeWorker((reply) => reply('bestmove a7a8q'))
    await expect(new StockfishClient(() => worker).bestMove({ ...search, elo: null }, never)).resolves.toBe('a7a8q')
    expect(sent).toContain('setoption name UCI_LimitStrength value false')
    expect(sent.some((command) => command.includes('UCI_Elo'))).toBe(false)
  })

  it('atende um pedido por vez', async () => {
    const replies = ['bestmove e7e5', 'bestmove c7c5']
    const { worker, sent } = fakeWorker((reply) => reply(replies.shift()!))
    const client = new StockfishClient(() => worker)
    await expect(Promise.all([client.bestMove(search, never), client.bestMove(search, never)])).resolves.toEqual([
      'e7e5',
      'c7c5',
    ])
    expect(sent.filter((command) => command === 'uci')).toHaveLength(1)
  })

  it('ao cancelar, descarta a resposta antiga antes do próximo pedido', async () => {
    let searches = 0
    const abort = new AbortController()
    const { worker } = fakeWorker(
      (reply) => (++searches === 1 ? abort.abort() : reply('bestmove c7c5')),
      (reply) => reply('bestmove e7e5'),
    )
    const client = new StockfishClient(() => worker)
    const cancelled = client.bestMove(search, abort.signal)
    const next = client.bestMove(search, never)
    await expect(cancelled).rejects.toThrow()
    await expect(next).resolves.toBe('c7c5')
  })

  it('reinicia uma vez quando o motor trava', async () => {
    const stuck = fakeWorker(() => undefined)
    const healthy = fakeWorker((reply) => reply('bestmove e7e5'))
    const workers = [stuck.worker, healthy.worker]
    const client = new StockfishClient(() => workers.shift()!, 20)
    await expect(client.bestMove(search, never)).resolves.toBe('e7e5')
    expect(stuck.worker.terminate).toHaveBeenCalledOnce()
  })

  it('desiste depois da segunda falha', async () => {
    const createWorker = vi.fn(() => fakeWorker(() => undefined).worker)
    await expect(new StockfishClient(createWorker, 20).bestMove(search, never)).rejects.toThrow(EngineError)
    expect(createWorker).toHaveBeenCalledTimes(2)
  })
})
```

- [x] **Passo 2: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./stockfish` não existe.

- [x] **Passo 3: implementar**

`src/engines/stockfish.ts`:

```ts
export type UciWorker = {
  postMessage(command: string): void
  terminate(): void
  onmessage: ((event: { data: string }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export type Search = {
  /** Lances em UCI desde a posição inicial. */
  moves: string[]
  movetimeMs: number
  /** Limite de força, de 1320 a 3190. Null joga com força máxima. */
  elo: number | null
}

export class EngineError extends Error {}

type Pending = { matches: (line: string) => boolean; resolve: (line: string) => void; reject: (error: Error) => void }

const ENGINE_URL = `${import.meta.env.BASE_URL}engines/stockfish-19-lite-single.js`

/** Conversa em UCI com um único worker. Atende um pedido por vez, na ordem em que chegam. */
export class StockfishClient {
  private worker: UciWorker | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly createWorker: () => UciWorker = () => new Worker(ENGINE_URL) as UciWorker,
    private readonly timeoutMs = 10_000,
  ) {}

  bestMove(search: Search, signal: AbortSignal): Promise<string> {
    const answer = this.queue.then(() => this.searchWithRetry(search, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.pending?.reject(new EngineError('O motor foi encerrado.'))
  }

  /** Se o motor travar, reinicia o worker e tenta só mais uma vez. */
  private async searchWithRetry(search: Search, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted()
    try {
      return await this.search(search, signal)
    } catch {
      signal.throwIfAborted()
      this.dispose()
      try {
        return await this.search(search, signal)
      } catch (error) {
        signal.throwIfAborted()
        this.dispose()
        throw error
      }
    }
  }

  private async search({ moves, movetimeMs, elo }: Search, signal: AbortSignal): Promise<string> {
    if (!this.worker) await this.start()
    const strength = [`setoption name UCI_LimitStrength value ${elo !== null}`]
    if (elo !== null) strength.push(`setoption name UCI_Elo value ${elo}`)
    await this.ask([...strength, 'isready'], (line) => line === 'readyok', this.timeoutMs)
    signal.throwIfAborted()

    // Ao cancelar, espera o "bestmove" que responde ao "stop". Sem isso, ele seria lido pelo pedido seguinte.
    const stop = () => this.worker?.postMessage('stop')
    signal.addEventListener('abort', stop)
    try {
      const position = moves.length > 0 ? `position startpos moves ${moves.join(' ')}` : 'position startpos'
      const line = await this.ask(
        [position, `go movetime ${movetimeMs}`],
        (text) => text.startsWith('bestmove'),
        this.timeoutMs + movetimeMs,
      )
      signal.throwIfAborted()
      const move = line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/)?.[1]
      if (!move) throw new EngineError(`Resposta inesperada do motor: ${line}`)
      return move
    } finally {
      signal.removeEventListener('abort', stop)
    }
  }

  private async start(): Promise<void> {
    const worker = this.createWorker()
    worker.onmessage = ({ data }) => {
      for (const line of data.split('\n')) {
        if (this.pending?.matches(line)) this.pending.resolve(line)
      }
    }
    worker.onerror = () => this.pending?.reject(new EngineError('O motor não carregou.'))
    this.worker = worker
    await this.ask(['uci'], (line) => line === 'uciok', this.timeoutMs)
  }

  private ask(commands: string[], matches: Pending['matches'], timeoutMs: number): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => this.pending?.reject(new EngineError('O motor não respondeu.')), timeoutMs)
      const settle = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        matches,
        resolve: (line) => (settle(), resolve(line)),
        reject: (error) => (settle(), reject(error)),
      }
      for (const command of commands) this.worker!.postMessage(command)
    })
  }
}
```

- [x] **Passo 4: ver o teste passar**

Comando: `npm test`
Esperado: 24 testes passam.

- [x] **Passo 5: conferir a cópia do motor**

Comando: `npm run engines && ls public/engines`
Esperado: `stockfish-19-lite-single.js`, `stockfish-19-lite-single.wasm` e `stockfish-LICENSE.txt`.

- [x] **Passo 6: commit**

```bash
git add src/engines
git commit -m "feat: cliente do Stockfish com fila, cancelamento e reinício"
```

---

### Tarefa 4: bots e escolha do lance

**Arquivos:**
- Criar: `src/bots/catalog.ts`, `src/bots/chooseMove.ts`
- Testar: `src/bots/chooseMove.test.ts`

**Interfaces:**
- Consome: `Search` e `EngineError` de `src/engines/stockfish.ts`, `isLegal` e `START_FEN` de `src/game/game.ts`.
- Produz:
  - `type BotTier`, `TIERS`, `type Bot`, `BOTS`, `botById(id)` e `ratingLabel(bot)`
  - `type BotRequest = { botId; fen; moves; remainingMs; signal }` e `type BotReply = { move; source }`
  - `type Engines = { stockfish: { bestMove(search, signal): Promise<string> } }`
  - `chooseMove(request, engines): Promise<BotReply>` e `replyDelayMs(remainingMs, random?)`

Os valores de `UCI_Elo` são pontos de partida. A etapa 5 os calibra.

- [x] **Passo 1: escrever o teste**

`src/bots/chooseMove.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { START_FEN } from '../game/game'
import { BOTS, TIERS } from './catalog'
import { chooseMove, replyDelayMs, type BotRequest } from './chooseMove'

const request = (overrides: Partial<BotRequest> = {}): BotRequest => ({
  botId: 'nilo',
  fen: START_FEN,
  moves: [],
  remainingMs: null,
  signal: new AbortController().signal,
  ...overrides,
})

const engines = (...moves: string[]) => {
  const bestMove = vi.fn(async () => moves.shift()!)
  return { stockfish: { bestMove } }
}

afterEach(() => vi.restoreAllMocks())

describe('chooseMove', () => {
  it('usa os parâmetros do bot', async () => {
    const fake = engines('e2e4')
    await expect(chooseMove(request(), fake)).resolves.toEqual({ move: 'e2e4', source: 'stockfish' })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith({ moves: [], movetimeMs: 600, elo: 2245 }, expect.anything())
  })

  it('pensa menos quando resta pouco tempo', async () => {
    const fake = engines('e2e4')
    await chooseMove(request({ remainingMs: 19_999 }), fake)
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(expect.objectContaining({ movetimeMs: 300 }), expect.anything())
  })

  it('pede outro lance uma vez quando o primeiro é ilegal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(chooseMove(request(), engines('e2e5', 'd2d4'))).resolves.toMatchObject({ move: 'd2d4' })
    await expect(chooseMove(request(), engines('e2e5', 'e2e5'))).rejects.toThrow('dois lances ilegais')
  })
})

describe('replyDelayMs', () => {
  it('fica entre 0,6 s e 2,5 s, ou 0,3 s com pouco tempo', () => {
    expect(replyDelayMs(null, 0)).toBe(600)
    expect(replyDelayMs(300_000, 1)).toBe(2_500)
    expect(replyDelayMs(19_999, 1)).toBe(300)
  })
})

describe('catálogo', () => {
  it('tem ids únicos, ratings crescentes e dentro da faixa', () => {
    expect(new Set(BOTS.map((bot) => bot.id)).size).toBe(BOTS.length)
    const ratings = BOTS.flatMap((bot) => bot.rating ?? [])
    expect(ratings).toEqual([...ratings].sort((a, b) => a - b))
    for (const { tier, rating } of BOTS) {
      const [min, max] = TIERS[tier].range.replace('+', '–9999').split('–').map(Number)
      expect(rating ?? min).toBeGreaterThanOrEqual(min)
      expect(rating ?? min).toBeLessThanOrEqual(max)
    }
  })

  it('só pede ao Stockfish forças que ele aceita', () => {
    for (const { engine } of BOTS) {
      expect(engine.elo ?? 3190).toBeGreaterThanOrEqual(1320)
      expect(engine.elo ?? 3190).toBeLessThanOrEqual(3190)
    }
  })
})
```

- [x] **Passo 2: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./catalog` não existe.

- [x] **Passo 3: criar o catálogo**

`src/bots/catalog.ts`:

```ts
export type BotTier = 'beginner' | 'intermediate' | 'average' | 'expert' | 'master' | 'grandmaster'

export const TIERS: Record<BotTier, { label: string; range: string; color: string }> = {
  beginner: { label: 'Beginner', range: '0–999', color: '#5DB33D' },
  intermediate: { label: 'Intermediate', range: '1000–1599', color: '#3B8BD9' },
  average: { label: 'Average Player', range: '1600–1999', color: '#E3B130' },
  expert: { label: 'Expert', range: '2000–2199', color: '#E8802B' },
  master: { label: 'Master', range: '2200–2499', color: '#DB3A34' },
  grandmaster: { label: 'Grandmaster', range: '2500+', color: '#9A52C7' },
}

export type BotEngine = { kind: 'stockfish'; elo: number | null; movetimeMs: number }

export type Bot = {
  id: string
  name: string
  tier: BotTier
  /** Rating aproximado de blitz do chess.com. Null aparece como "Força máxima". */
  rating: number | null
  tagline: string
  engine: BotEngine
}

const stockfish = (elo: number): BotEngine => ({ kind: 'stockfish', elo, movetimeMs: 600 })

export const BOTS: Bot[] = [
  { id: 'karina', name: 'Karina', tier: 'master', rating: 2200, tagline: 'Espera o seu erro sem pressa.', engine: stockfish(2075) },
  { id: 'leo', name: 'Léo', tier: 'master', rating: 2300, tagline: 'Gosta de posições abertas.', engine: stockfish(2135) },
  { id: 'marta', name: 'Marta', tier: 'master', rating: 2400, tagline: 'Transforma um peão a mais em vitória.', engine: stockfish(2190) },
  { id: 'nilo', name: 'Nilo', tier: 'grandmaster', rating: 2500, tagline: 'Conhece todos os finais.', engine: stockfish(2245) },
  { id: 'olga', name: 'Olga', tier: 'grandmaster', rating: 2700, tagline: 'Calcula longe e joga simples.', engine: stockfish(2350) },
  {
    id: 'tita',
    name: 'Titã',
    tier: 'grandmaster',
    rating: null,
    tagline: 'O motor sem nenhum limite.',
    engine: { kind: 'stockfish', elo: null, movetimeMs: 1000 },
  },
]

export function botById(id: string): Bot {
  const bot = BOTS.find((candidate) => candidate.id === id)
  if (!bot) throw new Error(`Bot desconhecido: ${id}`)
  return bot
}

export const ratingLabel = (bot: Bot): string => (bot.rating === null ? 'Força máxima' : String(bot.rating))
```

- [x] **Passo 4: implementar a escolha do lance**

`src/bots/chooseMove.ts`:

```ts
import { EngineError, type Search } from '../engines/stockfish'
import { isLegal } from '../game/game'
import { botById } from './catalog'

export type BotRequest = {
  botId: string
  fen: string
  /** Lances em UCI desde o início. */
  moves: string[]
  /** Tempo no relógio do bot, ou null sem relógio. */
  remainingMs: number | null
  signal: AbortSignal
}

export type BotReply = { move: string; source: 'book' | 'maia' | 'stockfish' }

export type Engines = { stockfish: { bestMove(search: Search, signal: AbortSignal): Promise<string> } }

const LOW_TIME_MS = 20_000
const HURRY_MS = 300

const inHurry = (remainingMs: number | null) => remainingMs !== null && remainingMs < LOW_TIME_MS

export async function chooseMove(request: BotRequest, engines: Engines): Promise<BotReply> {
  const { engine } = botById(request.botId)
  const movetimeMs = inHurry(request.remainingMs) ? Math.min(HURRY_MS, engine.movetimeMs) : engine.movetimeMs
  const search = { moves: request.moves, movetimeMs, elo: engine.elo }

  for (let attempt = 1; attempt <= 2; attempt++) {
    const move = await engines.stockfish.bestMove(search, request.signal)
    if (isLegal(request.fen, move)) return { move, source: 'stockfish' }
    console.error('Lance ilegal do motor', { move, fen: request.fen })
  }
  throw new EngineError('O motor devolveu dois lances ilegais.')
}

/** Tempo mínimo entre o seu lance e a resposta, para o bot não responder instantaneamente. */
export function replyDelayMs(remainingMs: number | null, random = Math.random()): number {
  return inHurry(remainingMs) ? HURRY_MS : 600 + random * 1_900
}
```

- [x] **Passo 5: ver o teste passar**

Comando: `npm test`
Esperado: 30 testes passam.

- [x] **Passo 6: commit**

```bash
git add src/bots
git commit -m "feat: catálogo de bots e escolha do lance"
```

---

### Tarefa 5: textos, tabuleiro e lista de lances

**Arquivos:**
- Criar: `src/ui/labels.ts`, `src/ui/Avatar.tsx`, `src/ui/Board.tsx`, `src/ui/MoveList.tsx`
- Testar: `src/ui/labels.test.ts`

**Interfaces:**
- Consome: `GameState`, `MoveRecord`, `legalTargets` e `checkedKing` de `src/game/game.ts`, `Color` de `src/game/clock.ts`, `Bot` e `TIERS` de `src/bots/catalog.ts`.
- Produz:
  - `resultLabel(game): { title: string; reason: string } | null` e `formatClock(ms): string`
  - `<Avatar bot />`
  - `<Board fen orientation movable lastMove onMove />`. `movable` é a cor que pode mover, ou `null` com o tabuleiro travado. `onMove` recebe o lance em UCI, já com a peça da promoção.
  - `<MoveList moves ply onSelect />`

Os componentes são exercitados no navegador na tarefa 6.

- [x] **Passo 1: escrever o teste dos textos**

`src/ui/labels.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { newGame, playMove, resign } from '../game/game'
import { formatClock, resultLabel } from './labels'

describe('formatClock', () => {
  it.each([
    [300_000, '5:00'],
    [299_100, '5:00'],
    [61_000, '1:01'],
    [20_000, '0:20'],
    [19_990, '0:19.9'],
    [9_040, '0:09.0'],
    [0, '0:00.0'],
  ])('%i ms vira %s', (ms, label) => expect(formatClock(ms)).toBe(label))
})

describe('resultLabel', () => {
  it('fala do ponto de vista do jogador', () => {
    const game = newGame({ botId: 'nilo', playerColor: 'b', timeControl: 'none' })
    expect(resultLabel(game)).toBeNull()
    expect(resultLabel(resign(game, 0))).toEqual({ title: 'Você perdeu', reason: 'por desistência' })
    const mate = ['f2f3', 'e7e5', 'g2g4', 'd8h4'].reduce((state, uci) => playMove(state, uci, 0), game)
    expect(resultLabel(mate)).toEqual({ title: 'Você venceu', reason: 'por xeque-mate' })
  })
})
```

- [x] **Passo 2: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./labels` não existe.

- [x] **Passo 3: implementar os textos**

`src/ui/labels.ts`:

```ts
import type { GameState, ResultReason } from '../game/game'

const REASONS: Record<ResultReason, string> = {
  checkmate: 'por xeque-mate',
  stalemate: 'por afogamento',
  repetition: 'por repetição de posição',
  'fifty-move': 'pela regra dos 50 lances',
  insufficient: 'por material insuficiente',
  timeout: 'por tempo',
  resignation: 'por desistência',
}

export function resultLabel({ result, playerColor }: GameState): { title: string; reason: string } | null {
  if (!result) return null
  const title = result.winner === null ? 'Empate' : result.winner === playerColor ? 'Você venceu' : 'Você perdeu'
  return { title, reason: REASONS[result.reason] }
}

/** Abaixo de 20 s mostra os décimos de segundo. */
export function formatClock(ms: number): string {
  if (ms < 20_000) return `0:${(Math.floor(ms / 100) / 10).toFixed(1).padStart(4, '0')}`
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
```

- [x] **Passo 4: ver o teste passar**

Comando: `npm test`
Esperado: 38 testes passam.

- [x] **Passo 5: criar os componentes**

`src/ui/Avatar.tsx`:

```tsx
import { TIERS, type Bot } from '../bots/catalog'

export function Avatar({ bot }: { bot: Bot }) {
  return (
    <span className="avatar" style={{ background: TIERS[bot.tier].color }} aria-hidden="true">
      {bot.name[0]}
    </span>
  )
}
```

`src/ui/Board.tsx`:

```tsx
import { useState, type CSSProperties } from 'react'
import type { Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Color } from '../game/clock'
import { checkedKing, legalTargets } from '../game/game'

type BoardProps = {
  fen: string
  orientation: Color
  /** Cor que pode mover agora, ou null quando o tabuleiro está travado. */
  movable: Color | null
  lastMove: string | null
  onMove: (uci: string) => void
}

const HIGHLIGHT: CSSProperties = { backgroundColor: 'rgba(255, 255, 51, 0.5)' }
const CHECK: CSSProperties = { background: 'radial-gradient(circle, rgb(255 0 0 / 0.9) 20%, transparent 75%)' }
const MOVE_DOT: CSSProperties = { backgroundImage: 'radial-gradient(circle, rgb(0 0 0 / 0.2) 24%, transparent 26%)' }
const CAPTURE_RING: CSSProperties = {
  backgroundImage: 'radial-gradient(circle, transparent 62%, rgb(0 0 0 / 0.2) 64%)',
}

const PROMOTIONS = [
  { piece: 'q', label: 'Dama' },
  { piece: 'n', label: 'Cavalo' },
  { piece: 'r', label: 'Torre' },
  { piece: 'b', label: 'Bispo' },
]

export function Board({ fen, orientation, movable, lastMove, onMove }: BoardProps) {
  // A seleção vale só para a posição em que foi feita: um lance novo a descarta.
  const [selection, setSelection] = useState<{ fen: string; from: Square } | null>(null)
  const [promotion, setPromotion] = useState<{ fen: string; move: string } | null>(null)

  const selected = movable && selection?.fen === fen ? selection.from : null
  const promoting = movable && promotion?.fen === fen ? promotion.move : null
  const targets = selected ? legalTargets(fen, selected) : []

  const tryMove = (from: Square, to: Square): boolean => {
    const target = legalTargets(fen, from).find((candidate) => candidate.to === to)
    if (!target) return false
    setSelection(null)
    if (target.promotion) {
      setPromotion({ fen, move: from + to })
      return false
    }
    onMove(from + to)
    return true
  }

  const isMovable = (pieceType: string | undefined) => movable !== null && pieceType?.[0] === movable

  const styles: Record<string, CSSProperties> = {}
  if (lastMove) styles[lastMove.slice(0, 2)] = styles[lastMove.slice(2, 4)] = HIGHLIGHT
  const king = checkedKing(fen)
  if (king) styles[king] = CHECK
  if (selected) styles[selected] = HIGHLIGHT
  for (const { to, capture } of targets) styles[to] = { ...styles[to], ...(capture ? CAPTURE_RING : MOVE_DOT) }

  return (
    <div className="board">
      <Chessboard
        options={{
          id: 'tabuleiro',
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          lightSquareStyle: { backgroundColor: '#EBECD0' },
          darkSquareStyle: { backgroundColor: '#739552' },
          lightSquareNotationStyle: { color: '#4B6B2F' },
          darkSquareNotationStyle: { color: '#EBECD0' },
          squareStyles: styles,
          animationDurationInMs: 200,
          allowDrawingArrows: false,
          dragActivationDistance: 5,
          canDragPiece: ({ piece }) => isMovable(piece.pieceType),
          onPieceDrag: ({ square }) => setSelection({ fen, from: square as Square }),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare !== null && tryMove(sourceSquare as Square, targetSquare as Square),
          onSquareClick: ({ piece, square }) => {
            if (selected && tryMove(selected, square as Square)) return
            const reselect = isMovable(piece?.pieceType) && square !== selected
            setSelection(reselect ? { fen, from: square as Square } : null)
          },
        }}
      />
      {promoting && (
        <div className="promotion" role="dialog" aria-label="Escolha a peça da promoção">
          {PROMOTIONS.map(({ piece, label }) => (
            <button key={piece} onClick={() => onMove(promoting + piece)}>
              {label}
            </button>
          ))}
          <button onClick={() => setPromotion(null)}>Cancelar</button>
        </div>
      )}
    </div>
  )
}
```

`src/ui/MoveList.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import type { MoveRecord } from '../game/game'

type MoveListProps = { moves: MoveRecord[]; ply: number; onSelect: (ply: number) => void }

export function MoveList({ moves, ply, onSelect }: MoveListProps) {
  const list = useRef<HTMLOListElement>(null)

  // Rola só a lista. scrollIntoView também rolaria a página no celular.
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (!list.current || !current) return
    list.current.scrollTo({
      left: current.offsetLeft - list.current.clientWidth / 2,
      top: current.offsetTop - list.current.clientHeight / 2,
    })
  }, [ply])

  return (
    <ol className="moves" ref={list} aria-label="Lances">
      {moves.map(({ san }, index) => (
        <li key={index}>
          {index % 2 === 0 && <span className="number">{index / 2 + 1}.</span>}
          <button aria-current={index + 1 === ply ? 'step' : undefined} onClick={() => onSelect(index + 1)}>
            {san}
          </button>
        </li>
      ))}
    </ol>
  )
}
```

- [x] **Passo 6: conferir os tipos**

Comando: `npx tsc --noEmit`
Esperado: nenhuma mensagem.

- [x] **Passo 7: commit**

```bash
git add src/ui
git commit -m "feat: tabuleiro, lista de lances e textos"
```

---

### Tarefa 6: telas e partida jogável

**Arquivos:**
- Criar: `index.html`, `playwright.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/ui/useGame.ts`, `src/ui/SetupScreen.tsx`, `src/ui/GameScreen.tsx`
- Testar: `e2e/game.spec.ts`

**Interfaces:**
- Consome: tudo das tarefas 1 a 5.
- Produz: `useGame(setup)`, que devolve `{ game, engineFailed, botThinking, timeLeft(color), move(uci), resign(), retryEngine() }`. A etapa 3 acrescenta `undo` aqui.

- [x] **Passo 1: escrever os testes de navegador**

`playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test'

const phone = { width: 375, height: 667 }
const desktop = { width: 1440, height: 900 }

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    { name: 'celular-chromium', use: { browserName: 'chromium', viewport: phone, hasTouch: true } },
    { name: 'computador-chromium', use: { browserName: 'chromium', viewport: desktop } },
    { name: 'celular-webkit', use: { browserName: 'webkit', viewport: phone, hasTouch: true } },
    { name: 'computador-webkit', use: { browserName: 'webkit', viewport: desktop } },
  ],
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
})
```

`e2e/game.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'

const ENGINE = '**/engines/stockfish-19-lite-single.js'

const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')

// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
const result = (page: Page) => page.getByRole('complementary').getByRole('status')

async function start(page: Page, options: { color?: string; time?: string } = {}) {
  await page.goto('/')
  await page.getByText('Karina').click()
  await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
  await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

async function tapMove(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Troca o motor por um roteiro de respostas, para testar posições específicas. */
async function scriptEngine(page: Page, replies: string[]) {
  const body = `
    const replies = ${JSON.stringify(replies)}
    onmessage = ({ data }) => {
      if (data === 'uci') postMessage('uciok')
      if (data === 'isready') postMessage('readyok')
      if (data.startsWith('go')) postMessage('bestmove ' + replies.shift())
    }`
  await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
}

test('joga tocando nas casas e o Stockfish responde', async ({ page }) => {
  await start(page)
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'd2', 'd3')
  await expect(moves(page)).toHaveCount(4)
})

test('joga arrastando a peça', async ({ page }) => {
  await start(page)
  const from = (await square(page, 'd2').boundingBox())!
  const to = (await square(page, 'd4').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.mouse.up()
  await expect(moves(page).first()).toHaveText('d4')
})

test('de pretas, o bot começa e o tabuleiro vira', async ({ page }) => {
  await start(page, { color: 'Pretas' })
  await expect(moves(page)).toHaveCount(1)
  const king = await square(page, 'e8').boundingBox()
  const rival = await square(page, 'e1').boundingBox()
  expect(king!.y).toBeGreaterThan(rival!.y)
})

test('escolhe a peça na promoção', async ({ page }) => {
  await scriptEngine(page, ['g7g5', 'h7h6', 'a7a6', 'a6a5', 'a5a4'])
  await start(page)
  for (const [from, to] of [['h2', 'h4'], ['h4', 'g5'], ['g5', 'h6'], ['h6', 'h7']]) {
    const played = await moves(page).count()
    await tapMove(page, from, to)
    await expect(moves(page)).toHaveCount(played + 2)
  }
  await tapMove(page, 'h7', 'g8')
  await page.getByRole('button', { name: 'Cavalo' }).click()
  await expect(moves(page).nth(8)).toHaveText('hxg8=N')
})

test('mostra o resultado no xeque-mate', async ({ page }) => {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
})

test('desiste e pede revanche', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('Você perdeu por desistência')
  await page.getByRole('button', { name: 'Revanche' }).click()
  await expect(result(page)).toHaveCount(0)
})

test('pausa quando o motor falha e continua ao tentar de novo', async ({ page }) => {
  await page.route(ENGINE, (route) => route.abort())
  await start(page, { time: '5 min' })
  await tapMove(page, 'e2', 'e4')
  await expect(page.getByRole('alert')).toContainText('O relógio está pausado')
  await page.unroute(ENGINE)
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(moves(page)).toHaveCount(2)
})

test('tabuleiro e ações cabem na tela sem rolar', async ({ page }) => {
  await start(page, { time: '5 min' })
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await expect(square(page, 'a8')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Desistir' })).toBeInViewport({ ratio: 1 })
  const overflow = await page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement
    return { x: scrollWidth - clientWidth, y: scrollHeight - clientHeight }
  })
  expect(overflow).toEqual({ x: 0, y: 0 })
})
```

- [x] **Passo 2: instalar os navegadores e ver os testes falharem**

Comando: `npx playwright install chromium webkit && npm run e2e`
Esperado: FALHA ao gerar o site, porque `index.html` não existe.

- [x] **Passo 3: criar a entrada e os estilos**

`index.html`:

```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#302E2B" />
    <title>Treino de xadrez</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/main.tsx`:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

`src/App.tsx`:

```tsx
import { useState } from 'react'
import type { GameSetup } from './game/game'
import { GameScreen } from './ui/GameScreen'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const [setup, setSetup] = useState<GameSetup | null>(null)
  const [gameNumber, setGameNumber] = useState(0)

  if (typeof WebAssembly === 'undefined') {
    return (
      <main className="notice">
        <h1>Seu navegador não é compatível</h1>
        <p>Os bots precisam de WebAssembly. Atualize o navegador ou use uma versão recente de Chrome, Firefox ou Safari.</p>
      </main>
    )
  }

  if (!setup) return <SetupScreen onStart={setSetup} />

  return (
    <GameScreen
      key={gameNumber}
      setup={setup}
      onRematch={() => setGameNumber((current) => current + 1)}
      onExit={() => setSetup(null)}
    />
  )
}
```

`src/styles.css`:

```css
:root {
  --page: #302e2b;
  --panel: #262421;
  --button: #3c3a37;
  --primary: #81b64c;
  --text: #ffffff;
  --muted: #c3c2c1;
  --danger: #b33430;
  color-scheme: dark;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: var(--text);
  background: var(--page);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
}

small {
  color: var(--muted);
}

button {
  min-height: 44px;
  min-width: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 6px;
  background: var(--button);
  color: var(--text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}

button.primary {
  background: var(--primary);
  color: #1d2b10;
}

button.danger {
  background: var(--danger);
}

:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}

.panel {
  border: 0;
  border-radius: 8px;
  background: var(--panel);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
}

.avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--button);
  color: #111;
  font-weight: 700;
}

.avatar.you {
  color: var(--text);
}

.notice,
.setup {
  max-width: 760px;
  margin: 0 auto;
  padding: 16px;
}

/* Escolha do bot */
.setup .panel {
  margin: 0 0 16px;
  padding: 12px;
}

.setup legend {
  float: left;
  width: 100%;
  margin-bottom: 8px;
  padding: 0;
  font-weight: 700;
}

.bots {
  display: grid;
  clear: both;
  gap: 8px;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
}

.options {
  display: flex;
  clear: both;
  flex-wrap: wrap;
  gap: 8px;
}

.bot,
.option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 12px;
  border: 2px solid transparent;
  border-radius: 6px;
  background: var(--button);
  cursor: pointer;
}

.bot small {
  display: block;
}

.bot input,
.option input {
  position: absolute;
  opacity: 0;
}

.bot:has(:checked),
.option:has(:checked) {
  border-color: var(--primary);
}

.bot:has(:focus-visible),
.option:has(:focus-visible) {
  outline: 3px solid #fff;
}

.start {
  position: sticky;
  bottom: 0;
  padding: 8px 0 16px;
  background: var(--page);
}

.start button {
  width: 100%;
  min-height: 56px;
  font-size: 1.25rem;
}

/* Partida: no celular, tudo cabe na altura da tela */
.game {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.table {
  width: min(100%, calc(100dvh - 232px));
}

.board {
  position: relative;
  touch-action: none;
}

.player {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 48px;
  padding: 0 8px;
}

.player .name {
  flex: 1;
}

.clock {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--panel);
  color: var(--muted);
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.clock.running {
  background: #fff;
  color: #111;
}

.side {
  width: 100%;
  border-radius: 0;
}

.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px;
}

.status p {
  flex: 1 1 160px;
  margin: 0;
}

.moves {
  position: relative;
  display: flex;
  gap: 2px;
  height: 48px;
  margin: 0;
  padding: 2px 8px;
  overflow-x: auto;
  list-style: none;
}

.moves li {
  display: flex;
  flex: none;
  align-items: center;
}

.moves .number {
  color: var(--muted);
}

.moves button {
  padding: 0 8px;
  background: none;
}

.moves [aria-current] {
  background: var(--button);
}

.actions {
  display: flex;
  gap: 8px;
  padding: 8px;
}

.actions button {
  flex: 1 1 auto;
}

.promotion {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: grid;
  align-content: center;
  gap: 8px;
  padding: 25%;
  background: rgb(0 0 0 / 0.6);
}

/* Partida no computador */
@media (min-width: 1024px) {
  .game {
    flex-direction: row;
    justify-content: center;
    gap: 24px;
    height: 100dvh;
    padding: 16px;
  }

  .table {
    width: min(100% - 344px, calc(100dvh - 128px));
  }

  .side {
    display: flex;
    flex-direction: column;
    width: 320px;
    height: 100%;
    border-radius: 8px;
  }

  .moves {
    display: grid;
    flex: 1;
    align-content: start;
    grid-template-columns: 1fr 1fr;
    height: auto;
    padding: 12px;
    overflow: hidden auto;
  }

  .moves .number {
    width: 2.5ch;
  }
}
```

- [x] **Passo 4: ligar partida, relógio e bot**

`src/ui/useGame.ts`:

```ts
import { useEffect, useState } from 'react'
import { chooseMove, replyDelayMs, type Engines } from '../bots/chooseMove'
import { StockfishClient } from '../engines/stockfish'
import { opposite, remaining, type Color } from '../game/clock'
import {
  checkFlag,
  currentFen,
  newGame,
  pauseGame,
  playMove,
  resign,
  resumeGame,
  turn,
  type GameSetup,
  type GameState,
} from '../game/game'

const engines: Engines = { stockfish: new StockfishClient() }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function botMove(game: GameState, signal: AbortSignal): Promise<string> {
  const bot = opposite(game.playerColor)
  const remainingMs = game.clock && remaining(game.clock, bot, Date.now())
  const request = {
    botId: game.botId,
    fen: currentFen(game),
    moves: game.moves.map((move) => move.uci),
    remainingMs,
    signal,
  }
  const [reply] = await Promise.all([chooseMove(request, engines), wait(replyDelayMs(remainingMs))])
  return reply.move
}

export function useGame(setup: GameSetup) {
  const [game, setGame] = useState(() => newGame(setup))
  const [engineFailed, setEngineFailed] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const isOver = game.result !== null
  const botToMove = !isOver && turn(game) !== game.playerColor
  const clockRunning = game.clock?.running != null

  useEffect(() => {
    if (!botToMove || engineFailed) return
    const abort = new AbortController()
    botMove(game, abort.signal).then(
      (uci) => {
        if (abort.signal.aborted) return
        const playedAt = Date.now()
        setGame((current) => playMove(current, uci, playedAt))
      },
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        const failedAt = Date.now()
        setGame((current) => pauseGame(current, failedAt))
        setEngineFailed(true)
      },
    )
    return () => abort.abort()
    // O pedido depende só da posição. Mudanças no relógio não devem reiniciar a busca.
  }, [botToMove, engineFailed, game.moves.length])

  useEffect(() => {
    if (!clockRunning) return
    const tick = () => {
      const current = Date.now()
      setNow(current)
      setGame((state) => checkFlag(state, current))
    }
    tick()
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [clockRunning, game.moves.length])

  return {
    game,
    engineFailed,
    botThinking: botToMove && !engineFailed,
    timeLeft: (color: Color) => game.clock && remaining(game.clock, color, Math.max(now, game.clock.since)),
    move(uci: string) {
      if (isOver || botToMove) return
      const playedAt = Date.now()
      setGame((current) => playMove(current, uci, playedAt))
    },
    resign() {
      const resignedAt = Date.now()
      setGame((current) => resign(current, resignedAt))
    },
    retryEngine() {
      const resumedAt = Date.now()
      setGame((current) => resumeGame(current, resumedAt))
      setEngineFailed(false)
    },
  }
}
```

- [x] **Passo 5: criar as telas**

`src/ui/SetupScreen.tsx`:

```tsx
import { useState } from 'react'
import { BOTS, ratingLabel, TIERS, type BotTier } from '../bots/catalog'
import { TIME_CONTROLS, type GameSetup, type TimeControlId } from '../game/game'
import { Avatar } from './Avatar'

type ColorChoice = 'w' | 'b' | 'random'

const COLORS: { id: ColorChoice; label: string }[] = [
  { id: 'w', label: 'Brancas' },
  { id: 'random', label: 'Sorteio' },
  { id: 'b', label: 'Pretas' },
]

const TIMES = Object.entries(TIME_CONTROLS).map(([id, control]) => ({
  id: id as TimeControlId,
  label: control?.label ?? 'Sem relógio',
}))

export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }) {
  const [botId, setBotId] = useState(BOTS[0].id)
  const [color, setColor] = useState<ColorChoice>('w')
  const [timeControl, setTimeControl] = useState<TimeControlId>('none')

  const start = () => {
    const playerColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    onStart({ botId, playerColor, timeControl })
  }

  return (
    <main className="setup">
      <h1>Jogue contra um bot</h1>
      {(Object.keys(TIERS) as BotTier[])
        .filter((tier) => BOTS.some((bot) => bot.tier === tier))
        .map((tier) => (
          <fieldset key={tier} className="panel">
            <legend style={{ color: TIERS[tier].color }}>
              {TIERS[tier].label} <small>{TIERS[tier].range}</small>
            </legend>
            <div className="bots">
              {BOTS.filter((bot) => bot.tier === tier).map((bot) => (
                <label key={bot.id} className="bot">
                  <input type="radio" name="bot" checked={bot.id === botId} onChange={() => setBotId(bot.id)} />
                  <Avatar bot={bot} />
                  <span>
                    <strong>{bot.name}</strong> {ratingLabel(bot)}
                    <small>{bot.tagline}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      <Choice legend="Suas peças" name="color" options={COLORS} value={color} onChange={setColor} />
      <Choice legend="Tempo" name="time" options={TIMES} value={timeControl} onChange={setTimeControl} />
      <div className="start">
        <button className="primary" onClick={start}>
          Jogar
        </button>
      </div>
    </main>
  )
}

type ChoiceProps<T extends string> = {
  legend: string
  name: string
  options: { id: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ legend, name, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="panel">
      <legend>{legend}</legend>
      <div className="options">
        {options.map((option) => (
          <label key={option.id} className="option">
            <input type="radio" name={name} checked={option.id === value} onChange={() => onChange(option.id)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
```

`src/ui/GameScreen.tsx`:

```tsx
import { useEffect, useState, type ReactNode } from 'react'
import { botById, ratingLabel } from '../bots/catalog'
import { opposite, type Color } from '../game/clock'
import { fenAt, type GameSetup } from '../game/game'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { formatClock, resultLabel } from './labels'
import { MoveList } from './MoveList'
import { useGame } from './useGame'

type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }

export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
  const { game, engineFailed, botThinking, timeLeft, move, resign, retryEngine } = useGame(setup)
  const [orientation, setOrientation] = useState<Color>(setup.playerColor)
  const [viewedPly, setViewedPly] = useState<number | null>(null)
  const [confirmingResign, setConfirmingResign] = useState(false)

  const bot = botById(setup.botId)
  const lastPly = game.moves.length
  const ply = viewedPly ?? lastPly
  const isLive = ply === lastPly
  const view = (next: number) => setViewedPly(next >= lastPly ? null : Math.max(0, next))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') view(ply - 1)
      if (event.key === 'ArrowRight') view(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const result = resultLabel(game)
  const canMove = isLive && !result && !botThinking && !engineFailed
  const lastSan = game.moves.at(-1)?.san

  const player = (color: Color): ReactNode => {
    const isBot = color !== setup.playerColor
    const time = timeLeft(color)
    return (
      <div className="player">
        {isBot ? <Avatar bot={bot} /> : <span className="avatar you" aria-hidden="true">V</span>}
        <span className="name">
          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && <small>{ratingLabel(bot)}</small>}
          {isBot && botThinking && <small>pensando…</small>}
        </span>
        {time !== null && (
          <time className={game.clock?.running === color ? 'clock running' : 'clock'}>{formatClock(time)}</time>
        )}
      </div>
    )
  }

  return (
    <main className="game">
      <section className="table">
        {player(opposite(orientation))}
        <Board
          fen={fenAt(game, ply)}
          orientation={orientation}
          movable={canMove ? setup.playerColor : null}
          lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
          onMove={move}
        />
        {player(orientation)}
      </section>

      <aside className="side panel">
        <p className="visually-hidden" aria-live="polite">
          {lastSan && `${botThinking ? 'Você jogou' : `${bot.name} jogou`} ${lastSan}`}
        </p>
        {engineFailed && (
          <div className="status" role="alert">
            <p>O bot parou de responder. O relógio está pausado.</p>
            <button className="primary" onClick={retryEngine}>
              Tentar de novo
            </button>
          </div>
        )}
        {result && (
          <div className="status" role="status">
            <p>
              <strong>{result.title}</strong> {result.reason}
            </p>
            <button className="primary" onClick={onRematch}>
              Revanche
            </button>
            <button onClick={onExit}>Trocar de bot</button>
          </div>
        )}
        <MoveList moves={game.moves} ply={ply} onSelect={view} />
        <div className="actions">
          <button onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
            ‹
          </button>
          <button onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
            ›
          </button>
          <button onClick={() => setOrientation(opposite(orientation))}>Girar</button>
          {!result && !confirmingResign && <button onClick={() => setConfirmingResign(true)}>Desistir</button>}
          {!result && confirmingResign && (
            <>
              <button className="danger" onClick={resign}>
                Confirmar
              </button>
              <button onClick={() => setConfirmingResign(false)}>Voltar</button>
            </>
          )}
        </div>
      </aside>
    </main>
  )
}
```

- [x] **Passo 6: ver tudo passar**

Comando: `npm test && npm run e2e`
Esperado: 38 testes unitários e 32 de navegador passam (8 cenários em 4 combinações de tela e navegador).

- [x] **Passo 7: commit**

```bash
git add -A
git commit -m "feat: partida completa contra os bots de Stockfish"
```

---

### Tarefa 7: licença, documentação e verificação final

**Arquivos:**
- Criar: `LICENSE`, `README.md`

**Interfaces:**
- Consome: o site pronto da tarefa 6.
- Produz: a etapa 1 pronta para uso.

- [x] **Passo 1: adicionar a licença**

```bash
curl -fsSL https://www.gnu.org/licenses/agpl-3.0.txt -o LICENSE
head -2 LICENSE
```

Esperado: `GNU AFFERO GENERAL PUBLIC LICENSE` e `Version 3, 19 November 2007`.

- [x] **Passo 2: escrever o README**

`README.md`:

```markdown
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
```

- [x] **Passo 3: verificar do zero**

Comando: `rm -rf node_modules dist public/engines && npm ci && npm test && npm run e2e`
Esperado: 38 testes unitários e 32 de navegador passam.

- [ ] **Passo 4: testar em um celular real**

Comando: `npm run dev -- --host`

Abra no celular, na mesma rede Wi-Fi, o endereço "Network" que aparece no terminal. Confira:

- arrastar e tocar para mover, sem a página rolar junto;
- tabuleiro, relógios e ações visíveis sem rolar, com a barra do navegador aberta;
- tela sem travar enquanto o bot pensa;
- partida com relógio de 5 min até o fim.

- [x] **Passo 5: commit**

```bash
git add LICENSE README.md
git commit -m "docs: licença e instruções de uso"
```

## Cobertura da especificação

| Seção | Nesta etapa | Depois |
|---|---|---|
| 3. Bots | 6 bots de Stockfish, ritmo da resposta | 14 bots de Maia-3 e repertórios (etapa 2), calibração (etapa 5) |
| 4.1 Escolha do bot | Bots, cor e tempo | Avatares (etapa 2), placar e "Continuar partida" (etapa 4) |
| 4.2 Partida | Layout, lances, promoção, destaques, girar, desistir, navegação | Ajudas e som (etapa 3), menu (etapa 4) |
| 4.6 Acessibilidade | Lances anunciados, foco visível, áreas de toque | Mover pelo teclado e revisão completa (etapa 5) |
| 5. Regras | Fim de jogo, tempo e relógio | Desfazer (etapa 3), recuperação e placar (etapa 4) |
| 7. Arquitetura | `game`, `engines/stockfish`, `bots`, `ui` | `engines/maia`, `analysis`, `storage` |
| 8. Falhas | Motor travado, lance ilegal, navegador sem WebAssembly | Maia e falta de conexão (etapa 2), armazenamento (etapa 4) |
| 10. Testes | Unitários e navegador | Referência do Maia (etapa 2), offline (etapa 5) |
