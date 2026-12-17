# Etapa 3: treino — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** pedir dica, desfazer lances, ver a barra de avaliação e ouvir os lances durante a partida.

**Arquitetura:** o `StockfishClient` ganha `analyse`, que entra na mesma fila dos lances dos bots. Desfazer e o registro de ajudas são funções puras em `src/game/game.ts`. Cada ajuda tem seu próprio hook em `src/ui/`, e `GameScreen` só os reúne.

**Tecnologias:** as das etapas 1 e 2. Nenhuma dependência nova. Os sons usam a Web Audio API.

**Especificação:** [2026-12-17-chess-pve-design.md](../specs/2026-12-17-chess-pve-design.md) · **Roteiro:** [2026-12-17-roteiro.md](2026-12-17-roteiro.md)

## Restrições globais

- Textos da interface em português do Brasil. Nomes das faixas em inglês.
- Licença do projeto: AGPL-3.0. Nenhum arquivo de som ou imagem de terceiros.
- Site estático, sem servidor próprio. Nenhum dado sai do navegador.
- Um único worker do Stockfish, com pedidos em fila.
- Versões de dependências fixas, sem `^`. Node 22 ou mais novo.
- No celular (375 × 667), tabuleiro e ações cabem na tela sem rolar, também com a barra ligada.

## Decisões

- **O bot não aproveita as ajudas.** Dica e barra usam o mesmo motor que os bots de Stockfish. Depois de uma avaliação, o cliente envia `ucinewgame` antes do próximo lance do bot, para limpar a memória. Sem isso, o bot poderia usar o que foi calculado em força máxima.
- **O bot tem prioridade.** Quando a posição muda, a avaliação em andamento é cancelada. `useEvaluation` é chamado depois de `useGame`, por isso o pedido do bot entra primeiro na fila.
- **Contra bots de Stockfish, a barra espera.** Enquanto o bot pensa, ela mostra a avaliação anterior. Contra os de Maia-3, que usam outro worker, ela é atualizada logo após o seu lance.
- **Ajudas depois do fim não contam.** Ligar a barra para rever uma partida encerrada não a marca "com ajuda". Desfazer marca, porque reabre a partida.
- **Preferências no `localStorage`.** A leitura é imediata, e a tela não muda depois de aberta. O IndexedDB fica para partidas e análises, na etapa 4.

## O que já foi medido

Este código foi testado em uma pasta temporária, em um Mac, antes de o plano ser escrito.

Tempo médio até o lance do bot, em 8 lances, com o sorteio fixo para repetir a mesma espera:

| Bot | Navegador | Sem barra | Com barra |
|---|---|---|---|
| Karina (Stockfish) | Chromium | 638 ms | 629 ms |
| Karina (Stockfish) | WebKit | 630 ms | 630 ms |
| Titã (Stockfish) | Chromium | 1039 ms | 1030 ms |
| Titã (Stockfish) | WebKit | 1029 ms | 1033 ms |
| Elisa (Maia-3) | Chromium | 595 ms | 595 ms |
| Elisa (Maia-3) | WebKit | 611 ms | 608 ms |

Os tempos incluem a espera mínima proposital de cada resposta, ou seja, são o que a pessoa percebe. O layout foi conferido em seis tamanhos, de 320 × 568 a 1440 × 900, sem rolagem nem texto cortado.

**Ainda não medido:** sons, dica e barra em um celular real (tarefa 6).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/analysis/winChance.ts` | Avaliação do motor → chance de vitória e texto |
| `src/engines/stockfish.ts` | Ganha `analyse` e a leitura da avaliação |
| `src/game/game.ts` | Ganha desfazer e o registro de ajudas |
| `src/ui/useHint.ts` | Dica em duas etapas |
| `src/ui/useEvaluation.ts` | Avaliação da posição na tela |
| `src/ui/EvaluationBar.tsx` | Desenho da barra |
| `src/ui/usePreference.ts` | Opções guardadas no navegador |
| `src/ui/sound.ts` | Escolher e gerar os sons |
| `src/ui/useSound.ts` | Tocar a cada lance novo |

Os trechos em `diff` podem ser aplicados com `git apply`.

---

### Tarefa 1: avaliação do motor

**Arquivos:**
- Criar: `src/analysis/winChance.ts`
- Modificar: `src/engines/stockfish.ts`
- Testar: `src/analysis/winChance.test.ts`, `src/engines/stockfish.test.ts`

**Interfaces:**
- Consome: `StockfishClient` da etapa 1.
- Produz:
  - `type Score = { kind: 'cp' | 'mate'; value: number }`, do ponto de vista das brancas
  - `winChance(score): number`, de 0 a 100, e `scoreLabel(score): string`
  - `StockfishClient.analyse({ moves, movetimeMs }, signal): Promise<{ score: Score; best: string }>`
  - `parseScore(line, whiteToMove): Score | null`

O Stockfish informa a avaliação do ponto de vista de quem tem a vez. `parseScore` inverte o sinal quando as pretas jogam, e o resto do site só vê o ponto de vista das brancas.

- [x] **Passo 1: guardar o plano**

```bash
git add docs
git commit -m "docs: plano da etapa 3"
```

- [x] **Passo 2: escrever os testes**

`src/analysis/winChance.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { scoreLabel, winChance } from './winChance'

describe('winChance', () => {
  it('é 50 na igualdade e simétrica entre as cores', () => {
    expect(winChance({ kind: 'cp', value: 0 })).toBe(50)
    expect(winChance({ kind: 'cp', value: 100 })).toBeCloseTo(59.1, 1)
    expect(winChance({ kind: 'cp', value: 100 }) + winChance({ kind: 'cp', value: -100 })).toBeCloseTo(100)
  })

  it('vale 100 ou 0 quando há mate', () => {
    expect(winChance({ kind: 'mate', value: 3 })).toBe(100)
    expect(winChance({ kind: 'mate', value: -1 })).toBe(0)
  })
})

describe('scoreLabel', () => {
  it.each([
    [{ kind: 'cp', value: 130 }, '+1,3'],
    [{ kind: 'cp', value: -45 }, '-0,5'],
    [{ kind: 'cp', value: -3 }, '0,0'],
    [{ kind: 'cp', value: 994 }, '+9,9'],
    [{ kind: 'cp', value: -1234 }, '-12'],
    [{ kind: 'mate', value: 4 }, 'M4'],
    [{ kind: 'mate', value: -2 }, '-M2'],
  ] as const)('%o vira %s', (score, label) => expect(scoreLabel(score)).toBe(label))
})
```

`src/engines/stockfish.test.ts`:

```diff
--- a/src/engines/stockfish.test.ts
+++ b/src/engines/stockfish.test.ts
@@ -1,6 +1,6 @@
 import { describe, expect, it, vi } from 'vitest'
 import { EngineError } from './error'
-import { StockfishClient, type UciWorker } from './stockfish'
+import { parseScore, StockfishClient, type UciWorker } from './stockfish'
 
 const search = { moves: ['e2e4'], movetimeMs: 10, elo: 2075 }
 const never = new AbortController().signal
@@ -84,4 +84,41 @@ describe('StockfishClient', () => {
     await expect(new StockfishClient(createWorker, 20).bestMove(search, never)).rejects.toThrow(EngineError)
     expect(createWorker).toHaveBeenCalledTimes(2)
   })
+
+  it('avalia em força máxima, do ponto de vista das brancas', async () => {
+    const { worker, sent } = fakeWorker((reply) => {
+      reply('info depth 1 seldepth 2 score cp 80 nodes 20 pv e7e5')
+      reply('info depth 9 score cp 999 lowerbound nodes 900')
+      reply('info depth 10 seldepth 14 score cp 35 nodes 999 pv c7c5')
+      reply('bestmove c7c5 ponder g1f3')
+    })
+    const analysis = await new StockfishClient(() => worker).analyse({ moves: ['e2e4'], movetimeMs: 10 }, never)
+    expect(analysis).toEqual({ score: { kind: 'cp', value: -35 }, best: 'c7c5' })
+    expect(sent).toContain('setoption name UCI_LimitStrength value false')
+  })
+
+  it('limpa a memória do motor quando um bot joga depois de uma avaliação', async () => {
+    const { worker, sent } = fakeWorker((reply) => {
+      reply('info depth 1 score cp 0')
+      reply('bestmove e7e5')
+    })
+    const client = new StockfishClient(() => worker)
+    const resets = () => sent.filter((command) => command === 'ucinewgame').length
+    await client.bestMove(search, never)
+    expect(resets()).toBe(0)
+    await client.analyse(search, never)
+    await client.bestMove(search, never)
+    expect(resets()).toBe(1)
+    await client.bestMove(search, never)
+    expect(resets()).toBe(1)
+  })
+})
+
+describe('parseScore', () => {
+  it('lê mate e ignora linhas sem avaliação', () => {
+    expect(parseScore('info depth 5 score mate 2 pv h5f7', true)).toEqual({ kind: 'mate', value: 2 })
+    expect(parseScore('info depth 5 score mate -2 pv h5f7', false)).toEqual({ kind: 'mate', value: 2 })
+    expect(parseScore('info string NNUE evaluation', true)).toBeNull()
+    expect(parseScore('bestmove e2e4', true)).toBeNull()
+  })
 })
```

- [x] **Passo 3: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './winChance'` e mais 3 falhas em `stockfish.test.ts`, porque `analyse` e `parseScore` ainda não existem. 61 testes passam.

- [x] **Passo 4: implementar**

`src/analysis/winChance.ts`:

```ts
/** Avaliação do ponto de vista das brancas: centésimos de peão, ou lances até o mate. */
export type Score = { kind: 'cp' | 'mate'; value: number }

/** Chance de vitória das brancas, de 0 a 100. */
export function winChance({ kind, value }: Score): number {
  if (kind === 'mate') return value > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * value)) - 1)
}

/** Texto curto da avaliação, como "+1,3", "+12" ou "M4". Cabe na barra estreita do celular. */
export function scoreLabel({ kind, value }: Score): string {
  if (kind === 'mate') return `${value < 0 ? '-' : ''}M${Math.abs(value)}`
  const size = Math.abs(value) / 100
  const pawns = size.toFixed(size < 9.95 ? 1 : 0).replace('.', ',')
  if (pawns === '0,0') return pawns
  return `${value < 0 ? '-' : '+'}${pawns}`
}
```

`src/engines/stockfish.ts`:

```ts
import type { Score } from '../analysis/winChance'
import { EngineError } from './error'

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

export type Analysis = {
  /** Do ponto de vista das brancas. */
  score: Score
  /** Melhor lance em UCI. */
  best: string
}

type Pending = {
  matches: (line: string) => boolean
  onLine?: (line: string) => void
  resolve: (line: string) => void
  reject: (error: Error) => void
}

const ENGINE_URL = `${import.meta.env.BASE_URL}engines/stockfish-19-lite-single.js`

/** Conversa em UCI com um único worker. Atende um pedido por vez, na ordem em que chegam. */
export class StockfishClient {
  private worker: UciWorker | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private hasAnalysisInMemory = false

  constructor(
    private readonly createWorker: () => UciWorker = () => new Worker(ENGINE_URL) as UciWorker,
    private readonly timeoutMs = 10_000,
  ) {}

  /** Lance de um bot. */
  bestMove(search: Search, signal: AbortSignal): Promise<string> {
    return this.enqueue(async () => {
      // Sem isso, o bot aproveitaria o que a dica e a barra calcularam e jogaria acima do seu nível.
      const reset = this.hasAnalysisInMemory ? ['ucinewgame'] : []
      const move = await this.search(search, signal, { before: reset })
      this.hasAnalysisInMemory = false
      return move
    }, signal)
  }

  /** Avaliação em força máxima, para a dica e a barra. A partida não pode ter terminado na posição. */
  analyse({ moves, movetimeMs }: Omit<Search, 'elo'>, signal: AbortSignal): Promise<Analysis> {
    return this.enqueue(async () => {
      this.hasAnalysisInMemory = true
      let score: Score | null = null
      const onLine = (line: string) => {
        score = parseScore(line, moves.length % 2 === 0) ?? score
      }
      const best = await this.search({ moves, movetimeMs, elo: null }, signal, { onLine })
      if (!score) throw new EngineError('O motor não enviou a avaliação.')
      return { score, best }
    }, signal)
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.pending?.reject(new EngineError('O motor foi encerrado.'))
  }

  private enqueue<T>(task: () => Promise<T>, signal: AbortSignal): Promise<T> {
    const answer = this.queue.then(() => this.withRetry(task, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  /** Se o motor travar, reinicia o worker e tenta só mais uma vez. */
  private async withRetry<T>(task: () => Promise<T>, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted()
    try {
      return await task()
    } catch {
      signal.throwIfAborted()
      this.dispose()
      try {
        return await task()
      } catch (error) {
        signal.throwIfAborted()
        this.dispose()
        throw error
      }
    }
  }

  private async search(
    { moves, movetimeMs, elo }: Search,
    signal: AbortSignal,
    { before = [], onLine }: { before?: string[]; onLine?: (line: string) => void },
  ): Promise<string> {
    if (!this.worker) await this.start()
    const setup = [...before, `setoption name UCI_LimitStrength value ${elo !== null}`]
    if (elo !== null) setup.push(`setoption name UCI_Elo value ${elo}`)
    await this.ask([...setup, 'isready'], (line) => line === 'readyok', this.timeoutMs)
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
        onLine,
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
        this.pending?.onLine?.(line)
        if (this.pending?.matches(line)) this.pending.resolve(line)
      }
    }
    worker.onerror = () => this.pending?.reject(new EngineError('O motor não carregou.'))
    this.worker = worker
    await this.ask(['uci'], (line) => line === 'uciok', this.timeoutMs)
  }

  private ask(
    commands: string[],
    matches: Pending['matches'],
    timeoutMs: number,
    onLine?: Pending['onLine'],
  ): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => this.pending?.reject(new EngineError('O motor não respondeu.')), timeoutMs)
      const settle = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        matches,
        onLine,
        resolve: (line) => (settle(), resolve(line)),
        reject: (error) => (settle(), reject(error)),
      }
      for (const command of commands) this.worker!.postMessage(command)
    })
  }
}

/** Lê "info ... score cp 35 ...". O motor fala de quem tem a vez, e o resultado fala das brancas. */
export function parseScore(line: string, whiteToMove: boolean): Score | null {
  if (line.includes('lowerbound') || line.includes('upperbound')) return null
  const match = line.match(/^info .*\bscore (cp|mate) (-?\d+)/)
  if (!match) return null
  const value = Number(match[2])
  return { kind: match[1] as Score['kind'], value: whiteToMove ? value : 0 - value }
}
```

- [x] **Passo 5: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit`
Esperado: 73 testes passam e nenhum erro de tipo.

- [x] **Passo 6: commit**

```bash
git add src
git commit -m "feat: avaliação de posições com o Stockfish"
```

---

### Tarefa 2: desfazer e ajudas usadas

**Arquivos:**
- Modificar: `src/game/game.ts`
- Testar: `src/game/game.test.ts`

**Interfaces:**
- Consome: `GameState`, `newGame`, `resumeGame`, `turn`.
- Produz:
  - `type Assist = 'hint' | 'undo' | 'evaluation'` e `GameState.assists: Assist[]`
  - `withAssist(game, assist): GameState`
  - `undoPly(game): number | null`, quantos lances restam, ou null quando não há o que desfazer
  - `undo(game, now): GameState`

Cada lance já guarda o relógio do momento em que foi jogado. Desfazer corta a lista e retoma a partir do último relógio que sobrou.

- [x] **Passo 1: escrever os testes**

`src/game/game.test.ts`:

```diff
--- a/src/game/game.test.ts
+++ b/src/game/game.test.ts
@@ -13,6 +13,9 @@ import {
   resultOf,
   resumeGame,
   turn,
+  undo,
+  undoPly,
+  withAssist,
   type GameState,
   type TimeControlId,
 } from './game'
@@ -112,3 +115,42 @@ describe('tempo', () => {
     expect(resumeGame(paused, 5_000).clock).toMatchObject({ b: 299_000, running: 'b', since: 5_000 })
   })
 })
+
+describe('desfazer', () => {
+  it('volta à vez do jogador, com ou sem a resposta do bot', () => {
+    const afterReply = play(start(), 'e2e4 e7e5 g1f3 b8c6')
+    expect(undo(afterReply, 0).moves.map((move) => move.uci)).toEqual(['e2e4', 'e7e5'])
+    const botThinking = play(start(), 'e2e4 e7e5 g1f3')
+    expect(undo(botThinking, 0).moves.map((move) => move.uci)).toEqual(['e2e4', 'e7e5'])
+  })
+
+  it('não desfaz antes do primeiro lance do jogador', () => {
+    expect(undoPly(start())).toBeNull()
+    const black = play({ ...start(), playerColor: 'b' }, 'e2e4')
+    expect(undo(black, 0)).toBe(black)
+    expect(undoPly(play(black, 'e7e5'))).toBe(1)
+  })
+
+  it('restaura os relógios daquele momento', () => {
+    const opening = playMove(playMove(start('5+0'), 'e2e4', 0), 'e7e5', 10_000)
+    const later = playMove(playMove(opening, 'g1f3', 40_000), 'b8c6', 45_000)
+    expect(undo(later, 90_000).clock).toEqual({ w: 300_000, b: 290_000, running: 'w', since: 90_000 })
+    expect(undo(opening, 90_000).clock).toEqual({ w: 300_000, b: 300_000, running: null, since: 0 })
+  })
+
+  it('reabre a partida terminada, menos depois da desistência', () => {
+    const mated = play(start(), 'f2f3 e7e5 g2g4 d8h4')
+    expect(undo(mated, 0)).toMatchObject({ result: null, assists: ['undo'] })
+    const resigned = resign(play(start(), 'e2e4 e7e5'), 0)
+    expect(undo(resigned, 0)).toBe(resigned)
+  })
+})
+
+describe('ajudas', () => {
+  it('registra cada ajuda uma vez e ignora as usadas depois do fim', () => {
+    const helped = withAssist(withAssist(start(), 'hint'), 'hint')
+    expect(helped.assists).toEqual(['hint'])
+    const over = play(start(), 'f2f3 e7e5 g2g4 d8h4')
+    expect(withAssist(over, 'evaluation')).toBe(over)
+  })
+})
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA. Os 5 testes novos falham com `is not a function`, e os outros 73 passam.

- [x] **Passo 3: implementar**

`src/game/game.ts`:

```diff
--- a/src/game/game.ts
+++ b/src/game/game.ts
@@ -31,13 +31,21 @@ export type GameSetup = {
   stockfishFallback?: boolean
 }
 
-export type GameState = GameSetup & { moves: MoveRecord[]; clock: Clock | null; result: GameResult | null }
+/** Ajudas que separam a partida no placar. */
+export type Assist = 'hint' | 'undo' | 'evaluation'
+
+export type GameState = GameSetup & {
+  moves: MoveRecord[]
+  clock: Clock | null
+  result: GameResult | null
+  assists: Assist[]
+}
 
 export const START_FEN = new Chess().fen()
 
 export function newGame(setup: GameSetup): GameState {
   const control = TIME_CONTROLS[setup.timeControl]
-  return { ...setup, moves: [], clock: control && createClock(control.initialMs), result: null }
+  return { ...setup, moves: [], clock: control && createClock(control.initialMs), result: null, assists: [] }
 }
 
 export const fenAt = (game: GameState, ply: number): string => (ply === 0 ? START_FEN : game.moves[ply - 1].fen)
@@ -105,6 +113,30 @@ export function resign(game: GameState, now: number): GameState {
   return finish(game, { winner: opposite(game.playerColor), reason: 'resignation' }, now)
 }
 
+/** Registra uma ajuda. Depois do fim, só desfazer conta, porque reabre a partida. */
+export function withAssist(game: GameState, assist: Assist): GameState {
+  if (game.assists.includes(assist) || (game.result && assist !== 'undo')) return game
+  return { ...game, assists: [...game.assists, assist] }
+}
+
+/** Quantos lances restam ao voltar à vez anterior do jogador, ou null quando não há o que desfazer. */
+export function undoPly(game: GameState): number | null {
+  if (game.result?.reason === 'resignation') return null
+  const ply = game.moves.length - (turn(game) === game.playerColor ? 2 : 1)
+  return ply >= 0 ? ply : null
+}
+
+/** Volta à vez anterior do jogador, com os relógios daquele momento. */
+export function undo(game: GameState, now: number): GameState {
+  const ply = undoPly(game)
+  if (ply === null) return game
+  const fresh = newGame(game)
+  const moves = game.moves.slice(0, ply)
+  const clock = moves.at(-1)?.clock ?? fresh.clock
+  const rewound = { ...game, moves, clock, result: null }
+  return withAssist(resumeGame(rewound, now), 'undo')
+}
+
 export function checkFlag(game: GameState, now: number): GameState {
   const loser = !game.result && game.clock ? flagged(game.clock, now) : null
   if (!loser) return game
```

- [x] **Passo 4: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit`
Esperado: 78 testes passam e nenhum erro de tipo.

- [x] **Passo 5: commit**

```bash
git add src
git commit -m "feat: regras de desfazer e registro de ajudas"
```

---

### Tarefa 3: dica e desfazer na tela

**Arquivos:**
- Criar: `src/ui/useHint.ts`
- Modificar: `src/ui/useGame.ts`, `src/ui/Board.tsx`, `src/ui/labels.ts`, `src/ui/GameScreen.tsx`, `src/styles.css`
- Testar: `src/ui/labels.test.ts`, `e2e/game.spec.ts`

**Interfaces:**
- Consome: `engines.stockfish.analyse` (tarefa 1), `undo`, `undoPly`, `withAssist` (tarefa 2).
- Produz:
  - `useGame` devolve também `canUndo: boolean`, `undo(): void` e `addAssist(assist): void`
  - `useHint(moves: string[], available: boolean): { hint: Hint | null; advance(): void }`
  - `Board` aceita `hintSquare?: string` e `hintMove?: string` (UCI)
  - `resultLabel` acrescenta ", com ajuda" ao motivo

Desfazer enquanto o bot pensa não precisa de código próprio para cancelar: `useGame` já cancela o pedido quando a posição muda.

- [x] **Passo 1: escrever os testes**

`src/ui/labels.test.ts`:

```diff
--- a/src/ui/labels.test.ts
+++ b/src/ui/labels.test.ts
@@ -1,5 +1,5 @@
 import { describe, expect, it } from 'vitest'
-import { newGame, playMove, resign } from '../game/game'
+import { newGame, playMove, resign, withAssist } from '../game/game'
 import { formatClock, resultLabel } from './labels'
 
 describe('formatClock', () => {
@@ -19,6 +19,7 @@ describe('resultLabel', () => {
     const game = newGame({ botId: 'nilo', playerColor: 'b', timeControl: 'none' })
     expect(resultLabel(game)).toBeNull()
     expect(resultLabel(resign(game, 0))).toEqual({ title: 'Você perdeu', reason: 'por desistência' })
+    expect(resultLabel(resign(withAssist(game, 'hint'), 0))?.reason).toBe('por desistência, com ajuda')
     const mate = ['f2f3', 'e7e5', 'g2g4', 'd8h4'].reduce((state, uci) => playMove(state, uci, 0), game)
     expect(resultLabel(mate)).toEqual({ title: 'Você venceu', reason: 'por xeque-mate' })
   })
```

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -5,6 +5,7 @@ const MODEL = '**/engines/maia3-5m.fp16.onnx'
 
 const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
 const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
+const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')
 
 // A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
 const result = (page: Page) => page.getByRole('complementary').getByRole('status')
@@ -159,3 +160,51 @@ test('o diagnóstico mede o Maia-3', async ({ page }) => {
   await page.getByRole('button', { name: 'Medir' }).click()
   await expect(page.getByRole('status')).toContainText('Lance mediano', { timeout: 30_000 })
 })
+
+test('a dica mostra a peça e depois o lance, e some ao jogar', async ({ page }) => {
+  await start(page)
+  await page.getByRole('button', { name: 'Dica' }).click()
+  await page.getByRole('button', { name: 'Ver lance' }).click()
+  await expect(arrow(page)).toHaveCount(1)
+  await tapMove(page, 'a2', 'a3')
+  await expect(arrow(page)).toHaveCount(0)
+  await expect(page.getByRole('button', { name: 'Dica' })).toBeVisible()
+})
+
+test('a dica que falha não interrompe a partida', async ({ page }) => {
+  await page.route(ENGINE, (route) => route.abort())
+  await start(page)
+  await page.getByRole('button', { name: 'Dica' }).click()
+  await expect(page.getByRole('alert')).toContainText('Não foi possível calcular a dica')
+  await tapMove(page, 'e2', 'e4')
+  await expect(moves(page)).toHaveCount(2)
+})
+
+test('desfaz com o bot pensando e depois da resposta', async ({ page }) => {
+  await start(page)
+  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
+  await tapMove(page, 'a2', 'a3')
+  await page.getByRole('button', { name: 'Desfazer' }).click()
+  await expect(moves(page)).toHaveCount(0)
+  await page.waitForTimeout(3_000) // a resposta cancelada não pode aparecer
+  await expect(moves(page)).toHaveCount(0)
+  await tapMove(page, 'b2', 'b3')
+  await expect(moves(page)).toHaveCount(2)
+  await page.getByRole('button', { name: 'Desfazer' }).click()
+  await expect(moves(page)).toHaveCount(0)
+})
+
+test('desfazer reabre a partida perdida e marca a ajuda', async ({ page }) => {
+  await scriptEngine(page, ['e7e5', 'd8h4'])
+  await start(page)
+  await tapMove(page, 'f2', 'f3')
+  await expect(moves(page)).toHaveCount(2)
+  await tapMove(page, 'g2', 'g4')
+  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
+  await page.getByRole('button', { name: 'Desfazer' }).click()
+  await expect(result(page)).toHaveCount(0)
+  await page.getByRole('button', { name: 'Desistir' }).click()
+  await page.getByRole('button', { name: 'Confirmar' }).click()
+  await expect(result(page)).toContainText('por desistência, com ajuda')
+  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
+})
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA. 1 teste falha, porque o resultado ainda não diz "com ajuda". 77 passam.

Comando: `npm run e2e`
Esperado: 16 falham e 52 passam, porque os botões Dica e Desfazer ainda não existem.

- [x] **Passo 3: implementar a dica e o desfazer**

`src/ui/useHint.ts`:

```ts
import { useEffect, useState } from 'react'
import { engines } from '../engines'

const HINT_MS = 1_000

/** "piece" destaca só a peça. "move" mostra também o destino. */
export type Hint = { stage: 'loading' | 'failed' } | { stage: 'piece' | 'move'; best: string }

/** Dica em duas etapas para a posição atual. Some quando a posição muda. */
export function useHint(moves: string[], available: boolean) {
  const [hint, setHint] = useState<Hint | null>(null)
  const loading = hint?.stage === 'loading'
  const position = moves.join(' ')

  useEffect(() => setHint(null), [position, available])

  useEffect(() => {
    if (!loading) return
    const abort = new AbortController()
    engines.stockfish.analyse({ moves, movetimeMs: HINT_MS }, abort.signal).then(
      ({ best }) => !abort.signal.aborted && setHint({ stage: 'piece', best }),
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setHint({ stage: 'failed' })
      },
    )
    return () => abort.abort()
  }, [loading, position])

  return {
    hint,
    /** Primeiro toque pede a dica, segundo mostra o lance. */
    advance() {
      if (!available || loading || hint?.stage === 'move') return
      setHint(hint?.stage === 'piece' ? { ...hint, stage: 'move' } : { stage: 'loading' })
    },
  }
}
```

`src/ui/useGame.ts`:

```diff
--- a/src/ui/useGame.ts
+++ b/src/ui/useGame.ts
@@ -11,6 +11,10 @@ import {
   resign,
   resumeGame,
   turn,
+  undo,
+  undoPly,
+  withAssist,
+  type Assist,
   type GameSetup,
   type GameState,
 } from '../game/game'
@@ -88,6 +92,15 @@ export function useGame(setup: GameSetup) {
       const resignedAt = Date.now()
       setGame((current) => resign(current, resignedAt))
     },
+    canUndo: undoPly(game) !== null,
+    undo() {
+      const undoneAt = Date.now()
+      setGame((current) => undo(current, undoneAt))
+      setEngineFailed(false)
+    },
+    addAssist(assist: Assist) {
+      setGame((current) => withAssist(current, assist))
+    },
     retryEngine() {
       const resumedAt = Date.now()
       setGame((current) => resumeGame(current, resumedAt))
```

`src/ui/Board.tsx`:

```diff
--- a/src/ui/Board.tsx
+++ b/src/ui/Board.tsx
@@ -10,11 +10,15 @@ type BoardProps = {
   /** Cor que pode mover agora, ou null quando o tabuleiro está travado. */
   movable: Color | null
   lastMove: string | null
+  /** Casa destacada pela dica e, na segunda etapa, o lance completo em seta. */
+  hintSquare?: string
+  hintMove?: string
   onMove: (uci: string) => void
 }
 
 const HIGHLIGHT: CSSProperties = { backgroundColor: 'rgba(255, 255, 51, 0.5)' }
 const CHECK: CSSProperties = { background: 'radial-gradient(circle, rgb(255 0 0 / 0.9) 20%, transparent 75%)' }
+const HINT: CSSProperties = { backgroundColor: 'rgb(82 176 220 / 0.8)' }
 const MOVE_DOT: CSSProperties = { backgroundImage: 'radial-gradient(circle, rgb(0 0 0 / 0.2) 24%, transparent 26%)' }
 const CAPTURE_RING: CSSProperties = {
   backgroundImage: 'radial-gradient(circle, transparent 62%, rgb(0 0 0 / 0.2) 64%)',
@@ -27,7 +31,7 @@ const PROMOTIONS = [
   { piece: 'b', label: 'Bispo' },
 ]
 
-export function Board({ fen, orientation, movable, lastMove, onMove }: BoardProps) {
+export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMove, onMove }: BoardProps) {
   // A seleção vale só para a posição em que foi feita: um lance novo a descarta.
   const [selection, setSelection] = useState<{ fen: string; from: Square } | null>(null)
   const [promotion, setPromotion] = useState<{ fen: string; move: string } | null>(null)
@@ -54,6 +58,7 @@ export function Board({ fen, orientation, movable, lastMove, onMove }: BoardProp
   if (lastMove) styles[lastMove.slice(0, 2)] = styles[lastMove.slice(2, 4)] = HIGHLIGHT
   const king = checkedKing(fen)
   if (king) styles[king] = CHECK
+  if (hintSquare) styles[hintSquare] = HINT
   if (selected) styles[selected] = HIGHLIGHT
   for (const { to, capture } of targets) styles[to] = { ...styles[to], ...(capture ? CAPTURE_RING : MOVE_DOT) }
 
@@ -71,6 +76,9 @@ export function Board({ fen, orientation, movable, lastMove, onMove }: BoardProp
           squareStyles: styles,
           animationDurationInMs: 200,
           allowDrawingArrows: false,
+          arrows: hintMove
+            ? [{ startSquare: hintMove.slice(0, 2), endSquare: hintMove.slice(2, 4), color: '#52B0DC' }]
+            : [],
           dragActivationDistance: 5,
           canDragPiece: ({ piece }) => isMovable(piece.pieceType),
           onPieceDrag: ({ square }) => setSelection({ fen, from: square as Square }),
```

`src/ui/labels.ts`:

```diff
--- a/src/ui/labels.ts
+++ b/src/ui/labels.ts
@@ -10,10 +10,10 @@ const REASONS: Record<ResultReason, string> = {
   resignation: 'por desistência',
 }
 
-export function resultLabel({ result, playerColor }: GameState): { title: string; reason: string } | null {
+export function resultLabel({ result, playerColor, assists }: GameState): { title: string; reason: string } | null {
   if (!result) return null
   const title = result.winner === null ? 'Empate' : result.winner === playerColor ? 'Você venceu' : 'Você perdeu'
-  return { title, reason: REASONS[result.reason] }
+  return { title, reason: REASONS[result.reason] + (assists.length > 0 ? ', com ajuda' : '') }
 }
 
 /** Abaixo de 20 s mostra os décimos de segundo. */
```

- [x] **Passo 4: ligar os botões na tela**

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -7,11 +7,12 @@ import { Board } from './Board'
 import { formatClock, resultLabel } from './labels'
 import { MoveList } from './MoveList'
 import { useGame } from './useGame'
+import { useHint } from './useHint'
 
 type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }
 
 export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
-  const { game, engineFailed, botThinking, timeLeft, move, resign, retryEngine } = useGame(setup)
+  const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(setup)
   const [orientation, setOrientation] = useState<Color>(setup.playerColor)
   const [viewedPly, setViewedPly] = useState<number | null>(null)
   const [confirmingResign, setConfirmingResign] = useState(false)
@@ -34,6 +35,22 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
   const result = resultLabel(game)
   const canMove = isLive && !result && !botThinking && !engineFailed
   const lastSan = game.moves.at(-1)?.san
+  const { hint, advance: advanceHint } = useHint(
+    game.moves.map((played) => played.uci),
+    canMove,
+  )
+  const hintedMove = hint && 'best' in hint ? hint.best : undefined
+
+  const showHint = () => {
+    addAssist('hint')
+    advanceHint()
+  }
+
+  const takeBack = () => {
+    setViewedPly(null)
+    setConfirmingResign(false)
+    undo()
+  }
 
   const player = (color: Color): ReactNode => {
     const isBot = color !== setup.playerColor
@@ -66,6 +83,8 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
           orientation={orientation}
           movable={canMove ? setup.playerColor : null}
           lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
+          hintSquare={hintedMove?.slice(0, 2)}
+          hintMove={hint?.stage === 'move' ? hintedMove : undefined}
           onMove={move}
         />
         {player(orientation)}
@@ -95,6 +114,11 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
           </div>
         )}
         <MoveList moves={game.moves} ply={ply} onSelect={view} />
+        {hint?.stage === 'failed' && (
+          <p className="status" role="alert">
+            Não foi possível calcular a dica. Tente de novo.
+          </p>
+        )}
         <div className="actions">
           <button onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
             ‹
@@ -102,14 +126,29 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
           <button onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
             ›
           </button>
-          <button onClick={() => setOrientation(opposite(orientation))}>Girar</button>
-          {!result && !confirmingResign && <button onClick={() => setConfirmingResign(true)}>Desistir</button>}
-          {!result && confirmingResign && (
+          <button onClick={showHint} disabled={!canMove || hint?.stage === 'loading' || hint?.stage === 'move'}>
+            {hint?.stage === 'loading' ? 'Pensando' : hint?.stage === 'piece' ? 'Ver lance' : 'Dica'}
+          </button>
+          <button onClick={takeBack} disabled={!canUndo}>
+            Desfazer
+          </button>
+          {confirmingResign && !result ? (
             <>
-              <button className="danger" onClick={resign}>
+              <button className="danger wide" onClick={resign}>
                 Confirmar
               </button>
-              <button onClick={() => setConfirmingResign(false)}>Voltar</button>
+              <button className="wide" onClick={() => setConfirmingResign(false)}>
+                Voltar
+              </button>
+            </>
+          ) : (
+            <>
+              <button className="wide" onClick={() => setOrientation(opposite(orientation))}>
+                Girar
+              </button>
+              <button className="wide" onClick={() => setConfirmingResign(true)} disabled={result !== null}>
+                Desistir
+              </button>
             </>
           )}
         </div>
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -258,7 +258,7 @@ button.danger {
 }
 
 .table {
-  width: min(100%, calc(100dvh - 232px));
+  width: min(100%, calc(100dvh - 264px));
 }
 
 .board {
@@ -342,13 +342,19 @@ button.danger {
 }
 
 .actions {
-  display: flex;
+  display: grid;
   gap: 8px;
+  grid-template-columns: repeat(4, 1fr);
   padding: 8px;
 }
 
 .actions button {
-  flex: 1 1 auto;
+  padding: 0 4px;
+  font-size: 0.875rem;
+}
+
+.actions .wide {
+  grid-column: span 2;
 }
 
 .promotion {
```

- [x] **Passo 5: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 78 testes unitários e 68 de navegador passam.

- [x] **Passo 6: commit**

```bash
git add src e2e
git commit -m "feat: dica em duas etapas e botão de desfazer"
```

---

### Tarefa 4: barra de avaliação

**Arquivos:**
- Criar: `src/ui/EvaluationBar.tsx`, `src/ui/useEvaluation.ts`, `src/ui/usePreference.ts`
- Modificar: `src/analysis/winChance.ts`, `src/ui/GameScreen.tsx`, `src/styles.css`
- Testar: `src/analysis/winChance.test.ts`, `e2e/game.spec.ts`

**Interfaces:**
- Consome: `winChance`, `scoreLabel`, `engines.stockfish.analyse` (tarefa 1), `addAssist` (tarefa 3).
- Produz:
  - `type Evaluation = { chance: number; label: string }` e `finalEvaluation(fen): Evaluation | null`
  - `useEvaluation(moves: string[], fen: string, enabled: boolean): Evaluation | null`
  - `usePreference(name: string, initial: boolean): [boolean, () => void]`

O motor não analisa mate nem afogamento, por isso `finalEvaluation` responde nessas posições.

- [x] **Passo 1: escrever os testes de navegador**

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -5,6 +5,7 @@ const MODEL = '**/engines/maia3-5m.fp16.onnx'
 
 const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
 const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
+const evaluation = (page: Page) => page.getByRole('img', { name: 'Avaliação' })
 const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')
 
 // A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
@@ -107,6 +108,8 @@ test('tabuleiro e ações cabem na tela sem rolar', async ({ page }) => {
   await start(page, { time: '5 min' })
   await tapMove(page, 'e2', 'e4')
   await expect(moves(page)).toHaveCount(2)
+  await page.getByRole('button', { name: 'Avaliação' }).click()
+  await expect(evaluation(page)).toBeInViewport({ ratio: 1 })
   await expect(square(page, 'a8')).toBeInViewport({ ratio: 1 })
   await expect(page.getByRole('button', { name: 'Desistir' })).toBeInViewport({ ratio: 1 })
   const overflow = await page.evaluate(() => {
@@ -208,3 +211,32 @@ test('desfazer reabre a partida perdida e marca a ajuda', async ({ page }) => {
   await expect(result(page)).toContainText('por desistência, com ajuda')
   await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
 })
+
+test('a barra começa desligada, acompanha os lances e fica guardada', async ({ page }) => {
+  await start(page)
+  await expect(evaluation(page)).toHaveCount(0)
+  await page.getByRole('button', { name: 'Avaliação' }).click()
+  await expect(evaluation(page)).toHaveAccessibleName(/\d,\d$/)
+  await tapMove(page, 'f2', 'f3')
+  await expect(moves(page)).toHaveCount(2)
+  await tapMove(page, 'g2', 'g4')
+  await expect(evaluation(page)).toHaveAccessibleName(/-(M?\d|\d,\d)|0–1/)
+  await page.reload()
+  await start(page)
+  await expect(evaluation(page)).toBeVisible()
+  await page.getByRole('button', { name: 'Desistir' }).click()
+  await page.getByRole('button', { name: 'Confirmar' }).click()
+  await expect(result(page)).toContainText('com ajuda')
+})
+
+test('a barra mostra o resultado do mate', async ({ page }) => {
+  await scriptEngine(page, ['e7e5', 'd8h4'])
+  await start(page)
+  await tapMove(page, 'f2', 'f3')
+  await expect(moves(page)).toHaveCount(2)
+  await tapMove(page, 'g2', 'g4')
+  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
+  await page.getByRole('button', { name: 'Avaliação' }).click()
+  await expect(evaluation(page)).toHaveAccessibleName('Avaliação: 0–1')
+  await expect(result(page)).not.toContainText('com ajuda') // ligada só depois do fim
+})
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 12 falham e 64 passam, porque o botão Avaliação ainda não existe. Este passo vem antes dos testes unitários porque `npm run e2e` confere os tipos ao compilar, e eles importam código que ainda não existe.

- [x] **Passo 3: escrever os testes unitários**

`src/analysis/winChance.test.ts`:

```diff
--- a/src/analysis/winChance.test.ts
+++ b/src/analysis/winChance.test.ts
@@ -1,5 +1,5 @@
 import { describe, expect, it } from 'vitest'
-import { scoreLabel, winChance } from './winChance'
+import { finalEvaluation, scoreLabel, winChance } from './winChance'
 
 describe('winChance', () => {
   it('é 50 na igualdade e simétrica entre as cores', () => {
@@ -25,3 +25,12 @@ describe('scoreLabel', () => {
     [{ kind: 'mate', value: -2 }, '-M2'],
   ] as const)('%o vira %s', (score, label) => expect(scoreLabel(score)).toBe(label))
 })
+
+describe('finalEvaluation', () => {
+  it('reconhece mate e empate, e deixa o resto para o motor', () => {
+    expect(finalEvaluation('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')?.label).toBe('0–1')
+    expect(finalEvaluation('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1')).toEqual({ chance: 100, label: '1–0' })
+    expect(finalEvaluation('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ chance: 50, label: '½' })
+    expect(finalEvaluation('4k3/8/8/8/8/8/8/4KR2 w - - 0 1')).toBeNull()
+  })
+})
```

- [x] **Passo 4: ver os testes unitários falharem**

Comando: `npm test`
Esperado: FALHA com `finalEvaluation is not a function`. 78 passam e 1 falha.

- [x] **Passo 5: implementar a avaliação**

`src/analysis/winChance.ts`:

```diff
--- a/src/analysis/winChance.ts
+++ b/src/analysis/winChance.ts
@@ -1,3 +1,5 @@
+import { Chess } from 'chess.js'
+
 /** Avaliação do ponto de vista das brancas: centésimos de peão, ou lances até o mate. */
 export type Score = { kind: 'cp' | 'mate'; value: number }
 
@@ -15,3 +17,13 @@ export function scoreLabel({ kind, value }: Score): string {
   if (pawns === '0,0') return pawns
   return `${value < 0 ? '-' : '+'}${pawns}`
 }
+
+/** O que a barra mostra: chance de vitória das brancas e o texto. */
+export type Evaluation = { chance: number; label: string }
+
+/** Avaliação de uma posição encerrada, que o motor não consegue analisar. */
+export function finalEvaluation(fen: string): Evaluation | null {
+  const chess = new Chess(fen)
+  if (chess.isCheckmate()) return chess.turn() === 'b' ? { chance: 100, label: '1–0' } : { chance: 0, label: '0–1' }
+  return chess.isStalemate() || chess.isInsufficientMaterial() ? { chance: 50, label: '½' } : null
+}
```

`src/ui/usePreference.ts`:

```ts
import { useState } from 'react'

const key = (name: string) => `treino-xadrez:${name}`

/** Opção ligada ou desligada, guardada neste navegador. Funciona sem guardar quando o navegador bloqueia. */
export function usePreference(name: string, initial: boolean): [boolean, () => void] {
  const [value, setValue] = useState(() => read(name) ?? initial)
  const toggle = () => {
    setValue(!value)
    try {
      localStorage.setItem(key(name), String(!value))
    } catch {
      // Navegação privada ou armazenamento cheio: vale só até fechar a página.
    }
  }
  return [value, toggle]
}

function read(name: string): boolean | null {
  try {
    const stored = localStorage.getItem(key(name))
    return stored === null ? null : stored === 'true'
  } catch {
    return null
  }
}
```

`src/ui/useEvaluation.ts`:

```ts
import { useEffect, useState } from 'react'
import { finalEvaluation, scoreLabel, winChance, type Evaluation } from '../analysis/winChance'
import { engines } from '../engines'

const EVALUATION_MS = 400

/**
 * Avaliação da posição na tela. Mantém a anterior até a nova chegar, para a barra não piscar.
 * Deve ser chamado depois de useGame: assim o pedido do bot entra primeiro na fila do motor.
 */
export function useEvaluation(moves: string[], fen: string, enabled: boolean): Evaluation | null {
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)

  useEffect(() => {
    if (!enabled) return setEvaluation(null)
    const final = finalEvaluation(fen)
    if (final) return setEvaluation(final)
    const abort = new AbortController()
    engines.stockfish.analyse({ moves, movetimeMs: EVALUATION_MS }, abort.signal).then(
      ({ score }) => {
        if (!abort.signal.aborted) setEvaluation({ chance: winChance(score), label: scoreLabel(score) })
      },
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setEvaluation(null)
      },
    )
    return () => abort.abort()
  }, [moves.join(' '), enabled])

  return evaluation
}
```

- [x] **Passo 6: desenhar a barra**

`src/ui/EvaluationBar.tsx`:

```tsx
import type { Evaluation } from '../analysis/winChance'
import type { Color } from '../game/clock'

type EvaluationBarProps = { evaluation: Evaluation | null; orientation: Color }

/** A parte branca cresce com a vantagem das brancas e fica do lado delas no tabuleiro. */
export function EvaluationBar({ evaluation, orientation }: EvaluationBarProps) {
  const { chance, label } = evaluation ?? { chance: 50, label: '…' }
  const leader: Color = chance >= 50 ? 'w' : 'b'
  return (
    <div
      className={orientation === 'w' ? 'evaluation' : 'evaluation flipped'}
      role="img"
      aria-label={`Avaliação: ${evaluation ? label : 'calculando'}`}
    >
      <div className="white" style={{ height: `${chance}%` }} />
      {/* O número fica na ponta de quem está melhor. */}
      <span className={leader}>{label}</span>
    </div>
  )
}
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -4,10 +4,13 @@ import { opposite, type Color } from '../game/clock'
 import { fenAt, type GameSetup } from '../game/game'
 import { Avatar } from './Avatar'
 import { Board } from './Board'
+import { EvaluationBar } from './EvaluationBar'
 import { formatClock, resultLabel } from './labels'
 import { MoveList } from './MoveList'
+import { useEvaluation } from './useEvaluation'
 import { useGame } from './useGame'
 import { useHint } from './useHint'
+import { usePreference } from './usePreference'
 
 type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }
 
@@ -35,12 +38,19 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
   const result = resultLabel(game)
   const canMove = isLive && !result && !botThinking && !engineFailed
   const lastSan = game.moves.at(-1)?.san
-  const { hint, advance: advanceHint } = useHint(
-    game.moves.map((played) => played.uci),
-    canMove,
-  )
+  const fen = fenAt(game, ply)
+  const uciMoves = game.moves.map((played) => played.uci)
+  const { hint, advance: advanceHint } = useHint(uciMoves, canMove)
   const hintedMove = hint && 'best' in hint ? hint.best : undefined
 
+  const [showEvaluation, toggleEvaluation] = usePreference('avaliacao', false)
+  const evaluation = useEvaluation(uciMoves.slice(0, ply), fen, showEvaluation)
+  const isOver = game.result !== null
+  // Também marca a partida que volta a correr depois de desfazer o fim.
+  useEffect(() => {
+    if (showEvaluation) addAssist('evaluation')
+  }, [showEvaluation, isOver])
+
   const showHint = () => {
     addAssist('hint')
     advanceHint()
@@ -78,15 +88,18 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
     <main className="game">
       <section className="table">
         {player(opposite(orientation))}
-        <Board
-          fen={fenAt(game, ply)}
-          orientation={orientation}
-          movable={canMove ? setup.playerColor : null}
-          lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
-          hintSquare={hintedMove?.slice(0, 2)}
-          hintMove={hint?.stage === 'move' ? hintedMove : undefined}
-          onMove={move}
-        />
+        <div className="board-row">
+          {showEvaluation && <EvaluationBar evaluation={evaluation} orientation={orientation} />}
+          <Board
+            fen={fen}
+            orientation={orientation}
+            movable={canMove ? setup.playerColor : null}
+            lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
+            hintSquare={hintedMove?.slice(0, 2)}
+            hintMove={hint?.stage === 'move' ? hintedMove : undefined}
+            onMove={move}
+          />
+        </div>
         {player(orientation)}
       </section>
 
@@ -146,7 +159,10 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
               <button className="wide" onClick={() => setOrientation(opposite(orientation))}>
                 Girar
               </button>
-              <button className="wide" onClick={() => setConfirmingResign(true)} disabled={result !== null}>
+              <button onClick={toggleEvaluation} aria-pressed={showEvaluation}>
+                Avaliação
+              </button>
+              <button onClick={() => setConfirmingResign(true)} disabled={result !== null}>
                 Desistir
               </button>
             </>
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -47,6 +47,10 @@ button.primary {
   color: #1d2b10;
 }
 
+button[aria-pressed='true'] {
+  box-shadow: inset 0 0 0 2px var(--primary);
+}
+
 button.danger {
   background: var(--danger);
 }
@@ -261,8 +265,56 @@ button.danger {
   width: min(100%, calc(100dvh - 264px));
 }
 
+.board-row {
+  display: flex;
+}
+
+.evaluation {
+  position: relative;
+  display: flex;
+  flex: none;
+  flex-direction: column;
+  justify-content: flex-end;
+  width: 26px;
+  background: #403d39;
+}
+
+.evaluation.flipped {
+  justify-content: flex-start;
+}
+
+.evaluation .white {
+  background: #fff;
+}
+
+.evaluation span {
+  position: absolute;
+  inset: auto 0 4px;
+  color: #111;
+  font-size: 0.625rem;
+  font-weight: 700;
+  text-align: center;
+}
+
+.evaluation span.b {
+  color: #fff;
+}
+
+.evaluation:not(.flipped) span.b,
+.evaluation.flipped span.w {
+  inset: 4px 0 auto;
+}
+
+@media (prefers-reduced-motion: no-preference) {
+  .evaluation .white {
+    transition: height 0.3s;
+  }
+}
+
 .board {
   position: relative;
+  flex: 1;
+  min-width: 0;
   touch-action: none;
 }
 
@@ -349,8 +401,8 @@ button.danger {
 }
 
 .actions button {
-  padding: 0 4px;
-  font-size: 0.875rem;
+  padding: 0;
+  font-size: 0.8125rem;
 }
 
 .actions .wide {
@@ -379,13 +431,13 @@ button.danger {
   }
 
   .table {
-    width: min(100% - 344px, calc(100dvh - 128px));
+    width: min(100% - 364px, calc(100dvh - 128px));
   }
 
   .side {
     display: flex;
     flex-direction: column;
-    width: 320px;
+    width: 340px;
     height: 100%;
     border-radius: 8px;
   }
```

- [x] **Passo 7: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 79 testes unitários e 76 de navegador passam.

- [x] **Passo 8: commit**

```bash
git add src e2e
git commit -m "feat: barra de avaliação"
```

---

### Tarefa 5: sons

**Arquivos:**
- Criar: `src/ui/sound.ts`, `src/ui/useSound.ts`
- Modificar: `src/ui/GameScreen.tsx`
- Testar: `src/ui/sound.test.ts`, `e2e/game.spec.ts`

**Interfaces:**
- Consome: `GameState`, `usePreference` (tarefa 4).
- Produz: `soundFor(game): Sound | null`, `playSound(sound): void`, `useSound(game, enabled): void`, com `type Sound = 'move' | 'capture' | 'check' | 'end'`.

O som vem ligado. O navegador só libera o áudio depois de um toque na página, e o botão Jogar já conta como esse toque.

- [x] **Passo 1: escrever os testes de navegador**

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -240,3 +240,27 @@ test('a barra mostra o resultado do mate', async ({ page }) => {
   await expect(evaluation(page)).toHaveAccessibleName('Avaliação: 0–1')
   await expect(result(page)).not.toContainText('com ajuda') // ligada só depois do fim
 })
+
+test('toca som nos lances dos dois lados e fica guardado desligado', async ({ page }) => {
+  await page.addInitScript(() => {
+    const start = OscillatorNode.prototype.start
+    OscillatorNode.prototype.start = function (...args) {
+      document.documentElement.dataset.notes = String(Number(document.documentElement.dataset.notes ?? 0) + 1)
+      start.apply(this, args)
+    }
+  })
+  const notes = () => page.evaluate(() => Number(document.documentElement.dataset.notes ?? 0))
+  await start(page)
+  await tapMove(page, 'a2', 'a3')
+  await expect(moves(page)).toHaveCount(2)
+  await expect.poll(notes).toBe(2)
+  await page.getByRole('button', { name: 'Desfazer' }).click()
+  expect(await notes()).toBe(2)
+  await page.getByRole('button', { name: 'Som' }).click()
+  await page.reload()
+  await start(page)
+  await expect(page.getByRole('button', { name: 'Som' })).toHaveAttribute('aria-pressed', 'false')
+  await tapMove(page, 'a2', 'a3')
+  await expect(moves(page)).toHaveCount(2)
+  expect(await notes()).toBe(0)
+})
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 4 falham e 76 passam, porque ainda não há som. Este passo vem antes dos testes unitários porque `npm run e2e` confere os tipos ao compilar, e eles importam código que ainda não existe.

- [x] **Passo 3: escrever os testes unitários**

`src/ui/sound.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { newGame, playMove } from '../game/game'
import { soundFor } from './sound'

const after = (moves: string) =>
  moves
    .split(' ')
    .reduce((game, uci) => playMove(game, uci, 0), newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))

describe('soundFor', () => {
  it.each([
    ['e2e4', 'move'],
    ['e2e4 d7d5 e4d5', 'capture'],
    ['e2e4 f7f6 d1h5', 'check'],
    ['f2f3 e7e5 g2g4 d8h4', 'end'],
  ])('%s toca %s', (moves, sound) => expect(soundFor(after(moves))).toBe(sound))

  it('fica em silêncio antes do primeiro lance', () => {
    expect(soundFor(newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))).toBeNull()
  })
})
```

- [x] **Passo 4: ver os testes unitários falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './sound'`. Os outros 79 passam.

- [x] **Passo 5: implementar**

`src/ui/sound.ts`:

```ts
import type { GameState } from '../game/game'

export type Sound = 'move' | 'capture' | 'check' | 'end'

/** Som do último lance, ou do fim da partida. */
export function soundFor({ moves, result }: GameState): Sound | null {
  if (result) return 'end'
  const san = moves.at(-1)?.san
  if (!san) return null
  if (san.endsWith('+')) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}

/** Cada nota: frequência em Hz, início e duração em segundos. Os sons são gerados aqui, sem arquivos. */
const NOTES: Record<Sound, [frequency: number, start: number, duration: number][]> = {
  move: [[220, 0, 0.07]],
  capture: [[300, 0, 0.05], [160, 0.04, 0.09]],
  check: [[520, 0, 0.08], [700, 0.08, 0.12]],
  end: [[392, 0, 0.18], [494, 0.14, 0.18], [587, 0.28, 0.35]],
}

let context: AudioContext | null = null

export function playSound(sound: Sound): void {
  context ??= new AudioContext()
  // O navegador só libera o áudio depois de um toque na página.
  void context.resume()
  for (const [frequency, start, duration] of NOTES[sound]) {
    const startsAt = context.currentTime + start
    const oscillator = new OscillatorNode(context, { type: 'triangle', frequency })
    const volume = new GainNode(context, { gain: 0.25 })
    volume.gain.setValueAtTime(0.25, startsAt)
    volume.gain.exponentialRampToValueAtTime(0.001, startsAt + duration)
    oscillator.connect(volume).connect(context.destination)
    oscillator.start(startsAt)
    oscillator.stop(startsAt + duration)
  }
}
```

`src/ui/useSound.ts`:

```ts
import { useEffect, useRef } from 'react'
import type { GameState } from '../game/game'
import { playSound, soundFor } from './sound'

/** Toca a cada lance novo e no fim da partida. Desfazer não faz som. */
export function useSound(game: GameState, enabled: boolean) {
  const heard = useRef({ plies: 0, over: false })

  useEffect(() => {
    const { plies, over } = heard.current
    const now = { plies: game.moves.length, over: game.result !== null }
    heard.current = now
    const sound = now.plies > plies || (now.over && !over) ? soundFor(game) : null
    if (enabled && sound) playSound(sound)
  }, [game.moves.length, game.result, enabled])
}
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -11,6 +11,7 @@ import { useEvaluation } from './useEvaluation'
 import { useGame } from './useGame'
 import { useHint } from './useHint'
 import { usePreference } from './usePreference'
+import { useSound } from './useSound'
 
 type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }
 
@@ -45,6 +46,8 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
 
   const [showEvaluation, toggleEvaluation] = usePreference('avaliacao', false)
   const evaluation = useEvaluation(uciMoves.slice(0, ply), fen, showEvaluation)
+  const [soundOn, toggleSound] = usePreference('som', true)
+  useSound(game, soundOn)
   const isOver = game.result !== null
   // Também marca a partida que volta a correr depois de desfazer o fim.
   useEffect(() => {
@@ -156,12 +159,13 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
             </>
           ) : (
             <>
-              <button className="wide" onClick={() => setOrientation(opposite(orientation))}>
-                Girar
-              </button>
+              <button onClick={() => setOrientation(opposite(orientation))}>Girar</button>
               <button onClick={toggleEvaluation} aria-pressed={showEvaluation}>
                 Avaliação
               </button>
+              <button onClick={toggleSound} aria-pressed={soundOn}>
+                Som
+              </button>
               <button onClick={() => setConfirmingResign(true)} disabled={result !== null}>
                 Desistir
               </button>
```

- [x] **Passo 6: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 84 testes unitários e 80 de navegador passam.

- [x] **Passo 7: commit**

```bash
git add src e2e
git commit -m "feat: sons dos lances"
```

---

### Tarefa 6: documentação e verificação

**Arquivos:**
- Modificar: `README.md`

- [x] **Passo 1: atualizar o README**

`README.md`:

```diff
--- a/README.md
+++ b/README.md
@@ -4,6 +4,8 @@ Site para jogar xadrez contra bots no celular ou no computador. Sem conta e sem
 
 O rating de cada bot é aproximado e usa a escala de blitz do chess.com. Este projeto não tem ligação com o chess.com.
 
+Durante a partida você pode pedir dica, desfazer lances e ligar a barra de avaliação. A partida em que você usa uma dessas ajudas fica marcada "com ajuda".
+
 ## Rodar
 
 Requer Node 22 ou mais novo.
```

- [x] **Passo 2: verificar do zero**

Comando: `rm -rf node_modules dist public/engines && npm ci && npm run engines && npm test && npm run test:model && npm run e2e`
Esperado: 84 testes unitários, 2 com o modelo real e 80 de navegador passam.

- [x] **Passo 3: commit**

```bash
git add README.md
git commit -m "docs: ajudas da etapa 3 no README"
```

- [ ] **Passo 4: testar no celular**

Com `npm run phone`, jogue uma partida contra Karina e confira:

- os sons tocam nos seus lances e nos do bot (no iPhone, com o modo silencioso desligado);
- a dica destaca a peça e, no segundo toque, mostra a seta;
- desfazer volta à sua vez com o relógio certo;
- com a barra ligada, o número é legível e o bot não demora mais.

## Cobertura da especificação

| Seção | Nesta etapa | Depois |
|---|---|---|
| 4.2 Partida | Todas as ações: dica, desfazer, barra, girar, som e desistir | — |
| 5 Desfazer | Posição, relógios, cancelamento do bot e reabertura depois do fim | — |
| 5 Placar | Registro das ajudas e aviso "com ajuda" no resultado | Placar separado no histórico (etapa 4) |
| 6.1 Dica | Completa | — |
| 6.2 Barra de avaliação | Completa | — |
| 6.3 Análise | Chance de vitória | Profundidade 14, classificação e precisão (etapa 4) |
| 7.3 Preferências | Som e barra de avaliação | Última cor e último tempo (etapa 4) |
