# Etapa 4: análise e histórico — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** retomar partidas fechadas no meio, analisar lance a lance, rever o histórico com placar e exportar em PGN.

**Arquitetura:** as partidas e análises ficam no IndexedDB, atrás de um módulo pequeno em `src/storage/db.ts`. Cálculos de análise, placar, PGN e formato salvo são funções puras. `App` escolhe a tela pelo endereço depois do `#`, e cada tela lê os dados de que precisa.

**Tecnologias:** as das etapas anteriores. Nenhuma dependência nova.

**Especificação:** [2026-12-17-chess-pve-design.md](../specs/2026-12-17-chess-pve-design.md) · **Roteiro:** [2026-12-17-roteiro.md](2026-12-17-roteiro.md)

## Restrições globais

- Textos da interface em português do Brasil. Nomes das faixas em inglês.
- Licença do projeto: AGPL-3.0. Nenhum arquivo do chess.com.
- Site estático, sem servidor próprio. Nenhum dado sai do navegador.
- Um único worker do Stockfish, com pedidos em fila.
- Versões de dependências fixas, sem `^`. Node 22 ou mais novo.
- Durante a partida, no celular (375 × 667), tabuleiro e ações cabem na tela sem rolar.
- Botões e links de ação com pelo menos 44 px. Classificações usam ícone e texto, além da cor.

## Decisões

- **Endereços com `#`.** Funcionam em qualquer hospedagem estática. Com `/historico`, abrir o link direto daria erro 404 sem configurar o servidor.
- **O relógio para ao fechar.** A partida é gravada a cada lance, ao sair, ao esconder a aba e a cada 5 s com o relógio correndo. Ao reabrir, vale o tempo da última gravação. Se o navegador for encerrado sem aviso, você ganha no máximo cerca de 5 s.
- **Várias partidas abertas.** Começar outra partida não apaga a anterior. A tela inicial oferece a mais recente, e o histórico mostra todas.
- **Partida sem lances não é gravada.**
- **Placar só com o bot de verdade.** Partidas em que o Stockfish substituiu o Maia-3 ficam no histórico, marcadas, mas fora do placar.
- **A análise guarda avaliações, não classificações.** Elas são recalculadas ao abrir. Desfazer uma partida já analisada invalida a análise antiga.

## O que já foi medido

Este código foi testado em uma pasta temporária, em um Mac, antes de o plano ser escrito.

| Medida | Resultado |
|---|---|
| Analisar 40 lances de cada lado (81 posições) | 4,8 s no Chromium, 4,3 s no WebKit |
| Posição mais demorada | 225 ms |
| Pior caso possível, com o limite de 1 s por posição | cerca de 81 s, abaixo da meta de 90 s |
| Layout | 5 tamanhos, de 320 × 568 a 1440 × 900, sem rolagem lateral nem botão menor que 44 px |

Os testes também revelaram um defeito, já corrigido neste plano: recarregar a página logo após desistir perdia o resultado no Chromium. `transaction.commit()` grava sem esperar a resposta do banco.

**Ainda não medido:** o tempo da análise em um celular real (tarefa 6).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/ui/route.ts` | Endereços e tela atual |
| `src/ui/Nav.tsx` | Menu |
| `src/ui/GameRoute.tsx` | Abrir uma partida nova ou guardada e preparar o motor |
| `src/ui/NotFound.tsx` | Aviso de partida inexistente |
| `src/game/savedGame.ts` | Formato guardado e retomada |
| `src/storage/db.ts` | Ler e gravar no IndexedDB |
| `src/ui/useAutosave.ts` | Quando gravar |
| `src/ui/useSaved.ts` | Ler dados guardados em uma tela |
| `src/game/score.ts` | Placar contra um bot |
| `src/game/pgn.ts` | Exportar em PGN |
| `src/game/notation.ts` | Numerar uma sequência de lances |
| `src/ui/HistoryScreen.tsx` | Lista, filtro, exportação e exclusão |
| `src/analysis/review.ts` | Classificação e precisão |
| `src/analysis/analyseGame.ts` | Avaliar todas as posições |
| `src/ui/useAnalysis.ts` | Abrir a análise guardada ou calcular, com progresso e cancelamento |
| `src/ui/AnalysisScreen.tsx`, `AnalysisGraph.tsx`, `ClassMark.tsx` | Tela de análise |
| `src/ui/useViewedPly.ts` | Navegar pelos lances, na partida e na análise |

Os trechos em `diff` podem ser aplicados com `git apply`.

Em cada tarefa, os testes de navegador vêm antes dos unitários. `npm run e2e` confere os tipos ao compilar, e os unitários importam código que ainda não existe.

---

### Tarefa 1: endereços e menu

**Arquivos:**
- Criar: `src/ui/route.ts`, `src/ui/Nav.tsx`, `src/ui/GameRoute.tsx`, `src/game/savedGame.ts`, `e2e/helpers.ts`
- Modificar: `src/App.tsx`, `src/ui/useGame.ts`, `src/ui/GameScreen.tsx`, `src/styles.css`, `e2e/game.spec.ts`
- Testar: `src/ui/route.test.ts`, `src/game/savedGame.test.ts`, `e2e/menu.spec.ts`

**Interfaces:**
- Consome: `GameState`, `GameSetup`, `newGame`, `pauseGame`, `resumeGame`.
- Produz:
  - `paths.home`, `paths.history`, `paths.game(id)`, `paths.analysis(id)`, `parseRoute(hash): Route`, `navigate(path)`, `useRoute(): Route`
  - `type SavedGame = GameState & { id: string; version: 1; startedAt: number; savedAt: number }`
  - `createGame(setup, now, random?): SavedGame`, `restoreGame(saved): SavedGame`, `worthSaving(game): boolean`
  - `useGame(initial: GameState)`, que também retoma o relógio, e `GameScreen` com `initial: SavedGame`
  - `e2e/helpers.ts`, com as funções comuns aos testes de navegador

- [x] **Passo 1: guardar o plano**

```bash
git add docs
git commit -m "docs: plano da etapa 4"
```

- [x] **Passo 2: separar as funções comuns dos testes de navegador**

`e2e/game.spec.ts` já passa de 200 linhas, e esta etapa traz quatro assuntos novos. Cada um terá seu arquivo.

`e2e/helpers.ts`:

```ts
import type { Page } from '@playwright/test'

export const ENGINE = '**/engines/stockfish-19-lite-single.js'
export const MODEL = '**/engines/maia3-5m.fp16.onnx'

export const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
export const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
export const evaluation = (page: Page) => page.getByRole('img', { name: 'Avaliação' })
export const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')

// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
export const result = (page: Page) => page.getByRole('complementary').getByRole('status')

export async function start(page: Page, options: { bot?: string; color?: string; time?: string } = {}) {
  await page.goto('/')
  await page.getByText(options.bot ?? 'Karina', { exact: true }).click()
  await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
  await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

export async function tapMove(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Troca o motor por um roteiro de respostas, para testar posições específicas. */
export async function scriptEngine(page: Page, replies: string[]) {
  const body = `
    const replies = ${JSON.stringify(replies)}
    onmessage = ({ data }) => {
      if (data === 'uci') postMessage('uciok')
      if (data === 'isready') postMessage('readyok')
      if (data.startsWith('go')) postMessage('bestmove ' + replies.shift())
    }`
  await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
}
```

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -1,40 +1,5 @@
-import { expect, test, type Page } from '@playwright/test'
-
-const ENGINE = '**/engines/stockfish-19-lite-single.js'
-const MODEL = '**/engines/maia3-5m.fp16.onnx'
-
-const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
-const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
-const evaluation = (page: Page) => page.getByRole('img', { name: 'Avaliação' })
-const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')
-
-// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
-const result = (page: Page) => page.getByRole('complementary').getByRole('status')
-
-async function start(page: Page, options: { bot?: string; color?: string; time?: string } = {}) {
-  await page.goto('/')
-  await page.getByText(options.bot ?? 'Karina', { exact: true }).click()
-  await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
-  await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
-  await page.getByRole('button', { name: 'Jogar' }).click()
-}
-
-async function tapMove(page: Page, from: string, to: string) {
-  await square(page, from).click()
-  await square(page, to).click()
-}
-
-/** Troca o motor por um roteiro de respostas, para testar posições específicas. */
-async function scriptEngine(page: Page, replies: string[]) {
-  const body = `
-    const replies = ${JSON.stringify(replies)}
-    onmessage = ({ data }) => {
-      if (data === 'uci') postMessage('uciok')
-      if (data === 'isready') postMessage('readyok')
-      if (data.startsWith('go')) postMessage('bestmove ' + replies.shift())
-    }`
-  await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
-}
+import { expect, test } from '@playwright/test'
+import { arrow, ENGINE, evaluation, MODEL, moves, result, scriptEngine, square, start, tapMove } from './helpers'
 
 test('joga tocando nas casas e o Stockfish responde', async ({ page }) => {
   await start(page)
```

Comando: `npm run e2e`
Esperado: os mesmos 80 testes passam.

- [x] **Passo 3: escrever os testes de navegador**

`e2e/menu.spec.ts`:

```ts
import { expect, test } from '@playwright/test'
import { square, start } from './helpers'

test('sai da partida pelo menu e pela seta de voltar do celular', async ({ page }) => {
  await start(page)
  await expect(square(page, 'e2')).toBeVisible()
  const back = page.getByRole('link', { name: 'Voltar ao início' })
  const menu = page.getByRole('navigation', { name: 'Menu' })
  if (await back.isVisible()) await back.click()
  else await menu.getByRole('link', { name: 'Jogar' }).click()
  await expect(page.getByRole('heading', { name: 'Jogue contra um bot' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Jogar' })).toHaveAttribute('aria-current', 'page')
})

test('avisa quando o endereço é de uma partida que não existe', async ({ page }) => {
  await page.goto('/#/partida/naoexiste')
  await expect(page.getByRole('heading', { name: 'Não encontramos esta partida' })).toBeVisible()
  await page.getByRole('link', { name: 'Escolher um bot' }).click()
  await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible()
})
```

- [x] **Passo 4: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 8 falham e 80 passam, porque ainda não há menu nem endereço de partida.

- [x] **Passo 5: escrever os testes unitários**

`src/ui/route.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { parseRoute, paths } from './route'

describe('parseRoute', () => {
  it.each([
    ['', { name: 'home' }],
    [paths.home, { name: 'home' }],
    [paths.history, { name: 'history' }],
    [paths.game('abc1'), { name: 'game', id: 'abc1' }],
    [paths.analysis('abc1'), { name: 'analysis', id: 'abc1' }],
    ['#diagnostico', { name: 'diagnostics' }],
    ['#/partida/', { name: 'home' }],
    ['#/outra/coisa', { name: 'home' }],
  ])('%s', (hash, route) => expect(parseRoute(hash)).toEqual(route))
})
```

`src/game/savedGame.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { playMove, undo } from './game'
import { createGame, restoreGame, worthSaving } from './savedGame'

const start = () => createGame({ botId: 'ana', playerColor: 'w', timeControl: '5+0' }, 1_000, 0.5)

describe('partida guardada', () => {
  it('tem um id próprio', () => {
    expect(start().id).toMatch(/^\w{6}$/)
    expect(start().id).not.toBe(createGame(start(), 1_000, 0.6).id)
  })

  it('não conta o tempo em que ficou fechada', () => {
    const played = playMove(start(), 'e2e4', 2_000)
    const restored = restoreGame({ ...start(), ...played, savedAt: 12_000 })
    expect(restored.clock).toMatchObject({ w: 300_000, b: 290_000, running: null })
    expect(restored.id).toBe(start().id)
  })

  it('só guarda depois do primeiro lance', () => {
    expect(worthSaving(start())).toBe(false)
    expect(worthSaving({ ...start(), assists: ['evaluation'] })).toBe(false)
    const played = playMove(start(), 'e2e4', 0)
    expect(worthSaving(played)).toBe(true)
    expect(worthSaving(undo(played, 0))).toBe(true)
  })
})
```

- [x] **Passo 6: ver os testes unitários falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './route'` e `Cannot find module './savedGame'`. Os outros 84 passam.

- [x] **Passo 7: implementar endereços e formato da partida**

`src/ui/route.ts`:

```ts
import { useSyncExternalStore } from 'react'

export type Route =
  | { name: 'home' | 'history' | 'diagnostics' }
  | { name: 'game' | 'analysis'; id: string }

/**
 * Endereços depois do "#", que funcionam em qualquer hospedagem estática.
 * Com endereços comuns, abrir "/historico" direto daria erro 404 sem configurar o servidor.
 */
export const paths = {
  home: '#/',
  history: '#/historico',
  game: (id: string) => `#/partida/${id}`,
  analysis: (id: string) => `#/analise/${id}`,
}

export function parseRoute(hash: string): Route {
  if (hash === '#diagnostico') return { name: 'diagnostics' }
  if (hash === paths.history) return { name: 'history' }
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
```

`src/game/savedGame.ts`:

```ts
import { newGame, pauseGame, type GameSetup, type GameState } from './game'

/** Partida com o que é preciso para guardar e reencontrar. */
export type SavedGame = GameState & {
  id: string
  /** Versão do formato, para converter partidas antigas se ele mudar. */
  version: 1
  startedAt: number
  savedAt: number
}

export function createGame(setup: GameSetup, now: number, random = Math.random()): SavedGame {
  const suffix = Math.floor(random * 36 ** 4).toString(36).padStart(4, '0')
  return { ...newGame(setup), id: now.toString(36) + suffix, version: 1, startedAt: now, savedAt: now }
}

/** Partida que volta do armazenamento: o tempo em que ela ficou fechada não conta. */
export const restoreGame = (saved: SavedGame): SavedGame => ({ ...saved, ...pauseGame(saved, saved.savedAt) })

/** Partida sem lances não é guardada, a não ser que eles tenham sido desfeitos. */
export const worthSaving = (game: GameState): boolean => game.moves.length > 0 || game.assists.includes('undo')
```

- [x] **Passo 8: ligar as telas**

`src/ui/Nav.tsx`:

```tsx
import { paths, type Route } from './route'

const LINKS = [{ name: 'home', href: paths.home, icon: '♞', label: 'Jogar' }]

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
```

`src/ui/GameRoute.tsx`:

```tsx
import { useState } from 'react'
import { botById } from '../bots/catalog'
import { engines } from '../engines'
import type { GameSetup } from '../game/game'
import type { SavedGame } from '../game/savedGame'
import { GameScreen } from './GameScreen'
import { LoadingScreen } from './LoadingScreen'
import { navigate, paths } from './route'

type GameRouteProps = { initial: SavedGame; onStart: (setup: GameSetup) => void }

/** Prepara o motor do bot antes de abrir a partida. */
export function GameRoute({ initial, onStart }: GameRouteProps) {
  const [game, setGame] = useState(initial)
  const [maiaReady, setMaiaReady] = useState(engines.maia.ready)
  const bot = botById(game.botId)
  const exit = () => navigate(paths.home)

  if (bot.engine.kind === 'maia' && !game.stockfishFallback && !game.result && !maiaReady) {
    return (
      <LoadingScreen
        bot={bot}
        onReady={() => setMaiaReady(true)}
        onUseStockfish={() => setGame({ ...game, stockfishFallback: true })}
        onExit={exit}
      />
    )
  }

  return <GameScreen initial={game} onRematch={() => onStart(game)} onExit={exit} />
}
```

`src/App.tsx`:

```tsx
import { useState } from 'react'
import type { GameSetup } from './game/game'
import { createGame, type SavedGame } from './game/savedGame'
import { Diagnostics } from './ui/Diagnostics'
import { GameRoute } from './ui/GameRoute'
import { Nav } from './ui/Nav'
import { navigate, paths, useRoute } from './ui/route'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const route = useRoute()
  const [started, setStarted] = useState<SavedGame | null>(null)

  if (typeof WebAssembly === 'undefined') {
    return (
      <main className="notice">
        <h1>Seu navegador não é compatível</h1>
        <p>Os bots precisam de WebAssembly. Atualize o navegador ou use uma versão recente de Chrome, Firefox ou Safari.</p>
      </main>
    )
  }

  const start = ({ botId, playerColor, timeControl, stockfishFallback }: GameSetup) => {
    const game = createGame({ botId, playerColor, timeControl, stockfishFallback }, Date.now())
    setStarted(game)
    navigate(paths.game(game.id))
  }

  const screen = () => {
    switch (route.name) {
      case 'diagnostics':
        return <Diagnostics />
      case 'game':
        if (started?.id === route.id) return <GameRoute key={route.id} initial={started} onStart={start} />
        return <NotFound />
      case 'home':
        return <SetupScreen onStart={start} />
      default:
        return <NotFound />
    }
  }

  return (
    <div className="app">
      <Nav current={route.name} />
      {screen()}
    </div>
  )
}

function NotFound() {
  return (
    <main className="notice">
      <h1>Não encontramos esta partida</h1>
      <p>Ela pode ter sido apagada ou jogada em outro navegador.</p>
      <a href={paths.home}>Escolher um bot</a>
    </main>
  )
}
```

`src/ui/useGame.ts`:

```diff
--- a/src/ui/useGame.ts
+++ b/src/ui/useGame.ts
@@ -5,7 +5,6 @@ import { opposite, remaining, type Color } from '../game/clock'
 import {
   checkFlag,
   currentFen,
-  newGame,
   pauseGame,
   playMove,
   resign,
@@ -15,7 +14,6 @@ import {
   undoPly,
   withAssist,
   type Assist,
-  type GameSetup,
   type GameState,
 } from '../game/game'
 
@@ -36,8 +34,8 @@ async function botMove(game: GameState, signal: AbortSignal): Promise<string> {
   return reply.move
 }
 
-export function useGame(setup: GameSetup) {
-  const [game, setGame] = useState(() => newGame(setup))
+export function useGame(initial: GameState) {
+  const [game, setGame] = useState(() => resumeGame(initial, Date.now()))
   const [engineFailed, setEngineFailed] = useState(false)
   const [now, setNow] = useState(() => Date.now())
 
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -1,27 +1,29 @@
 import { useEffect, useState, type ReactNode } from 'react'
 import { botById, ratingLabel } from '../bots/catalog'
 import { opposite, type Color } from '../game/clock'
-import { fenAt, type GameSetup } from '../game/game'
+import { fenAt } from '../game/game'
+import type { SavedGame } from '../game/savedGame'
 import { Avatar } from './Avatar'
 import { Board } from './Board'
 import { EvaluationBar } from './EvaluationBar'
 import { formatClock, resultLabel } from './labels'
 import { MoveList } from './MoveList'
+import { paths } from './route'
 import { useEvaluation } from './useEvaluation'
 import { useGame } from './useGame'
 import { useHint } from './useHint'
 import { usePreference } from './usePreference'
 import { useSound } from './useSound'
 
-type GameScreenProps = { setup: GameSetup; onRematch: () => void; onExit: () => void }
+type GameScreenProps = { initial: SavedGame; onRematch: () => void; onExit: () => void }
 
-export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
-  const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(setup)
-  const [orientation, setOrientation] = useState<Color>(setup.playerColor)
+export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
+  const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(initial)
+  const [orientation, setOrientation] = useState<Color>(initial.playerColor)
   const [viewedPly, setViewedPly] = useState<number | null>(null)
   const [confirmingResign, setConfirmingResign] = useState(false)
 
-  const bot = botById(setup.botId)
+  const bot = botById(initial.botId)
   const lastPly = game.moves.length
   const ply = viewedPly ?? lastPly
   const isLive = ply === lastPly
@@ -66,16 +68,21 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
   }
 
   const player = (color: Color): ReactNode => {
-    const isBot = color !== setup.playerColor
+    const isBot = color !== initial.playerColor
     const time = timeLeft(color)
     return (
       <div className="player">
+        {color !== orientation && (
+          <a className="back" href={paths.home} aria-label="Voltar ao início">
+            ←
+          </a>
+        )}
         {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
         <span className="name">
           <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && (
             <small>
               {ratingLabel(bot)}
-              {setup.stockfishFallback && ' · Stockfish'}
+              {initial.stockfishFallback && ' · Stockfish'}
             </small>
           )}
           {isBot && botThinking && <small>pensando…</small>}
@@ -96,7 +103,7 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
           <Board
             fen={fen}
             orientation={orientation}
-            movable={canMove ? setup.playerColor : null}
+            movable={canMove ? initial.playerColor : null}
             lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
             hintSquare={hintedMove?.slice(0, 2)}
             hintMove={hint?.stage === 'move' ? hintedMove : undefined}
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -88,11 +88,91 @@ button.danger {
 
 .notice,
 .setup {
+  width: 100%;
   max-width: 760px;
   margin: 0 auto;
   padding: 16px;
 }
 
+/* Menu: barra no topo no celular, coluna no computador */
+.nav {
+  display: flex;
+  gap: 4px;
+  padding: 4px 8px;
+  background: var(--panel);
+}
+
+.nav a {
+  display: flex;
+  align-items: center;
+  gap: 8px;
+  min-height: 44px;
+  padding: 0 12px;
+  border-radius: 6px;
+  color: var(--text);
+  font-weight: 600;
+  text-decoration: none;
+}
+
+.nav [aria-current] {
+  background: var(--button);
+}
+
+/* Na partida, o celular usa a seta ao lado do bot, para sobrar altura para o tabuleiro. */
+.nav.in-game {
+  display: none;
+}
+
+.notice a {
+  color: var(--primary);
+}
+
+.back {
+  display: grid;
+  place-items: center;
+  width: 44px;
+  height: 44px;
+  margin: 0 -8px;
+  color: var(--text);
+  font-size: 1.25rem;
+  text-decoration: none;
+}
+
+@media (min-width: 1024px) {
+  .app {
+    display: grid;
+    grid-template-columns: 88px minmax(0, 1fr);
+  }
+
+  .nav,
+  .nav.in-game {
+    position: sticky;
+    top: 0;
+    display: flex;
+    flex-direction: column;
+    height: 100dvh;
+    padding: 8px 4px;
+  }
+
+  .nav a {
+    flex-direction: column;
+    justify-content: center;
+    gap: 2px;
+    min-height: 64px;
+    padding: 0;
+    font-size: 0.8125rem;
+  }
+
+  .nav span {
+    font-size: 1.5rem;
+    line-height: 1;
+  }
+
+  .back {
+    display: none;
+  }
+}
+
 /* Escolha do bot */
 .setup h1 {
   margin: 8px 0 12px;
```

- [x] **Passo 9: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 95 testes unitários e 88 de navegador passam.

- [x] **Passo 10: commit**

```bash
git add src e2e
git commit -m "feat: endereços e menu"
```

---

### Tarefa 2: guardar e retomar a partida

**Arquivos:**
- Criar: `src/storage/db.ts`, `src/ui/useAutosave.ts`, `src/ui/useSaved.ts`, `src/ui/NotFound.tsx`
- Modificar: `src/App.tsx`, `src/ui/GameRoute.tsx`, `src/ui/GameScreen.tsx`, `src/ui/SetupScreen.tsx`, `src/ui/useSound.ts`, `src/styles.css`, `e2e/helpers.ts`, `e2e/game.spec.ts`
- Testar: `e2e/storage.spec.ts`

**Interfaces:**
- Consome: `SavedGame`, `restoreGame`, `worthSaving`, `paths` (tarefa 1).
- Produz:
  - `saveGame(game): Promise<void>`, `getGame(id): Promise<SavedGame | undefined>`, `listGames(): Promise<SavedGame[]>`, da mais recente para a mais antiga
  - banco `treino-xadrez`, versão 1, com as coleções `games` (chave `id`) e `analyses` (chave `gameId`)
  - `useAutosave(initial: SavedGame, game: GameState): boolean`, true quando não foi possível gravar
  - `useSaved(read, key): T | null | undefined`

O módulo do banco é testado em navegadores de verdade, e não com uma imitação do IndexedDB em Node. Os defeitos que importam aqui, como gravar com a página fechando, só aparecem neles.

- [x] **Passo 1: escrever os testes**

`e2e/helpers.ts`:

```diff
--- a/e2e/helpers.ts
+++ b/e2e/helpers.ts
@@ -35,3 +35,15 @@ export async function scriptEngine(page: Page, replies: string[]) {
     }`
   await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
 }
+
+/** Conta as notas tocadas desde que a página abriu. */
+export async function countNotes(page: Page): Promise<() => Promise<number>> {
+  await page.addInitScript(() => {
+    const start = OscillatorNode.prototype.start
+    OscillatorNode.prototype.start = function (...args) {
+      document.documentElement.dataset.notes = String(Number(document.documentElement.dataset.notes ?? 0) + 1)
+      start.apply(this, args)
+    }
+  })
+  return () => page.evaluate(() => Number(document.documentElement.dataset.notes ?? 0))
+}
```

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -1,5 +1,5 @@
 import { expect, test } from '@playwright/test'
-import { arrow, ENGINE, evaluation, MODEL, moves, result, scriptEngine, square, start, tapMove } from './helpers'
+import { arrow, countNotes, ENGINE, evaluation, MODEL, moves, result, scriptEngine, square, start, tapMove } from './helpers'
 
 test('joga tocando nas casas e o Stockfish responde', async ({ page }) => {
   await start(page)
@@ -207,14 +207,7 @@ test('a barra mostra o resultado do mate', async ({ page }) => {
 })
 
 test('toca som nos lances dos dois lados e fica guardado desligado', async ({ page }) => {
-  await page.addInitScript(() => {
-    const start = OscillatorNode.prototype.start
-    OscillatorNode.prototype.start = function (...args) {
-      document.documentElement.dataset.notes = String(Number(document.documentElement.dataset.notes ?? 0) + 1)
-      start.apply(this, args)
-    }
-  })
-  const notes = () => page.evaluate(() => Number(document.documentElement.dataset.notes ?? 0))
+  const notes = await countNotes(page)
   await start(page)
   await tapMove(page, 'a2', 'a3')
   await expect(moves(page)).toHaveCount(2)
```

`e2e/storage.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'
import { countNotes, moves, result, start, tapMove } from './helpers'

/** Relógio do jogador, em segundos. */
async function secondsLeft(page: Page): Promise<number> {
  const [minutes, seconds] = (await page.locator('.clock').last().innerText()).split(':').map(Number)
  return minutes * 60 + seconds
}

test('continua a partida depois de recarregar a página', async ({ page }) => {
  const notes = await countNotes(page)
  await start(page, { time: '5 min' })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.reload()
  await expect(moves(page)).toHaveCount(2)
  expect(await notes()).toBe(0) // reabrir não repete o som do último lance
  await tapMove(page, 'h2', 'h3')
  await expect(moves(page)).toHaveCount(4)
})

test('o relógio para enquanto a partida está fechada', async ({ page }) => {
  await start(page, { time: '5 min' })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  const before = await secondsLeft(page)
  await page.goto('/#/')
  await page.waitForTimeout(6_000)
  await page.getByRole('link', { name: 'Continuar partida' }).click()
  await expect(moves(page)).toHaveCount(2)
  expect(before - (await secondsLeft(page))).toBeLessThan(5)
})

test('sem lances, não há partida para continuar', async ({ page }) => {
  await start(page)
  await page.goto('/#/')
  await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continuar partida' })).toHaveCount(0)
})

test('avisa quando o navegador não deixa guardar, e a partida segue', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('bloqueado', 'SecurityError')
    }
  })
  await start(page)
  await tapMove(page, 'a2', 'a3')
  await expect(page.getByText('O navegador não deixou guardar esta partida')).toBeVisible()
  await expect(moves(page)).toHaveCount(2)
})

test('guarda o resultado mesmo quando a página recarrega na hora', async ({ page }) => {
  await start(page)
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.reload()
  await expect(result(page)).toContainText('Você perdeu por desistência')
})
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm run e2e`
Esperado: 16 falham e 92 passam. O teste "sem lances, não há partida para continuar" já passa, porque nada é guardado ainda.

- [x] **Passo 3: implementar o armazenamento**

`src/storage/db.ts`:

```ts
import type { SavedGame } from '../game/savedGame'

const NAME = 'treino-xadrez'
const VERSION = 1

const STORES = ['games', 'analyses'] as const

type Action<T> = (store: (name: (typeof STORES)[number]) => IDBObjectStore) => IDBRequest<T>

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('games', { keyPath: 'id' })
      request.result.createObjectStore('analyses', { keyPath: 'gameId' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onclose = forget
      // Outra aba abriu uma versão mais nova do site e precisa atualizar o banco.
      db.onversionchange = () => (db.close(), forget())
      resolve(db)
    }
  }).catch((error) => {
    forget()
    throw error
  })
  return opening
}

function forget(): void {
  opening = null
}

/** Executa uma operação e só responde quando ela estiver gravada. */
async function run<T>(mode: IDBTransactionMode, action: Action<T>): Promise<T> {
  const start = async () => (await open()).transaction(STORES, mode)
  // O iOS pode encerrar a conexão com a aba em segundo plano. Nesse caso, abre outra.
  const transaction = await start().catch(() => (forget(), start()))
  return new Promise<T>((resolve, reject) => {
    const request = action((name) => transaction.objectStore(name))
    // Grava já, sem esperar a resposta: a página pode estar fechando.
    transaction.commit()
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function saveGame(game: SavedGame): Promise<void> {
  await run('readwrite', (store) => store('games').put(game))
}

export const getGame = (id: string): Promise<SavedGame | undefined> =>
  run('readonly', (store) => store('games').get(id))

/** Da mais recente para a mais antiga. */
export async function listGames(): Promise<SavedGame[]> {
  const games: SavedGame[] = await run('readonly', (store) => store('games').getAll())
  return games.sort((a, b) => b.startedAt - a.startedAt)
}
```

`src/ui/useAutosave.ts`:

```ts
import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game/game'
import { worthSaving, type SavedGame } from '../game/savedGame'
import { saveGame } from '../storage/db'

const CLOCK_SAVE_MS = 5_000

/**
 * Guarda a partida a cada mudança e devolve true quando o navegador não deixa.
 * Com o relógio correndo, guarda também de tempos em tempos: se o navegador fechar sem avisar, perdem-se só segundos.
 */
export function useAutosave({ id, version, startedAt }: SavedGame, game: GameState): boolean {
  const [failed, setFailed] = useState(false)
  const latest = useRef(game)
  latest.current = game

  const save = () => {
    if (!worthSaving(latest.current)) return
    saveGame({ ...latest.current, id, version, startedAt, savedAt: Date.now() }).then(
      () => setFailed(false),
      (error) => {
        console.error(error)
        setFailed(true)
      },
    )
  }

  useEffect(save, [game.moves, game.result, game.assists])

  const clockRunning = game.clock?.running != null
  useEffect(() => {
    if (!clockRunning) return
    const timer = setInterval(save, CLOCK_SAVE_MS)
    return () => clearInterval(timer)
  }, [clockRunning])

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [])

  return failed
}
```

`src/ui/useSaved.ts`:

```ts
import { useEffect, useState } from 'react'

/** Lê dados guardados. Devolve undefined enquanto carrega e null quando não existem ou não podem ser lidos. */
export function useSaved<T>(read: () => Promise<T | undefined>, key: string): T | null | undefined {
  const [saved, setSaved] = useState<{ key: string; value: T | null }>()

  useEffect(() => {
    let active = true
    const finish = (value: T | null) => active && setSaved({ key, value })
    read().then(
      (value) => finish(value ?? null),
      (error) => {
        console.error(error)
        finish(null)
      },
    )
    return () => {
      active = false
    }
  }, [key])

  return saved?.key === key ? saved.value : undefined
}
```

- [x] **Passo 4: retomar a partida nas telas**

`src/ui/NotFound.tsx`:

```tsx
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
```

`src/ui/GameRoute.tsx`:

```tsx
import { useState } from 'react'
import { botById } from '../bots/catalog'
import { engines } from '../engines'
import type { GameSetup } from '../game/game'
import { restoreGame, type SavedGame } from '../game/savedGame'
import { getGame } from '../storage/db'
import { GameScreen } from './GameScreen'
import { LoadingScreen } from './LoadingScreen'
import { NotFound } from './NotFound'
import { navigate, paths } from './route'
import { useSaved } from './useSaved'

type GameRouteProps = {
  id: string
  /** Partida recém-criada, que só é guardada depois do primeiro lance. */
  started: SavedGame | null
  onStart: (setup: GameSetup) => void
}

export function GameRoute({ id, started, onStart }: GameRouteProps) {
  const saved = useSaved(() => getGame(id), id)
  if (saved === undefined) return <main />
  const game = saved ?? (started?.id === id ? started : null)
  return game ? <PreparedGame key={id} initial={restoreGame(game)} onStart={onStart} /> : <NotFound />
}

/** Prepara o motor do bot antes de abrir a partida. O relógio só volta a correr depois disso. */
function PreparedGame({ initial, onStart }: { initial: SavedGame; onStart: (setup: GameSetup) => void }) {
  const [game, setGame] = useState(initial)
  const [maiaReady, setMaiaReady] = useState(engines.maia.ready)
  const bot = botById(game.botId)
  const exit = () => navigate(paths.home)

  if (bot.engine.kind === 'maia' && !game.stockfishFallback && !game.result && !maiaReady) {
    return (
      <LoadingScreen
        bot={bot}
        onReady={() => setMaiaReady(true)}
        onUseStockfish={() => setGame({ ...game, stockfishFallback: true })}
        onExit={exit}
      />
    )
  }

  return <GameScreen initial={game} onRematch={() => onStart(game)} onExit={exit} />
}
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -4,6 +4,7 @@ import { createGame, type SavedGame } from './game/savedGame'
 import { Diagnostics } from './ui/Diagnostics'
 import { GameRoute } from './ui/GameRoute'
 import { Nav } from './ui/Nav'
+import { NotFound } from './ui/NotFound'
 import { navigate, paths, useRoute } from './ui/route'
 import { SetupScreen } from './ui/SetupScreen'
 
@@ -31,8 +32,7 @@ export function App() {
       case 'diagnostics':
         return <Diagnostics />
       case 'game':
-        if (started?.id === route.id) return <GameRoute key={route.id} initial={started} onStart={start} />
-        return <NotFound />
+        return <GameRoute id={route.id} started={started} onStart={start} />
       case 'home':
         return <SetupScreen onStart={start} />
       default:
@@ -47,13 +47,3 @@ export function App() {
     </div>
   )
 }
-
-function NotFound() {
-  return (
-    <main className="notice">
-      <h1>Não encontramos esta partida</h1>
-      <p>Ela pode ter sido apagada ou jogada em outro navegador.</p>
-      <a href={paths.home}>Escolher um bot</a>
-    </main>
-  )
-}
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -9,6 +9,7 @@ import { EvaluationBar } from './EvaluationBar'
 import { formatClock, resultLabel } from './labels'
 import { MoveList } from './MoveList'
 import { paths } from './route'
+import { useAutosave } from './useAutosave'
 import { useEvaluation } from './useEvaluation'
 import { useGame } from './useGame'
 import { useHint } from './useHint'
@@ -19,6 +20,7 @@ type GameScreenProps = { initial: SavedGame; onRematch: () => void; onExit: () =
 
 export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
   const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(initial)
+  const saveFailed = useAutosave(initial, game)
   const [orientation, setOrientation] = useState<Color>(initial.playerColor)
   const [viewedPly, setViewedPly] = useState<number | null>(null)
   const [confirmingResign, setConfirmingResign] = useState(false)
@@ -125,6 +127,7 @@ export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
             </button>
           </div>
         )}
+        {saveFailed && <p className="status">O navegador não deixou guardar esta partida. Ela some ao fechar a página.</p>}
         {result && (
           <div className="status" role="status">
             <p>
```

`src/ui/SetupScreen.tsx`:

```diff
--- a/src/ui/SetupScreen.tsx
+++ b/src/ui/SetupScreen.tsx
@@ -1,7 +1,11 @@
 import { useState } from 'react'
 import { botById, BOTS, ratingLabel, TIERS, type BotTier } from '../bots/catalog'
-import { TIME_CONTROLS, type GameSetup, type TimeControlId } from '../game/game'
+import { TIME_CONTROLS, turn, type GameSetup, type TimeControlId } from '../game/game'
+import type { SavedGame } from '../game/savedGame'
+import { listGames } from '../storage/db'
 import { Avatar } from './Avatar'
+import { paths } from './route'
+import { useSaved } from './useSaved'
 
 type ColorChoice = 'w' | 'b' | 'random'
 
@@ -21,6 +25,8 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
   const [color, setColor] = useState<ColorChoice>('w')
   const [timeControl, setTimeControl] = useState<TimeControlId>('none')
   const selected = botById(botId)
+  const games = useSaved(listGames, 'games')
+  const unfinished = games?.find((game) => !game.result)
 
   const start = () => {
     const playerColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
@@ -29,6 +35,7 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
 
   return (
     <main className="setup">
+      {unfinished && <ContinueGame game={unfinished} />}
       <h1>Jogue contra um bot</h1>
       <section className="selected panel" aria-live="polite">
         <Avatar bot={selected} />
@@ -72,6 +79,22 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
   )
 }
 
+function ContinueGame({ game }: { game: SavedGame }) {
+  const bot = botById(game.botId)
+  const yourTurn = turn(game) === game.playerColor
+  return (
+    <a className="continue" href={paths.game(game.id)}>
+      <Avatar bot={bot} />
+      <span>
+        <strong>Continuar partida</strong>
+        <small>
+          contra {bot.name}, {yourTurn ? 'sua vez' : `vez de ${bot.name}`}
+        </small>
+      </span>
+    </a>
+  )
+}
+
 type ChoiceProps<T extends string> = {
   legend: string
   name: string
```

`src/ui/useSound.ts`:

```diff
--- a/src/ui/useSound.ts
+++ b/src/ui/useSound.ts
@@ -2,9 +2,9 @@ import { useEffect, useRef } from 'react'
 import type { GameState } from '../game/game'
 import { playSound, soundFor } from './sound'
 
-/** Toca a cada lance novo e no fim da partida. Desfazer não faz som. */
+/** Toca a cada lance novo e no fim da partida. Desfazer e reabrir uma partida não fazem som. */
 export function useSound(game: GameState, enabled: boolean) {
-  const heard = useRef({ plies: 0, over: false })
+  const heard = useRef({ plies: game.moves.length, over: game.result !== null })
 
   useEffect(() => {
     const { plies, over } = heard.current
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -179,6 +179,22 @@ button.danger {
   font-size: 1.5rem;
 }
 
+.continue {
+  display: flex;
+  align-items: center;
+  gap: 12px;
+  padding: 10px 12px;
+  border-radius: 8px;
+  background: var(--primary);
+  color: #1d2b10;
+  text-decoration: none;
+}
+
+.continue small {
+  display: block;
+  color: inherit;
+}
+
 .setup .panel {
   margin: 0 0 12px;
   padding: 12px;
```

- [x] **Passo 5: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 95 testes unitários e 108 de navegador passam.

- [x] **Passo 6: commit**

```bash
git add src e2e
git commit -m "feat: partidas guardadas e retomadas"
```

---

### Tarefa 3: histórico, placar e PGN

**Arquivos:**
- Criar: `src/game/score.ts`, `src/game/pgn.ts`, `src/ui/HistoryScreen.tsx`
- Modificar: `src/storage/db.ts`, `src/ui/usePreference.ts`, `src/ui/Nav.tsx`, `src/App.tsx`, `src/ui/SetupScreen.tsx`, `src/styles.css`
- Testar: `src/game/score.test.ts`, `src/game/pgn.test.ts`, `e2e/history.spec.ts`

**Interfaces:**
- Consome: `listGames`, `useSaved` (tarefa 2), `resultLabel`.
- Produz:
  - `type Tally = { wins: number; draws: number; losses: number }` e `scoreAgainst(games, botId): { clean: Tally; assisted: Tally }`
  - `toPgn(game: SavedGame, bot: { name: string; rating: number | null }): string`
  - `deleteGame(id)` e `deleteAllGames()`, que apagam também as análises
  - `useChoice(name, options, initial): [T, (value: T) => void]`

- [x] **Passo 1: escrever os testes de navegador**

`e2e/history.spec.ts`:

```ts
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { moves, result, start, tapMove } from './helpers'

/** Joga e perde rápido: um lance e desistência. */
async function resignQuickly(page: Page, bot: string) {
  await start(page, { bot })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('Você perdeu')
}

test('o histórico filtra por bot, exporta e apaga com confirmação', async ({ page }) => {
  await resignQuickly(page, 'Karina')
  await resignQuickly(page, 'Titã')
  await page.goto('/#/historico')
  const items = page.getByRole('main').getByRole('listitem')
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('Titã') // a mais recente primeiro
  await expect(items.first()).toContainText('Você perdeu por desistência')

  await page.getByLabel('Bot').selectOption('Karina')
  await expect(items).toHaveCount(1)
  const download = page.waitForEvent('download')
  await items.getByRole('button', { name: 'PGN' }).click()
  const pgn = await readFile(await (await download).path(), 'utf8')
  expect(pgn).toContain('[Black "Karina (bot)"]')
  expect(pgn).toMatch(/1\. a3 \S+ 0-1/)

  await items.getByRole('button', { name: 'Apagar' }).click()
  await items.getByRole('button', { name: 'Voltar' }).click()
  await expect(items).toHaveCount(1)
  await items.getByRole('button', { name: 'Apagar' }).click()
  await items.getByRole('button', { name: 'Confirmar' }).click()
  await expect(items).toHaveCount(1)
  await expect(items).toContainText('Titã') // o filtro de Karina deixou de existir

  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  await page.getByRole('button', { name: 'Apagar 1 partida' }).click()
  await expect(page.getByText('Suas partidas aparecem aqui')).toBeVisible()
})

test('a escolha mostra o placar e lembra cor e tempo', async ({ page }) => {
  await resignQuickly(page, 'Karina')
  await start(page, { bot: 'Ana', color: 'Pretas', time: '10 min' })
  await page.goto('/#/')
  await expect(page.getByRole('radio', { name: 'Pretas' })).toBeChecked()
  await expect(page.getByRole('radio', { name: '10 min' })).toBeChecked()
  await expect(page.getByText('Vocês ainda não jogaram.')).toBeVisible()
  await page.getByText('Karina', { exact: true }).click()
  await expect(page.getByText('Placar: 0 vitórias, 0 empates, 1 derrota.')).toBeVisible()
})
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 8 falham e 108 passam, porque ainda não há histórico nem placar.

- [x] **Passo 3: escrever os testes unitários**

`src/game/score.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { newGame, type GameState } from './game'
import { scoreAgainst } from './score'

const game = (changes: Partial<GameState>): GameState => ({
  ...newGame({ botId: 'ana', playerColor: 'b', timeControl: 'none' }),
  ...changes,
})
const won = { winner: 'b', reason: 'checkmate' } as const
const lost = { winner: 'w', reason: 'timeout' } as const
const drawn = { winner: null, reason: 'stalemate' } as const

describe('scoreAgainst', () => {
  it('separa as partidas com ajuda', () => {
    const games = [
      game({ result: won }),
      game({ result: lost }),
      game({ result: drawn }),
      game({ result: won, assists: ['hint'] }),
    ]
    expect(scoreAgainst(games, 'ana')).toEqual({
      clean: { wins: 1, draws: 1, losses: 1 },
      assisted: { wins: 1, draws: 0, losses: 0 },
    })
  })

  it('ignora outros bots, partidas abertas e as jogadas com o Stockfish de emergência', () => {
    const games = [game({}), game({ botId: 'nina', result: won }), game({ result: won, stockfishFallback: true })]
    const empty = { wins: 0, draws: 0, losses: 0 }
    expect(scoreAgainst(games, 'ana')).toEqual({ clean: empty, assisted: empty })
  })
})
```

`src/game/pgn.test.ts`:

```ts
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { playMove, resign } from './game'
import { toPgn } from './pgn'
import { createGame, type SavedGame } from './savedGame'

const startedAt = new Date(2026, 0, 5, 23, 30).getTime()
const ana = { name: 'Ana', rating: 1000 }

function played(moves: string, playerColor: 'w' | 'b' = 'w'): SavedGame {
  const game = createGame({ botId: 'ana', playerColor, timeControl: '15+10' }, startedAt)
  return moves.split(' ').reduce<SavedGame>((current, uci) => ({ ...current, ...playMove(current, uci, startedAt) }), game)
}

describe('toPgn', () => {
  it('traz os dados da partida e volta a abrir com os mesmos lances', () => {
    const pgn = toPgn(played('f2f3 e7e5 g2g4 d8h4'), ana)
    const reopened = new Chess()
    reopened.loadPgn(pgn)
    expect(reopened.history()).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    expect(reopened.getHeaders()).toMatchObject({
      White: 'Você',
      Black: 'Ana (bot)',
      BlackElo: '1000',
      Date: '2026.01.05',
      Result: '0-1',
      TimeControl: '900+10',
    })
    expect(pgn.trimEnd()).toMatch(/Qh4# 0-1$/)
  })

  it('marca desistência e partida em andamento', () => {
    const open = played('e2e4', 'b')
    expect(toPgn(open, ana)).toContain('[White "Ana (bot)"]')
    expect(toPgn(open, ana).trimEnd()).toMatch(/1\. e4 \*$/)
    expect(toPgn({ ...open, ...resign(open, startedAt) }, ana).trimEnd()).toMatch(/1-0$/)
  })
})
```

- [x] **Passo 4: ver os testes unitários falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './score'` e `Cannot find module './pgn'`. Os outros 95 passam.

- [x] **Passo 5: implementar placar, PGN e exclusão**

`src/game/score.ts`:

```ts
import type { GameState } from './game'

export type Tally = { wins: number; draws: number; losses: number }

/** Placar contra um bot, separado entre partidas sem e com ajuda. */
export function scoreAgainst(games: GameState[], botId: string): { clean: Tally; assisted: Tally } {
  const score = { clean: { wins: 0, draws: 0, losses: 0 }, assisted: { wins: 0, draws: 0, losses: 0 } }
  for (const { botId: opponent, result, playerColor, assists, stockfishFallback } of games) {
    // No lugar do Maia-3, o Stockfish joga com outra força. Essas partidas ficam só no histórico.
    if (opponent !== botId || !result || stockfishFallback) continue
    const side = assists.length > 0 ? score.assisted : score.clean
    if (result.winner === null) side.draws++
    else if (result.winner === playerColor) side.wins++
    else side.losses++
  }
  return score
}
```

`src/game/pgn.ts`:

```ts
import { Chess } from 'chess.js'
import { TIME_CONTROLS } from './game'
import type { SavedGame } from './savedGame'

type Opponent = { name: string; rating: number | null }

/** Partida em PGN, o formato que outros sites e programas de xadrez abrem. */
export function toPgn(game: SavedGame, bot: Opponent): string {
  const chess = new Chess()
  for (const { uci } of game.moves) chess.move(uci)

  const control = TIME_CONTROLS[game.timeControl]
  const botName = `${bot.name} (bot)`
  const youAreWhite = game.playerColor === 'w'
  const tags = {
    Event: 'Treino de xadrez',
    Site: '?',
    Date: localDate(game.startedAt),
    Round: '-',
    White: youAreWhite ? 'Você' : botName,
    Black: youAreWhite ? botName : 'Você',
    Result: pgnResult(game),
    ...(bot.rating && { [youAreWhite ? 'BlackElo' : 'WhiteElo']: String(bot.rating) }),
    TimeControl: control ? `${control.initialMs / 1000}+${control.incrementMs / 1000}` : '-',
  }
  for (const [name, value] of Object.entries(tags)) chess.setHeader(name, value)
  return `${chess.pgn()}\n`
}

function localDate(time: number): string {
  const date = new Date(time)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('.')
}

function pgnResult({ result }: SavedGame): string {
  if (!result) return '*'
  if (result.winner === null) return '1/2-1/2'
  return result.winner === 'w' ? '1-0' : '0-1'
}
```

`src/storage/db.ts`:

```diff
--- a/src/storage/db.ts
+++ b/src/storage/db.ts
@@ -61,3 +61,17 @@ export async function listGames(): Promise<SavedGame[]> {
   const games: SavedGame[] = await run('readonly', (store) => store('games').getAll())
   return games.sort((a, b) => b.startedAt - a.startedAt)
 }
+
+export async function deleteGame(id: string): Promise<void> {
+  await run('readwrite', (store) => {
+    store('analyses').delete(id)
+    return store('games').delete(id)
+  })
+}
+
+export async function deleteAllGames(): Promise<void> {
+  await run('readwrite', (store) => {
+    store('analyses').clear()
+    return store('games').clear()
+  })
+}
```

- [x] **Passo 6: criar a tela e completar a escolha do bot**

`src/ui/HistoryScreen.tsx`:

```tsx
import { useState } from 'react'
import { botById, BOTS, ratingLabel } from '../bots/catalog'
import { toPgn } from '../game/pgn'
import type { SavedGame } from '../game/savedGame'
import { deleteAllGames, deleteGame, listGames } from '../storage/db'
import { Avatar } from './Avatar'
import { resultLabel } from './labels'
import { paths } from './route'
import { useSaved } from './useSaved'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function HistoryScreen() {
  const [version, setVersion] = useState(0)
  const [botId, setBotId] = useState('')
  const [deleteFailed, setDeleteFailed] = useState(false)
  const games = useSaved(listGames, String(version))

  const remove = (action: Promise<void>) => {
    action.then(
      () => setDeleteFailed(false),
      (error) => {
        console.error(error)
        setDeleteFailed(true)
      },
    ).then(() => setVersion((current) => current + 1))
  }

  const opponents = BOTS.filter((bot) => games?.some((game) => game.botId === bot.id))
  // Se a última partida contra o bot filtrado for apagada, volta a mostrar todas.
  const filter = opponents.some((bot) => bot.id === botId) ? botId : ''
  const shown = games?.filter((game) => !filter || game.botId === filter)

  return (
    <main className="setup">
      <h1>Histórico</h1>
      {games === null && <p role="alert">O navegador não deixou ler as partidas guardadas.</p>}
      {deleteFailed && <p role="alert">Não foi possível apagar. Tente de novo.</p>}
      {games?.length === 0 && <p>Suas partidas aparecem aqui. Elas ficam guardadas só neste navegador.</p>}
      {games && games.length > 0 && (
        <div className="history-tools">
          <label>
            Bot{' '}
            <select value={filter} onChange={(event) => setBotId(event.target.value)}>
              <option value="">Todos</option>
              {opponents.map((bot) => (
                <option key={bot.id} value={bot.id}>
                  {bot.name}
                </option>
              ))}
            </select>
          </label>
          <ConfirmButton
            label="Apagar tudo"
            question={games.length === 1 ? 'Apagar 1 partida' : `Apagar as ${games.length} partidas`}
            onConfirm={() => remove(deleteAllGames())}
          />
        </div>
      )}
      <ul className="history">
        {shown?.map((game) => <HistoryItem key={game.id} game={game} onDelete={() => remove(deleteGame(game.id))} />)}
      </ul>
    </main>
  )
}

function HistoryItem({ game, onDelete }: { game: SavedGame; onDelete: () => void }) {
  const bot = botById(game.botId)
  const result = resultLabel(game)
  return (
    <li className="panel">
      <Avatar bot={bot} />
      <div className="about">
        <strong>{bot.name}</strong>{' '}
        <small>
          {ratingLabel(bot)}
          {game.stockfishFallback && ' · Stockfish'}
        </small>
        <p>{result ? `${result.title} ${result.reason}` : 'Em andamento'}</p>
        <small>{DATE.format(game.startedAt)}</small>
      </div>
      <div className="item-actions">
        {!result && (
          <a className="button" href={paths.game(game.id)}>
            Continuar
          </a>
        )}
        <button onClick={() => download(game)}>PGN</button>
        <ConfirmButton label="Apagar" question="Confirmar" onConfirm={onDelete} />
      </div>
    </li>
  )
}

function ConfirmButton({ label, question, onConfirm }: { label: string; question: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button onClick={() => setAsking(true)}>{label}</button>
  return (
    <>
      <button className="danger" onClick={() => (setAsking(false), onConfirm())}>
        {question}
      </button>
      <button onClick={() => setAsking(false)}>Voltar</button>
    </>
  )
}

function download(game: SavedGame): void {
  const url = URL.createObjectURL(new Blob([toPgn(game, botById(game.botId))], { type: 'application/x-chess-pgn' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${game.botId}-${game.id}.pgn`
  link.click()
  // O Safari lê o arquivo só depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
```

`src/ui/usePreference.ts`:

```ts
import { useState } from 'react'

const key = (name: string) => `treino-xadrez:${name}`

/** Opção escolhida entre valores fixos, guardada neste navegador. Funciona sem guardar quando ele bloqueia. */
export function useChoice<T extends string>(name: string, options: readonly T[], initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState(() => options.find((option) => option === read(name)) ?? initial)
  const choose = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key(name), next)
    } catch {
      // Navegação privada ou armazenamento cheio: vale só até fechar a página.
    }
  }
  return [value, choose]
}

/** Opção ligada ou desligada. */
export function usePreference(name: string, initial: boolean): [boolean, () => void] {
  const [value, choose] = useChoice(name, ['true', 'false'], initial ? 'true' : 'false')
  return [value === 'true', () => choose(value === 'true' ? 'false' : 'true')]
}

function read(name: string): string | null {
  try {
    return localStorage.getItem(key(name))
  } catch {
    return null
  }
}
```

`src/ui/Nav.tsx`:

```diff
--- a/src/ui/Nav.tsx
+++ b/src/ui/Nav.tsx
@@ -1,6 +1,9 @@
 import { paths, type Route } from './route'
 
-const LINKS = [{ name: 'home', href: paths.home, icon: '♞', label: 'Jogar' }]
+const LINKS = [
+  { name: 'home', href: paths.home, icon: '♞', label: 'Jogar' },
+  { name: 'history', href: paths.history, icon: '☰', label: 'Histórico' },
+]
 
 /** Coluna à esquerda no computador e barra no topo no celular, menos durante a partida. */
 export function Nav({ current }: { current: Route['name'] }) {
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -3,6 +3,7 @@ import type { GameSetup } from './game/game'
 import { createGame, type SavedGame } from './game/savedGame'
 import { Diagnostics } from './ui/Diagnostics'
 import { GameRoute } from './ui/GameRoute'
+import { HistoryScreen } from './ui/HistoryScreen'
 import { Nav } from './ui/Nav'
 import { NotFound } from './ui/NotFound'
 import { navigate, paths, useRoute } from './ui/route'
@@ -33,6 +34,8 @@ export function App() {
         return <Diagnostics />
       case 'game':
         return <GameRoute id={route.id} started={started} onStart={start} />
+      case 'history':
+        return <HistoryScreen />
       case 'home':
         return <SetupScreen onStart={start} />
       default:
```

`src/ui/SetupScreen.tsx`:

```diff
--- a/src/ui/SetupScreen.tsx
+++ b/src/ui/SetupScreen.tsx
@@ -2,9 +2,11 @@ import { useState } from 'react'
 import { botById, BOTS, ratingLabel, TIERS, type BotTier } from '../bots/catalog'
 import { TIME_CONTROLS, turn, type GameSetup, type TimeControlId } from '../game/game'
 import type { SavedGame } from '../game/savedGame'
+import { scoreAgainst, type Tally } from '../game/score'
 import { listGames } from '../storage/db'
 import { Avatar } from './Avatar'
 import { paths } from './route'
+import { useChoice } from './usePreference'
 import { useSaved } from './useSaved'
 
 type ColorChoice = 'w' | 'b' | 'random'
@@ -22,8 +24,8 @@ const TIMES = Object.entries(TIME_CONTROLS).map(([id, control]) => ({
 
 export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }) {
   const [botId, setBotId] = useState('ana')
-  const [color, setColor] = useState<ColorChoice>('w')
-  const [timeControl, setTimeControl] = useState<TimeControlId>('none')
+  const [color, setColor] = useChoice('cor', COLORS.map(({ id }) => id), 'w')
+  const [timeControl, setTimeControl] = useChoice('tempo', TIMES.map(({ id }) => id), 'none')
   const selected = botById(botId)
   const games = useSaved(listGames, 'games')
   const unfinished = games?.find((game) => !game.result)
@@ -44,6 +46,7 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
             {selected.name} <small>{ratingLabel(selected)}</small>
           </h2>
           <p>{selected.tagline}</p>
+          <p className="score">{scoreLabel(scoreAgainst(games ?? [], botId))}</p>
         </div>
       </section>
       <div className="tiers">
@@ -79,6 +82,17 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
   )
 }
 
+const tally = ({ wins, draws, losses }: Tally) =>
+  `${wins} ${wins === 1 ? 'vitória' : 'vitórias'}, ${draws} ${draws === 1 ? 'empate' : 'empates'}, ${losses} ${losses === 1 ? 'derrota' : 'derrotas'}`
+
+function scoreLabel({ clean, assisted }: { clean: Tally; assisted: Tally }): string {
+  const played = ({ wins, draws, losses }: Tally) => wins + draws + losses > 0
+  if (!played(clean) && !played(assisted)) return 'Vocês ainda não jogaram.'
+  return [played(clean) && `Placar: ${tally(clean)}.`, played(assisted) && `Com ajuda: ${tally(assisted)}.`]
+    .filter(Boolean)
+    .join(' ')
+}
+
 function ContinueGame({ game }: { game: SavedGame }) {
   const bot = botById(game.botId)
   const yourTurn = turn(game) === game.playerColor
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -24,7 +24,8 @@ small {
   color: var(--muted);
 }
 
-button {
+button,
+.button {
   min-height: 44px;
   min-width: 44px;
   padding: 0 14px;
@@ -37,6 +38,12 @@ button {
   cursor: pointer;
 }
 
+.button {
+  display: inline-grid;
+  place-items: center;
+  text-decoration: none;
+}
+
 button:disabled {
   opacity: 0.4;
   cursor: default;
@@ -232,6 +239,11 @@ button.danger {
   line-height: 1.3;
 }
 
+.selected .score {
+  color: var(--muted);
+  font-size: 0.8125rem;
+}
+
 .bots {
   display: grid;
   clear: both;
@@ -322,6 +334,65 @@ button.danger {
   }
 }
 
+/* Histórico */
+.history-tools {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 8px;
+  margin-bottom: 12px;
+}
+
+.history-tools label {
+  margin-right: auto;
+}
+
+select {
+  height: 44px;
+  padding: 0 32px 0 12px;
+  border: 0;
+  border-radius: 6px;
+  /* Sem isto, o Safari ignora a altura. A seta precisa ser desenhada de novo. */
+  appearance: none;
+  background: var(--button)
+    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E")
+    right 12px center / 10px no-repeat;
+  color: var(--text);
+  font: inherit;
+}
+
+.history {
+  margin: 0;
+  padding: 0;
+  list-style: none;
+}
+
+.history li {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 12px;
+}
+
+.history .avatar {
+  width: 48px;
+  height: 48px;
+}
+
+.history .about {
+  flex: 1 1 200px;
+}
+
+.history p {
+  margin: 2px 0;
+}
+
+.item-actions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+}
+
 /* Download do Maia-3 */
 .loading {
   display: grid;
```

- [x] **Passo 7: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 99 testes unitários e 116 de navegador passam.

- [x] **Passo 8: commit**

```bash
git add src e2e
git commit -m "feat: histórico, placar e exportação em PGN"
```

---

### Tarefa 4: cálculos da análise

**Arquivos:**
- Criar: `src/analysis/review.ts`, `src/analysis/analyseGame.ts`
- Modificar: `src/engines/stockfish.ts`
- Testar: `src/analysis/review.test.ts`, `src/analysis/analyseGame.test.ts`, `src/engines/stockfish.test.ts`

**Interfaces:**
- Consome: `winChance`, `scoreLabel`, `finalEvaluation`, `type Evaluation` (etapa 3).
- Produz:
  - `StockfishClient.analyse` aceita `depth?: number` e devolve também `line: string[]`
  - `type AnalysedPosition = Evaluation & { line: string[] }`
  - `type MoveClass = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'`
  - `reviewMoves(moves, positions): MoveReview[]`, com `MoveReview = { kind: MoveClass; accuracy: number }`
  - `accuracyOf(reviews, color): number | null`
  - `analyseGame(game, { engine, signal, onProgress }): Promise<AnalysedPosition[]>`

- [x] **Passo 1: escrever os testes**

`src/analysis/review.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { accuracyOf, classify, moveAccuracy, reviewMoves } from './review'

const position = (chance: number, ...line: string[]) => ({ chance, label: '', line })

describe('classify', () => {
  it.each([
    [0, 'excellent'],
    [1.99, 'excellent'],
    [2, 'good'],
    [5, 'inaccuracy'],
    [10, 'mistake'],
    [19.99, 'mistake'],
    [20, 'blunder'],
  ])('perder %d é %s', (loss, kind) => expect(classify(loss)).toBe(kind))
})

describe('moveAccuracy', () => {
  it('vai de 100 a 0', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 3)
    expect(moveAccuracy(10)).toBeCloseTo(63.6, 1)
    expect(moveAccuracy(100)).toBe(0)
  })
})

describe('reviewMoves', () => {
  it('mede a perda do ponto de vista de quem jogou', () => {
    const positions = [position(55, 'e2e4'), position(40, 'e7e5'), position(62, 'd2d4')]
    expect(reviewMoves(['f2f3', 'g7g5'], positions).map(({ kind }) => kind)).toEqual(['mistake', 'blunder'])
  })

  it('não desconta quando a avaliação melhora nem quando o lance é o do motor', () => {
    const positions = [position(50, 'e2e4'), position(45, 'c7c5'), position(44)]
    const reviews = reviewMoves(['e2e4', 'e7e5'], positions)
    expect(reviews).toEqual([{ kind: 'best', accuracy: 100 }, { kind: 'excellent', accuracy: expect.closeTo(100, 3) }])
  })
})

describe('accuracyOf', () => {
  it('separa os dois lados', () => {
    const reviews = [100, 50, 80].map((accuracy) => ({ kind: 'good' as const, accuracy }))
    expect(accuracyOf(reviews, 'w')).toBe(90)
    expect(accuracyOf(reviews, 'b')).toBe(50)
    expect(accuracyOf([], 'w')).toBeNull()
  })
})
```

`src/analysis/analyseGame.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { newGame, playMove } from '../game/game'
import { analyseGame } from './analyseGame'

const play = (moves: string) =>
  moves
    .split(' ')
    .reduce((game, uci) => playMove(game, uci, 0), newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' }))

const signal = new AbortController().signal
const engine = () => ({
  analyse: vi.fn(async () => ({ score: { kind: 'cp' as const, value: 100 }, best: 'a2a3', line: ['a2a3', 'a7a6'] })),
})

describe('analyseGame', () => {
  it('avalia cada posição e informa o progresso', async () => {
    const stockfish = engine()
    const onProgress = vi.fn()
    const positions = await analyseGame(play('e2e4 e7e5'), { engine: stockfish, signal, onProgress })
    expect(positions).toHaveLength(3)
    expect(positions[0]).toMatchObject({ label: '+1,0', line: ['a2a3', 'a7a6'] })
    expect(stockfish.analyse).toHaveBeenLastCalledWith({ moves: ['e2e4', 'e7e5'], movetimeMs: 1_000, depth: 14 }, signal)
    expect(onProgress.mock.calls.map(([fraction]) => fraction)).toEqual([1 / 3, 2 / 3, 1])
  })

  it('não pede ao motor a posição final de mate ou de empate por repetição', async () => {
    const stockfish = engine()
    const mate = await analyseGame(play('f2f3 e7e5 g2g4 d8h4'), { engine: stockfish, signal, onProgress: () => {} })
    expect(mate.at(-1)).toEqual({ chance: 0, label: '0–1', line: [] })
    expect(stockfish.analyse).toHaveBeenCalledTimes(4)
    const repetition = play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    const draw = await analyseGame(repetition, { engine: engine(), signal, onProgress: () => {} })
    expect(draw.at(-1)).toEqual({ chance: 50, label: '½', line: [] })
  })
})
```

`src/engines/stockfish.test.ts`:

```diff
--- a/src/engines/stockfish.test.ts
+++ b/src/engines/stockfish.test.ts
@@ -89,11 +89,12 @@ describe('StockfishClient', () => {
     const { worker, sent } = fakeWorker((reply) => {
       reply('info depth 1 seldepth 2 score cp 80 nodes 20 pv e7e5')
       reply('info depth 9 score cp 999 lowerbound nodes 900')
-      reply('info depth 10 seldepth 14 score cp 35 nodes 999 pv c7c5')
+      reply('info depth 10 seldepth 14 score cp 35 nodes 999 pv c7c5 g1f3 d7d6')
       reply('bestmove c7c5 ponder g1f3')
     })
-    const analysis = await new StockfishClient(() => worker).analyse({ moves: ['e2e4'], movetimeMs: 10 }, never)
-    expect(analysis).toEqual({ score: { kind: 'cp', value: -35 }, best: 'c7c5' })
+    const analysis = await new StockfishClient(() => worker).analyse({ moves: ['e2e4'], movetimeMs: 10, depth: 14 }, never)
+    expect(analysis).toEqual({ score: { kind: 'cp', value: -35 }, best: 'c7c5', line: ['c7c5', 'g1f3', 'd7d6'] })
+    expect(sent).toContain('go depth 14 movetime 10')
     expect(sent).toContain('setoption name UCI_LimitStrength value false')
   })
 
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './review'`, `Cannot find module './analyseGame'` e 1 teste de `stockfish.test.ts`. Os outros 98 passam.

- [x] **Passo 3: implementar**

`src/analysis/review.ts`:

```ts
import type { Color } from '../game/clock'
import type { Evaluation } from './winChance'

export type MoveClass = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

/** Avaliação de uma posição da partida. A posição 0 é a inicial, e a posição n vem depois do lance n. */
export type AnalysedPosition = Evaluation & {
  /** Continuação recomendada em UCI, começando pelo melhor lance. Vazia quando a partida acabou. */
  line: string[]
}

export type MoveReview = {
  kind: MoveClass
  /** Precisão do lance, de 0 a 100. */
  accuracy: number
}

const LIMITS: [limit: number, kind: MoveClass][] = [
  [2, 'excellent'],
  [5, 'good'],
  [10, 'inaccuracy'],
  [20, 'mistake'],
]

/** Compara a chance de vitória antes e depois de cada lance, do ponto de vista de quem jogou. */
export function reviewMoves(moves: string[], positions: AnalysedPosition[]): MoveReview[] {
  return moves.map((uci, index) => {
    const [before, after] = [positions[index], positions[index + 1]]
    if (uci === before.line[0]) return { kind: 'best', accuracy: 100 }
    const drop = before.chance - after.chance
    const loss = Math.max(0, index % 2 === 0 ? drop : -drop)
    return { kind: classify(loss), accuracy: moveAccuracy(loss) }
  })
}

export const classify = (loss: number): MoveClass => LIMITS.find(([limit]) => loss < limit)?.[1] ?? 'blunder'

export const moveAccuracy = (loss: number): number =>
  Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))

/** Média dos lances de um dos lados, ou null quando ele não jogou. */
export function accuracyOf(reviews: MoveReview[], color: Color): number | null {
  const own = reviews.filter((_, index) => (index % 2 === 0) === (color === 'w'))
  return own.length > 0 ? own.reduce((sum, { accuracy }) => sum + accuracy, 0) / own.length : null
}
```

`src/analysis/analyseGame.ts`:

```ts
import type { StockfishClient } from '../engines/stockfish'
import { fenAt, type GameState } from '../game/game'
import type { AnalysedPosition } from './review'
import { finalEvaluation, scoreLabel, winChance, type Evaluation } from './winChance'

const DEPTH = 14
const MAX_MS = 1_000

type AnalyseOptions = {
  engine: Pick<StockfishClient, 'analyse'>
  signal: AbortSignal
  /** Fração concluída, de 0 a 1. */
  onProgress: (fraction: number) => void
}

/** Avalia todas as posições da partida, em ordem, para o motor aproveitar o que já calculou. */
export async function analyseGame(
  game: GameState,
  { engine, signal, onProgress }: AnalyseOptions,
): Promise<AnalysedPosition[]> {
  const moves = game.moves.map(({ uci }) => uci)
  const positions: AnalysedPosition[] = []
  for (let ply = 0; ply <= moves.length; ply++) {
    const over = endOf(game, ply)
    if (over) positions.push({ ...over, line: [] })
    else {
      const search = { moves: moves.slice(0, ply), movetimeMs: MAX_MS, depth: DEPTH }
      const { score, line } = await engine.analyse(search, signal)
      positions.push({ chance: winChance(score), label: scoreLabel(score), line })
    }
    onProgress((ply + 1) / (moves.length + 1))
  }
  return positions
}

/** Posição que encerrou a partida no tabuleiro. Repetição e 50 lances não aparecem na posição sozinha. */
function endOf(game: GameState, ply: number): Evaluation | null {
  const drawnByHistory = game.result?.reason === 'repetition' || game.result?.reason === 'fifty-move'
  if (ply === game.moves.length && drawnByHistory) return { chance: 50, label: '½' }
  return finalEvaluation(fenAt(game, ply))
}
```

`src/engines/stockfish.ts`:

```diff
--- a/src/engines/stockfish.ts
+++ b/src/engines/stockfish.ts
@@ -21,6 +21,13 @@ export type Analysis = {
   score: Score
   /** Melhor lance em UCI. */
   best: string
+  /** Continuação recomendada em UCI, começando pelo melhor lance. */
+  line: string[]
+}
+
+type AnalysisRequest = Omit<Search, 'elo'> & {
+  /** Para antes do tempo ao chegar a esta profundidade. */
+  depth?: number
 }
 
 type Pending = {
@@ -56,16 +63,21 @@ export class StockfishClient {
   }
 
   /** Avaliação em força máxima, para a dica e a barra. A partida não pode ter terminado na posição. */
-  analyse({ moves, movetimeMs }: Omit<Search, 'elo'>, signal: AbortSignal): Promise<Analysis> {
+  analyse({ moves, movetimeMs, depth }: AnalysisRequest, signal: AbortSignal): Promise<Analysis> {
     return this.enqueue(async () => {
       this.hasAnalysisInMemory = true
       let score: Score | null = null
-      const onLine = (line: string) => {
-        score = parseScore(line, moves.length % 2 === 0) ?? score
+      let line: string[] = []
+      const onLine = (text: string) => {
+        const latest = parseScore(text, moves.length % 2 === 0)
+        if (!latest) return
+        score = latest
+        line = text.match(/ pv (.+)$/)?.[1].trim().split(' ') ?? []
       }
-      const best = await this.search({ moves, movetimeMs, elo: null }, signal, { onLine })
+      const best = await this.search({ moves, movetimeMs, elo: null }, signal, { onLine, depth })
       if (!score) throw new EngineError('O motor não enviou a avaliação.')
-      return { score, best }
+      // Se a busca foi cortada, o lance escolhido pode ser mais novo que a última continuação enviada.
+      return { score, best, line: line[0] === best ? line : [best] }
     }, signal)
   }
 
@@ -102,7 +114,7 @@ export class StockfishClient {
   private async search(
     { moves, movetimeMs, elo }: Search,
     signal: AbortSignal,
-    { before = [], onLine }: { before?: string[]; onLine?: (line: string) => void },
+    { before = [], onLine, depth }: { before?: string[]; onLine?: (line: string) => void; depth?: number },
   ): Promise<string> {
     if (!this.worker) await this.start()
     const setup = [...before, `setoption name UCI_LimitStrength value ${elo !== null}`]
@@ -116,7 +128,7 @@ export class StockfishClient {
     try {
       const position = moves.length > 0 ? `position startpos moves ${moves.join(' ')}` : 'position startpos'
       const line = await this.ask(
-        [position, `go movetime ${movetimeMs}`],
+        [position, `go ${depth ? `depth ${depth} ` : ''}movetime ${movetimeMs}`],
         (text) => text.startsWith('bestmove'),
         this.timeoutMs + movetimeMs,
         onLine,
```

- [x] **Passo 4: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit`
Esperado: 112 testes passam e nenhum erro de tipo.

- [x] **Passo 5: commit**

```bash
git add src
git commit -m "feat: classificação de lances e precisão"
```

---

### Tarefa 5: tela de análise

**Arquivos:**
- Criar: `src/ui/AnalysisScreen.tsx`, `src/ui/AnalysisGraph.tsx`, `src/ui/ClassMark.tsx`, `src/ui/useAnalysis.ts`, `src/ui/useViewedPly.ts`, `src/game/notation.ts`
- Modificar: `src/storage/db.ts`, `src/App.tsx`, `src/ui/MoveList.tsx`, `src/ui/GameScreen.tsx`, `src/ui/HistoryScreen.tsx`, `src/styles.css`
- Testar: `src/game/notation.test.ts`, `e2e/analysis.spec.ts`

**Interfaces:**
- Consome: `analyseGame`, `reviewMoves`, `accuracyOf` (tarefa 4), `getGame`, `useSaved` (tarefa 2).
- Produz:
  - `type SavedAnalysis = { gameId: string; version: 1; moves: string; positions: AnalysedPosition[] }`, `saveAnalysis(analysis)`, `getAnalysis(gameId)`
  - `numberedLine(fen, uciMoves): string`
  - `useViewedPly(lastPly, initial?): { ply: number; view(next: number): void; isLive: boolean }`, usado também por `GameScreen`
  - `MoveList` aceita `marks?: ReactNode[]`

- [x] **Passo 1: escrever os testes de navegador**

`e2e/analysis.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'
import { arrow, ENGINE, evaluation, moves, result, scriptEngine, start, tapMove } from './helpers'

const graph = (page: Page) => page.getByRole('img', { name: 'Gráfico da chance de vitória' })

/** Mate do louco: o jogador erra feio no segundo lance. Depois, o motor verdadeiro volta para a análise. */
async function loseQuickly(page: Page) {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
  await page.unroute(ENGINE)
  await page.reload()
}

test('analisa a partida, mostra o erro e guarda o resultado', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await expect(page.getByText(/^Seus lances: 1 erro grave/)).toBeVisible()
  await expect(page.getByText('Precisão', { exact: true })).toHaveCount(2)

  await page.getByRole('button', { name: 'g4' }).click()
  await expect(page.getByText('2. g4 Erro grave')).toBeVisible()
  await expect(page.getByText(/^Melhor era 2\. /)).toBeVisible()
  await expect(arrow(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Próximo lance' }).click()
  await expect(evaluation(page)).toHaveAccessibleName('Avaliação: 0–1')
  await expect(arrow(page)).toHaveCount(0)

  // Guardada: abre de novo sem motor.
  await page.route(ENGINE, (route) => route.abort())
  await page.reload()
  await expect(graph(page)).toBeVisible()
})

test('o gráfico leva ao lance tocado', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await graph(page).scrollIntoViewIfNeeded()
  const { width, height } = (await graph(page).boundingBox())!
  await graph(page).click({ position: { x: width * 0.75, y: height / 2 } })
  await expect(moves(page).nth(2)).toHaveAttribute('aria-current', 'step')
})

test('a análise pode ser cancelada e recomeçada', async ({ page }) => {
  await loseQuickly(page)
  await page.route(ENGINE, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `onmessage = ({ data }) => {
        if (data === 'uci') postMessage('uciok')
        if (data === 'isready') postMessage('readyok')
        if (data === 'stop') postMessage('bestmove e2e4')
      }`,
    }),
  )
  await page.reload()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText('Análise cancelada.')).toBeVisible()
  await page.getByRole('button', { name: 'Analisar' }).click()
  await expect(page.getByRole('progressbar', { name: 'Progresso da análise' })).toBeVisible()
})

test('quando o motor falha, oferece nova tentativa', async ({ page }) => {
  await loseQuickly(page)
  await page.route(ENGINE, (route) => route.abort())
  await page.reload()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.getByRole('alert')).toContainText('A análise falhou.')
  await page.unroute(ENGINE)
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(graph(page)).toBeVisible()
})

test('desfazer depois da análise pede uma nova', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await expect(moves(page)).toHaveCount(2)
  await expect(page.getByText(/^Seus lances: /)).not.toContainText('erro grave')
})
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 20 falham e 116 passam, porque o link Analisar ainda não existe.

- [x] **Passo 3: escrever o teste unitário**

`src/game/notation.test.ts`:

```ts
import { expect, it } from 'vitest'
import { START_FEN } from './game'
import { numberedLine } from './notation'

it('numera a sequência a partir de qualquer cor', () => {
  expect(numberedLine(START_FEN, ['e2e4', 'e7e5', 'g1f3'])).toBe('1. e4 e5 2. Nf3')
  const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
  expect(numberedLine(afterE4, ['e7e5', 'g1f3'])).toBe('1... e5 2. Nf3')
  expect(numberedLine(START_FEN, [])).toBe('')
})
```

- [x] **Passo 4: ver o teste unitário falhar**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './notation'`. Os outros 112 passam.

- [x] **Passo 5: implementar notação, armazenamento e cálculo com progresso**

`src/game/notation.ts`:

```ts
import { Chess } from 'chess.js'

/** Sequência de lances UCI com numeração, como "2. Nf3 Nc6 3. Bb5" ou "2... Nc6 3. Bb5". */
export function numberedLine(fen: string, uciMoves: string[]): string {
  const chess = new Chess(fen)
  return uciMoves
    .map((uci, index) => {
      const number = chess.moveNumber()
      const prefix = chess.turn() === 'w' ? `${number}. ` : index === 0 ? `${number}... ` : ''
      return prefix + chess.move(uci).san
    })
    .join(' ')
}
```

`src/storage/db.ts`:

```diff
--- a/src/storage/db.ts
+++ b/src/storage/db.ts
@@ -1,5 +1,14 @@
+import type { AnalysedPosition } from '../analysis/review'
 import type { SavedGame } from '../game/savedGame'
 
+export type SavedAnalysis = {
+  gameId: string
+  version: 1
+  /** Lances analisados, para reconhecer quando a partida mudou. */
+  moves: string
+  positions: AnalysedPosition[]
+}
+
 const NAME = 'treino-xadrez'
 const VERSION = 1
 
@@ -75,3 +84,10 @@ export async function deleteAllGames(): Promise<void> {
     return store('games').clear()
   })
 }
+
+export async function saveAnalysis(analysis: SavedAnalysis): Promise<void> {
+  await run('readwrite', (store) => store('analyses').put(analysis))
+}
+
+export const getAnalysis = (gameId: string): Promise<SavedAnalysis | undefined> =>
+  run('readonly', (store) => store('analyses').get(gameId))
```

`src/ui/useAnalysis.ts`:

```ts
import { useEffect, useState } from 'react'
import { analyseGame } from '../analysis/analyseGame'
import type { AnalysedPosition } from '../analysis/review'
import { engines } from '../engines'
import type { SavedGame } from '../game/savedGame'
import { getAnalysis, saveAnalysis } from '../storage/db'

/** "fraction" é null enquanto procura uma análise guardada. */
export type AnalysisState =
  | { stage: 'running'; fraction: number | null }
  | { stage: 'cancelled' | 'failed' }
  | { stage: 'done'; positions: AnalysedPosition[] }

/** Abre a análise guardada ou calcula uma nova. */
export function useAnalysis(game: SavedGame) {
  const [state, setState] = useState<AnalysisState>({ stage: 'running', fraction: null })
  const running = state.stage === 'running'

  useEffect(() => {
    if (!running) return
    const abort = new AbortController()
    const onProgress = (fraction: number) => !abort.signal.aborted && setState({ stage: 'running', fraction })
    loadOrAnalyse(game, abort.signal, onProgress).then(
      (positions) => !abort.signal.aborted && setState({ stage: 'done', positions }),
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setState({ stage: 'failed' })
      },
    )
    return () => abort.abort()
  }, [running])

  return {
    state,
    start: () => setState({ stage: 'running', fraction: null }),
    cancel: () => setState({ stage: 'cancelled' }),
  }
}

async function loadOrAnalyse(game: SavedGame, signal: AbortSignal, onProgress: (fraction: number) => void) {
  const moves = game.moves.map(({ uci }) => uci).join(' ')
  const saved = await getAnalysis(game.id).catch(() => undefined)
  // Desfazer reabre a partida, e a análise antiga deixa de valer.
  if (saved?.moves === moves) return saved.positions

  onProgress(0)
  const positions = await analyseGame(game, { engine: engines.stockfish, signal, onProgress })
  saveAnalysis({ gameId: game.id, version: 1, moves, positions }).catch(console.error)
  return positions
}
```

`src/ui/useViewedPly.ts`:

```ts
import { useEffect, useState } from 'react'

/** Posição mostrada na tela, com as setas do teclado. Acompanha o último lance até a pessoa voltar. */
export function useViewedPly(lastPly: number, initial: number | null = null) {
  const [viewed, setViewed] = useState(initial)
  const ply = viewed ?? lastPly
  const view = (next: number) => setViewed(next >= lastPly ? null : Math.max(0, next))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') view(ply - 1)
      if (event.key === 'ArrowRight') view(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return { ply, view, isLive: ply === lastPly }
}
```

- [x] **Passo 6: montar a tela**

`src/ui/ClassMark.tsx`:

```tsx
import type { MoveClass } from '../analysis/review'

export const MOVE_CLASSES: Record<MoveClass, { icon: string; label: string }> = {
  best: { icon: '★', label: 'Melhor' },
  excellent: { icon: '!', label: 'Excelente' },
  good: { icon: '✓', label: 'Bom' },
  inaccuracy: { icon: '?!', label: 'Imprecisão' },
  mistake: { icon: '?', label: 'Erro' },
  blunder: { icon: '??', label: 'Erro grave' },
}

export function ClassMark({ kind }: { kind: MoveClass }) {
  const { icon, label } = MOVE_CLASSES[kind]
  return (
    <span className={`mark ${kind}`} role="img" aria-label={label} title={label}>
      {icon}
    </span>
  )
}
```

`src/ui/AnalysisGraph.tsx`:

```tsx
import { useState, type PointerEvent } from 'react'
import type { AnalysedPosition, MoveReview } from '../analysis/review'

type AnalysisGraphProps = {
  positions: AnalysedPosition[]
  reviews: MoveReview[]
  ply: number
  onSelect: (ply: number) => void
}

/**
 * Chance de vitória das brancas ao longo da partida. A linha do meio é a igualdade.
 * Pelo teclado, a mesma navegação está na lista de lances e nas setas.
 */
export function AnalysisGraph({ positions, reviews, ply, onSelect }: AnalysisGraphProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const last = positions.length - 1
  const left = (index: number) => `${(index / last) * 100}%`
  const line = positions.map(({ chance }, index) => `${index},${100 - chance}`).join(' ')

  const plyAt = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const { left: start, width } = currentTarget.getBoundingClientRect()
    return Math.min(last, Math.max(0, Math.round(((clientX - start) / width) * last)))
  }
  const onMove = (event: PointerEvent<HTMLElement>) => {
    const target = plyAt(event)
    setHovered(target)
    if (event.buttons > 0) onSelect(target)
  }

  const shown = hovered ?? ply
  return (
    <figure
      className="graph"
      role="img"
      aria-label="Gráfico da chance de vitória das brancas, lance a lance"
      onPointerDown={(event) => onSelect(plyAt(event))}
      onPointerMove={onMove}
      onPointerLeave={() => setHovered(null)}
    >
      <svg viewBox={`0 0 ${last} 100`} preserveAspectRatio="none" aria-hidden="true">
        <polygon points={`0,100 ${line} ${last},100`} />
        <line x1="0" y1="50" x2={last} y2="50" />
      </svg>
      <span className="cursor" style={{ left: left(shown) }} />
      {reviews.map(
        ({ kind }, index) =>
          (kind === 'mistake' || kind === 'blunder') && (
            <span
              key={index}
              className={`dot ${kind}`}
              style={{ left: left(index + 1), top: `${100 - positions[index + 1].chance}%` }}
            />
          ),
      )}
      <figcaption className={shown > last / 2 ? 'at-left' : 'at-right'}>{positions[shown].label}</figcaption>
    </figure>
  )
}
```

`src/ui/AnalysisScreen.tsx`:

```tsx
import { accuracyOf, reviewMoves, type AnalysedPosition, type MoveClass, type MoveReview } from '../analysis/review'
import { botById, ratingLabel } from '../bots/catalog'
import { opposite, type Color } from '../game/clock'
import { fenAt } from '../game/game'
import { numberedLine } from '../game/notation'
import type { SavedGame } from '../game/savedGame'
import { getGame } from '../storage/db'
import { AnalysisGraph } from './AnalysisGraph'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { ClassMark, MOVE_CLASSES } from './ClassMark'
import { EvaluationBar } from './EvaluationBar'
import { resultLabel } from './labels'
import { MoveList } from './MoveList'
import { NotFound } from './NotFound'
import { useAnalysis } from './useAnalysis'
import { useSaved } from './useSaved'
import { useViewedPly } from './useViewedPly'

/** Nestas classificações, a tela mostra o que teria sido melhor. */
const ERRORS: MoveClass[] = ['inaccuracy', 'mistake', 'blunder']
const LINE_LENGTH = 6

export function AnalysisScreen({ id }: { id: string }) {
  const game = useSaved(() => getGame(id), id)
  if (game === undefined) return <main />
  return game?.result && game.moves.length > 0 ? <AnalysedGame key={id} game={game} /> : <NotFound />
}

function AnalysedGame({ game }: { game: SavedGame }) {
  const { state, start, cancel } = useAnalysis(game)
  const lastPly = game.moves.length
  const { ply, view, isLive } = useViewedPly(lastPly, 0)

  const bot = botById(game.botId)
  const result = resultLabel(game)
  const positions = state.stage === 'done' ? state.positions : null
  const reviews = positions && reviewMoves(game.moves.map(({ uci }) => uci), positions)
  const review = ply > 0 ? reviews?.[ply - 1] : undefined
  const better = positions && review && ERRORS.includes(review.kind) ? positions[ply - 1].line : []

  const player = (color: Color) => {
    const isBot = color !== game.playerColor
    const accuracy = reviews && accuracyOf(reviews, color)
    return (
      <div className="player">
        {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
        <span className="name">
          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && <small>{ratingLabel(bot)}</small>}
        </span>
        {accuracy != null && (
          <span className="accuracy">
            <small>Precisão</small> <strong>{accuracy.toFixed(1).replace('.', ',')}</strong>
          </span>
        )}
      </div>
    )
  }

  return (
    <main className="game analysis">
      <section className="table">
        {player(opposite(game.playerColor))}
        <div className="board-row">
          <EvaluationBar evaluation={positions && positions[ply]} orientation={game.playerColor} />
          <Board
            fen={fenAt(game, ply)}
            orientation={game.playerColor}
            movable={null}
            lastMove={ply > 0 ? game.moves[ply - 1].uci : null}
            hintMove={better[0]}
            onMove={() => {}}
          />
        </div>
        {player(game.playerColor)}
      </section>

      <aside className="side panel">
        <div className="actions">
          <button className="wide" onClick={() => view(ply - 1)} disabled={ply === 0} aria-label="Lance anterior">
            ‹
          </button>
          <button className="wide" onClick={() => view(ply + 1)} disabled={isLive} aria-label="Próximo lance">
            ›
          </button>
        </div>
        {state.stage === 'running' && state.fraction !== null && (
          <div className="status">
            <p>Analisando a partida…</p>
            <button onClick={cancel}>Cancelar</button>
            <progress value={state.fraction} aria-label="Progresso da análise" />
          </div>
        )}
        {(state.stage === 'cancelled' || state.stage === 'failed') && (
          <div className="status" role={state.stage === 'failed' ? 'alert' : undefined}>
            <p>{state.stage === 'failed' ? 'A análise falhou.' : 'Análise cancelada.'}</p>
            <button className="primary" onClick={start}>
              {state.stage === 'failed' ? 'Tentar de novo' : 'Analisar'}
            </button>
          </div>
        )}
        {positions && reviews && (
          <>
            <div className="verdict" aria-live="polite">
              {review ? (
                <MoveVerdict game={game} ply={ply} review={review} positions={positions} better={better} />
              ) : (
                <>
                  <p>
                    <strong>{result?.title}</strong> {result?.reason}
                  </p>
                  <p>{errorSummary(reviews, game.playerColor)}</p>
                </>
              )}
            </div>
            <AnalysisGraph positions={positions} reviews={reviews} ply={ply} onSelect={view} />
          </>
        )}
        <MoveList
          moves={game.moves}
          ply={ply}
          onSelect={view}
          marks={reviews?.map(({ kind }) => <ClassMark kind={kind} />)}
        />
      </aside>
    </main>
  )
}

type MoveVerdictProps = {
  game: SavedGame
  ply: number
  review: MoveReview
  positions: AnalysedPosition[]
  better: string[]
}

function MoveVerdict({ game, ply, review, positions, better }: MoveVerdictProps) {
  const before = fenAt(game, ply - 1)
  return (
    <>
      <p>
        <ClassMark kind={review.kind} /> <strong>{numberedLine(before, [game.moves[ply - 1].uci])}</strong>{' '}
        {MOVE_CLASSES[review.kind].label} <small>({positions[ply].label})</small>
      </p>
      {better.length > 0 && (
        <p>
          Melhor era <strong>{numberedLine(before, better.slice(0, LINE_LENGTH))}</strong>
        </p>
      )}
    </>
  )
}

/** Como "Seus lances: 1 erro grave, 2 imprecisões." */
function errorSummary(reviews: MoveReview[], color: Color): string {
  const own = reviews.filter((_, index) => (index % 2 === 0) === (color === 'w'))
  const count = (kind: MoveClass, one: string, many: string) => {
    const total = own.filter((review) => review.kind === kind).length
    return total > 0 && `${total} ${total === 1 ? one : many}`
  }
  const parts = [
    count('blunder', 'erro grave', 'erros graves'),
    count('mistake', 'erro', 'erros'),
    count('inaccuracy', 'imprecisão', 'imprecisões'),
  ].filter(Boolean)
  return `Seus lances: ${parts.join(', ') || 'nenhum erro'}.`
}
```

`src/ui/MoveList.tsx`:

```diff
--- a/src/ui/MoveList.tsx
+++ b/src/ui/MoveList.tsx
@@ -1,9 +1,15 @@
-import { useEffect, useRef } from 'react'
+import { useEffect, useRef, type ReactNode } from 'react'
 import type { MoveRecord } from '../game/game'
 
-type MoveListProps = { moves: MoveRecord[]; ply: number; onSelect: (ply: number) => void }
+type MoveListProps = {
+  moves: MoveRecord[]
+  ply: number
+  onSelect: (ply: number) => void
+  /** Classificação ao lado de cada lance, na análise. */
+  marks?: ReactNode[]
+}
 
-export function MoveList({ moves, ply, onSelect }: MoveListProps) {
+export function MoveList({ moves, ply, onSelect, marks }: MoveListProps) {
   const list = useRef<HTMLOListElement>(null)
 
   // Rola só a lista. scrollIntoView também rolaria a página no celular.
@@ -23,6 +29,7 @@ export function MoveList({ moves, ply, onSelect }: MoveListProps) {
           {index % 2 === 0 && <span className="number">{index / 2 + 1}.</span>}
           <button aria-current={index + 1 === ply ? 'step' : undefined} onClick={() => onSelect(index + 1)}>
             {san}
+            {marks?.[index]}
           </button>
         </li>
       ))}
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -15,6 +15,7 @@ import { useGame } from './useGame'
 import { useHint } from './useHint'
 import { usePreference } from './usePreference'
 import { useSound } from './useSound'
+import { useViewedPly } from './useViewedPly'
 
 type GameScreenProps = { initial: SavedGame; onRematch: () => void; onExit: () => void }
 
@@ -22,24 +23,11 @@ export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
   const { game, engineFailed, botThinking, canUndo, timeLeft, move, undo, addAssist, resign, retryEngine } = useGame(initial)
   const saveFailed = useAutosave(initial, game)
   const [orientation, setOrientation] = useState<Color>(initial.playerColor)
-  const [viewedPly, setViewedPly] = useState<number | null>(null)
   const [confirmingResign, setConfirmingResign] = useState(false)
 
   const bot = botById(initial.botId)
   const lastPly = game.moves.length
-  const ply = viewedPly ?? lastPly
-  const isLive = ply === lastPly
-  const view = (next: number) => setViewedPly(next >= lastPly ? null : Math.max(0, next))
-
-  useEffect(() => {
-    const onKey = (event: KeyboardEvent) => {
-      if (event.key === 'ArrowLeft') view(ply - 1)
-      if (event.key === 'ArrowRight') view(ply + 1)
-    }
-    window.addEventListener('keydown', onKey)
-    return () => window.removeEventListener('keydown', onKey)
-  })
-
+  const { ply, view, isLive } = useViewedPly(lastPly)
   const result = resultLabel(game)
   const canMove = isLive && !result && !botThinking && !engineFailed
   const lastSan = game.moves.at(-1)?.san
@@ -64,7 +52,7 @@ export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
   }
 
   const takeBack = () => {
-    setViewedPly(null)
+    view(lastPly)
     setConfirmingResign(false)
     undo()
   }
@@ -136,6 +124,11 @@ export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
             <button className="primary" onClick={onRematch}>
               Revanche
             </button>
+            {lastPly > 0 && !saveFailed && (
+              <a className="button" href={paths.analysis(initial.id)}>
+                Analisar
+              </a>
+            )}
             <button onClick={onExit}>Trocar de bot</button>
           </div>
         )}
```

`src/ui/HistoryScreen.tsx`:

```diff
--- a/src/ui/HistoryScreen.tsx
+++ b/src/ui/HistoryScreen.tsx
@@ -80,11 +80,9 @@ function HistoryItem({ game, onDelete }: { game: SavedGame; onDelete: () => void
         <small>{DATE.format(game.startedAt)}</small>
       </div>
       <div className="item-actions">
-        {!result && (
-          <a className="button" href={paths.game(game.id)}>
-            Continuar
-          </a>
-        )}
+        <a className="button" href={result ? paths.analysis(game.id) : paths.game(game.id)}>
+          {result ? 'Analisar' : 'Continuar'}
+        </a>
         <button onClick={() => download(game)}>PGN</button>
         <ConfirmButton label="Apagar" question="Confirmar" onConfirm={onDelete} />
       </div>
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,11 +1,11 @@
 import { useState } from 'react'
 import type { GameSetup } from './game/game'
 import { createGame, type SavedGame } from './game/savedGame'
+import { AnalysisScreen } from './ui/AnalysisScreen'
 import { Diagnostics } from './ui/Diagnostics'
 import { GameRoute } from './ui/GameRoute'
 import { HistoryScreen } from './ui/HistoryScreen'
 import { Nav } from './ui/Nav'
-import { NotFound } from './ui/NotFound'
 import { navigate, paths, useRoute } from './ui/route'
 import { SetupScreen } from './ui/SetupScreen'
 
@@ -38,8 +38,8 @@ export function App() {
         return <HistoryScreen />
       case 'home':
         return <SetupScreen onStart={start} />
-      default:
-        return <NotFound />
+      case 'analysis':
+        return <AnalysisScreen id={route.id} />
     }
   }
 
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -587,6 +587,122 @@ select {
   background: rgb(0 0 0 / 0.6);
 }
 
+/* Análise */
+.accuracy strong {
+  font-size: 1.125rem;
+  font-variant-numeric: tabular-nums;
+}
+
+.status progress {
+  width: 100%;
+  accent-color: var(--primary);
+}
+
+.verdict {
+  min-height: 100px;
+  padding: 4px 12px;
+}
+
+.verdict p {
+  margin: 4px 0;
+  line-height: 1.4;
+}
+
+.mark {
+  display: inline-grid;
+  place-items: center;
+  min-width: 20px;
+  height: 20px;
+  padding: 0 4px;
+  border-radius: 10px;
+  background: var(--primary);
+  color: #111;
+  font-size: 0.75rem;
+  font-weight: 700;
+}
+
+.moves .mark {
+  margin-left: 4px;
+}
+
+.mark.inaccuracy {
+  background: #e3b130;
+}
+
+.mark.mistake,
+.graph .mistake {
+  background: #e8802b;
+}
+
+.mark.blunder,
+.graph .blunder {
+  background: #e5534b;
+}
+
+.graph {
+  position: relative;
+  height: 88px;
+  margin: 8px 12px;
+  background: #403d39;
+  cursor: pointer;
+  touch-action: pan-y;
+}
+
+.graph svg {
+  display: block;
+  width: 100%;
+  height: 100%;
+}
+
+.graph polygon {
+  fill: #fff;
+}
+
+.graph line {
+  stroke: #8b8987;
+  stroke-width: 1;
+  vector-effect: non-scaling-stroke;
+}
+
+.graph span {
+  position: absolute;
+  pointer-events: none;
+}
+
+.graph .cursor {
+  inset: 0 auto;
+  width: 2px;
+  margin-left: -1px;
+  background: var(--primary);
+}
+
+.graph .dot {
+  width: 10px;
+  height: 10px;
+  margin: -5px;
+  border: 1px solid #262421;
+  border-radius: 50%;
+}
+
+.graph figcaption {
+  position: absolute;
+  top: 4px;
+  padding: 1px 6px;
+  border-radius: 4px;
+  background: #262421;
+  font-size: 0.75rem;
+  font-weight: 700;
+  pointer-events: none;
+}
+
+.graph .at-left {
+  left: 4px;
+}
+
+.graph .at-right {
+  right: 4px;
+}
+
 /* Partida no computador */
 @media (min-width: 1024px) {
   .game {
```

- [x] **Passo 7: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 113 testes unitários e 136 de navegador passam.

- [x] **Passo 8: commit**

```bash
git add src e2e
git commit -m "feat: tela de análise da partida"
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
@@ -6,6 +6,8 @@ O rating de cada bot é aproximado e usa a escala de blitz do chess.com. Este pr
 
 Durante a partida você pode pedir dica, desfazer lances e ligar a barra de avaliação. A partida em que você usa uma dessas ajudas fica marcada "com ajuda".
 
+As partidas ficam guardadas neste navegador. No histórico, você pode continuar, analisar lance a lance, exportar em PGN ou apagar cada uma.
+
 ## Rodar
 
 Requer Node 22 ou mais novo.
```

- [x] **Passo 2: verificar do zero**

Comando: `rm -rf node_modules dist public/engines && npm ci && npm run engines && npm test && npm run test:model && npm run e2e`
Esperado: 113 testes unitários, 2 com o modelo real e 136 de navegador passam.

- [x] **Passo 3: commit**

```bash
git add README.md
git commit -m "docs: histórico e análise no README"
```

- [ ] **Passo 4: testar no celular**

Com `npm run phone`, confira:

- fechar o navegador no meio de uma partida de 5 min, esperar um minuto, reabrir e continuar com quase o mesmo tempo no relógio;
- analisar uma partida com cerca de 40 lances em menos de 90 s, anotando o tempo;
- tocar em um erro e entender o que teria sido melhor;
- exportar um PGN e encontrar o arquivo no aparelho.

## Cobertura da especificação

| Seção | Nesta etapa | Depois |
|---|---|---|
| 4.1 Escolha do bot | Placar e "Continuar partida" | — |
| 4.2 Partida | Menu à esquerda no computador | — |
| 4.3 Análise | Completa | — |
| 4.4 Histórico | Completo | — |
| 4.6 Acessibilidade | Ícone e texto nas classificações, setas do teclado | Revisão completa (etapa 5) |
| 5 Página fechada | Partida recuperada, com o relógio pausado | — |
| 6.3 Análise da partida | Completa | — |
| 7.3 Dados salvos | Partidas, análises, última cor e último tempo | Armazenamento persistente (etapa 5) |
| 8 Falhas | Armazenamento bloqueado e motor usado no histórico | Sem internet (etapa 5) |
| 10 Testes | Recuperar, analisar e exportar | Offline (etapa 5) |
