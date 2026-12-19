# Etapa 5: lançamento — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** deixar o site pronto para o público: precisão confiável, uso sem internet, acessibilidade, tela Sobre, bots calibrados contra pessoas e publicação na Vercel.

**Arquitetura:** um plugin do Vite gera o service worker no build, com a lista de arquivos do próprio build. A calibração roda no Node, fora do site, e reaproveita o código do site pelo modo SSR do Vite. O resultado dela são números no catálogo dos bots e um relatório em `docs/calibracao.md`. A Vercel compila e publica a cada envio ao GitHub.

**Tecnologias:** as das etapas anteriores. Nenhuma dependência nova.

**Especificação:** [2026-12-17-chess-pve-design.md](../specs/2026-12-17-chess-pve-design.md) · **Roteiro:** [2026-12-17-roteiro.md](2026-12-17-roteiro.md)

## Restrições globais

- Textos da interface em português do Brasil. Nomes das faixas em inglês.
- Licença do projeto: AGPL-3.0, com link para o código-fonte no site. Nenhum arquivo do chess.com.
- Site estático, sem servidor próprio. Nenhum dado sai do navegador.
- Um único worker do Stockfish, com pedidos em fila.
- Versões de dependências fixas, sem `^`. Node 22 ou mais novo.
- Durante a partida, no celular (375 × 667), tabuleiro e ações cabem na tela sem rolar.
- Contraste AA nos textos e botões e links de ação com pelo menos 44 px.
- Criar conta, criar repositório público e publicar só com a sua aprovação, na hora.

## Decisões

- **Precisão no estilo do Lichess.** A média simples deu 95,4 a lances quase aleatórios em uma partida decidida. A conta nova pesa mais os lances em que a partida ainda estava em jogo.
- **Service worker próprio, sem biblioteca.** São cerca de 110 linhas. O plugin do Vite conhece os arquivos do build e muda a versão quando algum deles muda.
- **O Maia-3 fica fora da primeira visita.** São 25 MB, guardados só quando um bot de Maia-3 é aberto com internet. Os bots de Stockfish funcionam offline desde a primeira visita.
- **Bots comparados com pessoas nas mesmas posições.** Medir partidas inteiras misturaria a força do bot com a do adversário. Em posições iguais, só muda quem escolhe o lance.
- **A meta é a tendência das pessoas, e não cada rating sozinho.** Com 600 posições, a medida de um rating oscila cerca de 20%, tanto quanto a meta. A tendência usa os 19 ratings juntos.
- **Errar como as pessoas e manter a distância de força nem sempre cabem juntos.** Pessoas de 250 e de 500 erram quase igual por lance, e bots que erram como elas ficam mais próximos entre si do que 250 pontos. A escolha fica dentro da meta de erros e, nela, chega o mais perto possível das distâncias indicadas. Cada bot fica pelo menos 40 pontos de força acima do anterior. O que faltar fica registrado em `docs/calibracao.md`, como a especificação pede.
- **Um modelo simples de força guia a escolha.** Ajustado aos torneios: 100 pontos de rating interno valem cerca de 52 de força, e baixar a temperatura de 1 para 0,8, cerca de 38. Ele só vale entre os ratings internos 700 e 2200, onde foi medido.
- **Stockfish espaçado como os ratings.** Os valores de `UCI_Elo` da etapa 1 ficavam a 55 pontos um do outro, contra 100 indicados, e Karina ganhava de João por 150 pontos, contra 50. Agora a diferença de `UCI_Elo` acompanha a de rating, a partir de Karina em 1975. Léo e Nilo ainda cometem menos erros graves que as pessoas, e o Stockfish não tem ajuste para isso. A diferença fica registrada.
- **Vercel com repositório público no GitHub.** A AGPL-3.0 exige oferecer o código. A Vercel publica a cada envio e compacta os arquivos.

## O que já foi medido

Este código foi testado em uma pasta temporária, em um Mac, antes de o plano ser escrito.

| Medida | Resultado |
|---|---|
| Uso sem internet | Com o servidor desligado, partida contra Nina e análise completas nos 4 navegadores de teste |
| Bots comparados com pessoas | 17 dos 19 bots numerados dentro da meta de 20%. Léo e Nilo cometem menos erros graves que as pessoas |
| Ordem de força | O bot mais forte fez mais da metade dos pontos nos 19 pares. Em 8 deles, a margem de erro ainda alcança o empate |
| Distância entre vizinhos | 10 dos 18 pares com rating a até 100 pontos da indicada. As diferenças que ficam estão em `docs/calibracao.md` |

A primeira rodada dos pares com Stockfish foi descartada, porque o Mac passou para a bateria e o Stockfish joga com tempo fixo por lance. Os números acima são da rodada feita na tomada.

Depois de escrito, o plano foi refeito do zero em uma cópia limpa. Cada teste falhou e passou onde os passos preveem, e no fim passaram 140 testes unitários, 2 com o modelo real e 172 de navegador. O site compilado passou no `check-site.mjs`. Nesse ensaio ficaram de fora os passos 6, 7 e 10 da tarefa 5 (coleta, comparação e torneio), já rodados no protótipo, e tudo que depende do GitHub, da Vercel ou de um aparelho real.

**Ainda não medido:** o site publicado, a instalação na tela inicial e o VoiceOver em um iPhone real (tarefas 3, 6 e 7).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/analysis/review.ts` | Classificação, precisão e chance perdida por lance |
| `src/offline/manifest.ts` | Quais arquivos guardar na instalação e quais só quando usados |
| `src/offline/plugin.ts` | Gerar `sw.js` no build |
| `src/offline/service-worker.js` | Responder do cache, com ou sem internet |
| `src/offline/register.ts` | Registrar o service worker |
| `src/storage/persist.ts` | Pedir armazenamento persistente |
| `scripts/icons.mjs` | Gerar os ícones da tela inicial |
| `public/manifest.webmanifest` | Nome, cores e ícones para instalar |
| `src/ui/speech.ts` | Lances e casas por extenso |
| `src/ui/AboutScreen.tsx` | Tela Sobre |
| `src/calibration/elo.ts` | Diferença de força a partir do placar |
| `src/calibration/errors.ts` | Erros esperados, meta e escolha dos ajustes |
| `tools/engines.mjs` | Motores e código do site no Node |
| `tools/collect-games.mjs` | Baixar partidas públicas do chess.com |
| `tools/compare.mjs` | Comparar bots e pessoas |
| `tools/tournament.mjs` | Torneio entre bots vizinhos |
| `tools/check-site.mjs` | Conferir um site publicado |
| `docs/calibracao.md` | Método e resultados da calibração |

Os trechos em `diff` podem ser aplicados com `git apply`.

Em cada tarefa, os testes de navegador vêm antes dos unitários. `npm run e2e` confere os tipos ao compilar, e os unitários importam código que ainda não existe.

Os comandos longos da calibração (baixar partidas, comparar, torneio) não têm resultado fixo: os números mudam um pouco a cada execução. O plano traz os resultados medidos no protótipo.

---

### Tarefa 1: precisão que não esconde o erro decisivo

**Arquivos:**
- Modificar: `src/analysis/review.ts`, `src/ui/AnalysisScreen.tsx`
- Testar: `src/analysis/review.test.ts`

**Interfaces:**
- Consome: `reviewMoves`, `accuracyOf`, `type AnalysedPosition` (etapa 4).
- Produz:
  - `MoveReview` ganha `loss: number`, a chance de vitória perdida com o lance
  - `accuracyOf(reviews, positions, color): number | null`, que agora recebe as posições

Na etapa 4, uma simulação com lances quase aleatórios contra Nina deu 95,4 de precisão. Com a partida já decidida, quase nenhum lance muda a chance de vitória, e a média simples sobe. A conta nova segue a do Lichess.

- [x] **Passo 1: escrever os testes**

`src/analysis/review.test.ts`:

```diff
--- a/src/analysis/review.test.ts
+++ b/src/analysis/review.test.ts
@@ -32,15 +32,31 @@ describe('reviewMoves', () => {
   it('não desconta quando a avaliação melhora nem quando o lance é o do motor', () => {
     const positions = [position(50, 'e2e4'), position(45, 'c7c5'), position(44)]
     const reviews = reviewMoves(['e2e4', 'e7e5'], positions)
-    expect(reviews).toEqual([{ kind: 'best', accuracy: 100 }, { kind: 'excellent', accuracy: expect.closeTo(100, 3) }])
+    expect(reviews).toEqual([
+      { kind: 'best', accuracy: 100, loss: 0 },
+      { kind: 'excellent', accuracy: expect.closeTo(100, 3), loss: 0 },
+    ])
   })
 })
 
 describe('accuracyOf', () => {
-  it('separa os dois lados', () => {
-    const reviews = [100, 50, 80].map((accuracy) => ({ kind: 'good' as const, accuracy }))
-    expect(accuracyOf(reviews, 'w')).toBe(90)
-    expect(accuracyOf(reviews, 'b')).toBe(50)
-    expect(accuracyOf([], 'w')).toBeNull()
+  const review = (accuracy: number) => ({ kind: 'good' as const, accuracy, loss: 0 })
+
+  it('separa os dois lados e dá 100 a quem não perdeu nada', () => {
+    const positions = [50, 50, 30, 30].map((chance) => position(chance))
+    const reviews = [100, 40, 100].map(review)
+    expect(accuracyOf(reviews, positions, 'w')).toBe(100)
+    expect(accuracyOf(reviews, positions, 'b')).toBe(40)
+    expect(accuracyOf([], [position(50)], 'w')).toBeNull()
+  })
+
+  it('não deixa os lances de uma partida decidida esconderem o erro que a decidiu', () => {
+    // As brancas entregam a partida no primeiro lance e depois perdem pouco a cada lance, já perdidas.
+    const chances = [50, 8, 8, ...Array.from({ length: 37 }, (_, index) => 7 - index * 0.1)]
+    const positions = chances.map((chance) => position(chance))
+    const reviews = reviewMoves(Array.from({ length: chances.length - 1 }, () => 'a1a1'), positions)
+    const simple = reviews.filter((_, index) => index % 2 === 0).reduce((sum, { accuracy }) => sum + accuracy, 0) / 20
+    expect(simple).toBeGreaterThan(90)
+    expect(accuracyOf(reviews, positions, 'w')).toBeLessThan(75)
   })
 })
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: 3 testes de `review.test.ts` falham. Os outros 111 passam.

- [x] **Passo 3: implementar**

`src/analysis/review.ts`:

```diff
--- a/src/analysis/review.ts
+++ b/src/analysis/review.ts
@@ -13,6 +13,8 @@ export type MoveReview = {
   kind: MoveClass
   /** Precisão do lance, de 0 a 100. */
   accuracy: number
+  /** Chance de vitória perdida, em pontos percentuais, do ponto de vista de quem jogou. */
+  loss: number
 }
 
 const LIMITS: [limit: number, kind: MoveClass][] = [
@@ -26,10 +28,10 @@ const LIMITS: [limit: number, kind: MoveClass][] = [
 export function reviewMoves(moves: string[], positions: AnalysedPosition[]): MoveReview[] {
   return moves.map((uci, index) => {
     const [before, after] = [positions[index], positions[index + 1]]
-    if (uci === before.line[0]) return { kind: 'best', accuracy: 100 }
+    if (uci === before.line[0]) return { kind: 'best', accuracy: 100, loss: 0 }
     const drop = before.chance - after.chance
     const loss = Math.max(0, index % 2 === 0 ? drop : -drop)
-    return { kind: classify(loss), accuracy: moveAccuracy(loss) }
+    return { kind: classify(loss), accuracy: moveAccuracy(loss), loss }
   })
 }
 
@@ -38,8 +40,31 @@ export const classify = (loss: number): MoveClass => LIMITS.find(([limit]) => lo
 export const moveAccuracy = (loss: number): number =>
   Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))
 
-/** Média dos lances de um dos lados, ou null quando ele não jogou. */
-export function accuracyOf(reviews: MoveReview[], color: Color): number | null {
-  const own = reviews.filter((_, index) => (index % 2 === 0) === (color === 'w'))
-  return own.length > 0 ? own.reduce((sum, { accuracy }) => sum + accuracy, 0) / own.length : null
+/**
+ * Precisão de um dos lados na partida, ou null quando ele não jogou.
+ *
+ * Uma média simples ficaria alta demais quando a partida já está decidida: ali, quase nenhum lance muda a chance
+ * de vitória. Por isso a conta segue a do Lichess: metade vem da média ponderada pela agitação da partida em torno
+ * do lance, e metade da média harmônica, que pesa mais os lances ruins.
+ */
+export function accuracyOf(reviews: MoveReview[], positions: AnalysedPosition[], color: Color): number | null {
+  const chances = positions.map(({ chance }) => chance)
+  const size = Math.min(8, Math.max(2, Math.round(reviews.length / 10)))
+  const own = reviews.flatMap((review, index) => {
+    if ((index % 2 === 0) !== (color === 'w')) return []
+    const start = Math.max(0, Math.min(index + 2, chances.length) - size)
+    const weight = Math.min(12, Math.max(0.5, deviation(chances.slice(start, start + size))))
+    return [{ accuracy: review.accuracy, weight }]
+  })
+  if (own.length === 0) return null
+  const weighted = own.reduce((sum, { accuracy, weight }) => sum + accuracy * weight, 0) /
+    own.reduce((sum, { weight }) => sum + weight, 0)
+  // A precisão de um lance pode ser 0. O piso de 1 evita a divisão por zero sem mudar o resultado de forma visível.
+  const harmonic = own.length / own.reduce((sum, { accuracy }) => sum + 1 / Math.max(1, accuracy), 0)
+  return (weighted + harmonic) / 2
+}
+
+function deviation(values: number[]): number {
+  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
+  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
 }
```

`src/ui/AnalysisScreen.tsx`:

```diff
--- a/src/ui/AnalysisScreen.tsx
+++ b/src/ui/AnalysisScreen.tsx
@@ -41,7 +41,7 @@ function AnalysedGame({ game }: { game: SavedGame }) {
 
   const player = (color: Color) => {
     const isBot = color !== game.playerColor
-    const accuracy = reviews && accuracyOf(reviews, color)
+    const accuracy = positions && reviews && accuracyOf(reviews, positions, color)
     return (
       <div className="player">
         {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
```

- [x] **Passo 4: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 114 testes unitários e 136 de navegador passam.

- [x] **Passo 5: commit**

```bash
git add src
git commit -m "feat: precisão ponderada pelos lances decisivos"
```

---

### Tarefa 2: uso sem internet e instalação

**Arquivos:**
- Criar: `src/offline/manifest.ts`, `src/offline/plugin.ts`, `src/offline/service-worker.js`, `src/offline/register.ts`, `src/storage/persist.ts`, `scripts/icons.mjs`, `public/manifest.webmanifest`
- Modificar: `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `index.html`, `package.json`, `.gitignore`, `playwright.config.ts`, `src/ui/useAutosave.ts`, `src/ui/HistoryScreen.tsx`, `src/ui/LoadingScreen.tsx`
- Testar: `src/offline/manifest.test.ts`, `e2e/offline.spec.ts`, `e2e/history.spec.ts`

**Interfaces:**
- Consome: `saveGame` (etapa 4) e os arquivos de `public/engines` (etapa 2).
- Produz:
  - `offlineManifest(files, version): OfflineManifest`, com `precache` e `onDemand`
  - `offline()`, plugin do Vite que gera `dist/sw.js` no build
  - `registerServiceWorker()`, chamado em `main.tsx`
  - `persistStorage()` e `isPersisted()`
  - ícones em `public/icons/180.png`, `192.png` e `512.png`, gerados no build

O service worker guarda o site e o Stockfish na primeira visita. O Maia-3 e seu runtime, que somam 25 MB, são guardados quando o primeiro bot de Maia-3 é aberto. Ficam em um cache separado, que sobrevive às versões novas do site enquanto o arquivo não mudar.

Nos testes de navegador, o service worker fica bloqueado: ele responderia antes de `page.route`, e os testes não conseguiriam trocar o motor. O teste offline o libera e usa um servidor próprio, que é desligado no meio do teste. Só assim a falta de internet vale também para o service worker.

- [x] **Passo 1: escrever os testes de navegador**

`e2e/offline.spec.ts`:

```ts
import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { square, tapMove } from './helpers'

test.use({ serviceWorkers: 'allow' })

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
}

/** Um servidor só deste teste, que pode ser desligado para simular a falta de internet. */
async function serveSite(): Promise<{ url: string; stop: () => Promise<void> }> {
  const server: Server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const file = join('dist', path === '/' ? 'index.html' : decodeURIComponent(path))
    try {
      const body = await readFile(file)
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
      response.end(body)
    } catch {
      response.writeHead(404)
      response.end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections()
        server.close(() => resolve())
      }),
  }
}

async function choose(page: Page, url: string, bot: string) {
  await page.goto(url)
  await page.getByText(bot, { exact: true }).click()
  await page.getByText('Brancas', { exact: true }).click()
  await page.getByText('Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

test('joga e analisa uma partida sem internet, depois da primeira visita', async ({ page }) => {
  test.setTimeout(120_000)
  const site = await serveSite()
  await page.goto(site.url)
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)

  // A primeira partida contra um bot de Maia-3 baixa o modelo, que fica guardado.
  await choose(page, site.url, 'Nina')
  await expect(square(page, 'e2')).toBeVisible({ timeout: 60_000 })
  await site.stop()

  await page.reload()
  await choose(page, site.url, 'Nina')
  await tapMove(page, 'e2', 'e4')
  await expect(page.getByRole('list', { name: 'Lances' }).getByRole('button')).toHaveCount(2, { timeout: 20_000 })
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()

  // A análise usa o Stockfish, guardado na primeira visita.
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.locator('.graph')).toBeVisible({ timeout: 30_000 })
})

test('explica que o primeiro jogo contra um bot de Maia-3 precisa de internet', async ({ page, context }) => {
  const site = await serveSite()
  await page.goto(site.url)
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)
  await site.stop()
  await context.setOffline(true)

  await choose(page, site.url, 'Beto')
  await expect(page.getByRole('alert')).toContainText('Você está sem internet')
})
```

`e2e/history.spec.ts`:

```diff
--- a/e2e/history.spec.ts
+++ b/e2e/history.spec.ts
@@ -52,3 +52,16 @@ test('a escolha mostra o placar e lembra cor e tempo', async ({ page }) => {
   await page.getByText('Karina', { exact: true }).click()
   await expect(page.getByText('Placar: 0 vitórias, 0 empates, 1 derrota.')).toBeVisible()
 })
+
+for (const persisted of [false, true]) {
+  test(`${persisted ? 'não sugere' : 'sugere'} a tela inicial quando o navegador ${persisted ? 'protege' : 'pode apagar'} as partidas`, async ({ page }) => {
+    await page.addInitScript((value) => {
+      for (const name of ['persisted', 'persist'])
+        Object.defineProperty(StorageManager.prototype, name, { value: async () => value })
+    }, persisted)
+    await resignQuickly(page, 'Karina')
+    await page.goto('/#/historico')
+    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
+    await expect(page.getByText('adicione o site à tela inicial')).toHaveCount(persisted ? 0 : 1)
+  })
+}
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 12 falham e 140 passam. Ainda não há service worker nem aviso no histórico. O teste "não sugere a tela inicial" já passa, porque o aviso ainda não existe.

- [x] **Passo 3: escrever o teste unitário**

`src/offline/manifest.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { offlineManifest } from './manifest'

describe('offlineManifest', () => {
  const files = [
    'index.html',
    'assets/index-abc.js',
    'assets/index-abc.js.map',
    'assets/ort-wasm-simd-threaded-def.wasm',
    'engines/maia3-5m.fp16.onnx',
    'engines/stockfish-19-lite-single.wasm',
    'manifest.webmanifest',
    'sw.js',
  ]

  it('baixa o site e o Stockfish na instalação, e o Maia-3 só quando for usado', () => {
    expect(offlineManifest(files, 'v1')).toEqual({
      version: 'v1',
      precache: ['./', 'assets/index-abc.js', 'engines/stockfish-19-lite-single.wasm', 'manifest.webmanifest'],
      onDemand: ['assets/ort-wasm-simd-threaded-def.wasm', 'engines/maia3-5m.fp16.onnx'],
    })
  })
})
```

- [x] **Passo 4: ver o teste unitário falhar**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './manifest'`. Os outros 114 passam.

- [x] **Passo 5: criar o service worker e o plugin que o gera**

`src/offline/manifest.ts`:

```ts
/** Lista de arquivos que o service worker recebe no build. */
export type OfflineManifest = {
  /** Muda a cada build com conteúdo diferente, e assim o navegador instala a versão nova. */
  version: string
  /** Baixados na instalação, para o site abrir sem internet. */
  precache: string[]
  /** Guardados só quando o site pede pela primeira vez. */
  onDemand: string[]
}

/** O Maia-3 e seu runtime somam 25 MB e só servem a quem joga contra um bot de Maia-3. */
const ON_DEMAND = [/^engines\/maia3-.*\.onnx$/, /^assets\/ort-wasm.*\.wasm$/]

/** Separa os arquivos do build. A página inicial entra como "./", o endereço que o navegador pede. */
export function offlineManifest(files: string[], version: string): OfflineManifest {
  const served = files.filter((file) => !file.endsWith('.map') && file !== 'sw.js' && file !== 'index.html')
  const onDemand = served.filter((file) => ON_DEMAND.some((pattern) => pattern.test(file)))
  return { version, precache: ['./', ...served.filter((file) => !onDemand.includes(file))], onDemand }
}
```

`src/offline/service-worker.js`:

```js
// No build, src/offline/plugin.ts troca o marcador da linha abaixo pela lista de arquivos.
const { version, precache, onDemand } = self.__OFFLINE__
const SITE = `site-${version}`
/** O Maia-3 fica de uma versão para a outra enquanto o arquivo for o mesmo, para não baixar 25 MB de novo. */
const ENGINES = 'motores'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SITE).then((cache) => cache.addAll(precache)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== SITE && name !== ENGINES) await caches.delete(name)
      const keep = onDemand.map((path) => new URL(path, self.registration.scope).href)
      const engines = await caches.open(ENGINES)
      for (const request of await engines.keys()) if (!keep.includes(request.url)) await engines.delete(request)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length)
  event.respondWith(onDemand.includes(path) ? fromEngines(event) : fromSite(event.request))
})

async function fromSite(request) {
  const cache = await caches.open(SITE)
  const key = request.mode === 'navigate' ? new URL('./', self.registration.scope).href : request
  return (await cache.match(key, { ignoreSearch: true })) ?? fetch(request)
}

async function fromEngines(event) {
  const cache = await caches.open(ENGINES)
  const cached = await cache.match(event.request)
  if (cached) return cached
  const response = await fetch(event.request)
  // A página recebe a resposta enquanto ela é guardada, e a barra de progresso continua andando.
  if (response.ok) event.waitUntil(cache.put(event.request, response.clone()))
  return response
}
```

`src/offline/plugin.ts`:

```ts
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'
import { offlineManifest } from './manifest.ts'

/** Gera o sw.js no build, com a lista de arquivos e uma versão tirada do conteúdo deles. */
export function offline(): Plugin {
  let root = ''
  let publicDir = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      root = config.root
      publicDir = config.publicDir
    },
    async generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const files: string[] = []
      for (const [name, item] of Object.entries(bundle)) {
        files.push(name)
        hash.update(name).update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const path of await listFiles(publicDir)) {
        const name = relative(publicDir, path).split(sep).join('/')
        files.push(name)
        hash.update(name).update(await readFile(path))
      }
      const template = await readFile(join(root, 'src/offline/service-worker.js'), 'utf8')
      const manifest = offlineManifest(files.sort(), hash.update(template).digest('hex').slice(0, 12))
      const source = template.replace('self.__OFFLINE__', JSON.stringify(manifest))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

async function listFiles(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true, recursive: true }).catch(() => [])
  return entries.filter((entry) => entry.isFile() && entry.name !== '.DS_Store').map((entry) => join(entry.parentPath, entry.name))
}
```

`src/offline/register.ts`:

```ts
/** Só no site compilado: em desenvolvimento, o service worker mostraria arquivos antigos. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => console.error(error))
  })
}
```

O plugin é importado com a extensão `.ts`. Sem ela, o Vite avisa a cada build que o carregador nativo de configuração não aceitará esse import no futuro.

`vite.config.ts`:

```diff
--- a/vite.config.ts
+++ b/vite.config.ts
@@ -1,8 +1,9 @@
 import react from '@vitejs/plugin-react'
 import { defineConfig } from 'vitest/config'
+import { offline } from './src/offline/plugin.ts'
 
 export default defineConfig({
-  plugins: [react()],
+  plugins: [react(), offline()],
   test: {
     projects: [
       { test: { name: 'unit', include: ['src/**/*.test.ts'] } },
```

`tsconfig.json`:

```diff
--- a/tsconfig.json
+++ b/tsconfig.json
@@ -9,6 +9,7 @@
     "noUnusedLocals": true,
     "noUnusedParameters": true,
     "noEmit": true,
+    "allowImportingTsExtensions": true,
     "skipLibCheck": true,
     "types": ["vite/client", "node"]
   },
```

`src/main.tsx`:

```diff
--- a/src/main.tsx
+++ b/src/main.tsx
@@ -1,6 +1,7 @@
 import { StrictMode } from 'react'
 import { createRoot } from 'react-dom/client'
 import { App } from './App'
+import { registerServiceWorker } from './offline/register'
 import './styles.css'
 
 createRoot(document.getElementById('root')!).render(
@@ -8,3 +9,5 @@ createRoot(document.getElementById('root')!).render(
     <App />
   </StrictMode>,
 )
+
+registerServiceWorker()
```

`playwright.config.ts`:

```diff
--- a/playwright.config.ts
+++ b/playwright.config.ts
@@ -5,7 +5,8 @@ const desktop = { width: 1440, height: 900 }
 
 export default defineConfig({
   testDir: 'e2e',
-  use: { baseURL: 'http://localhost:4173' },
+  // O service worker responderia antes de page.route, e os testes não conseguiriam trocar o motor. O teste offline o liga.
+  use: { baseURL: 'http://localhost:4173', serviceWorkers: 'block' },
   projects: [
     { name: 'celular-chromium', use: { browserName: 'chromium', viewport: phone, hasTouch: true } },
     { name: 'computador-chromium', use: { browserName: 'chromium', viewport: desktop } },
```

- [x] **Passo 6: ícones e manifesto de instalação**

Os ícones são gerados no build, sem biblioteca de imagem: um peão verde sobre o fundo do site.

`scripts/icons.mjs`:

```js
import { mkdir, writeFile } from 'node:fs/promises'
import { crc32, deflateSync } from 'node:zlib'

const BACKGROUND = [0x30, 0x2e, 0x2b]
const PAWN = [0x81, 0xb6, 0x4c]
/** Amostras por lado de cada pixel, para suavizar as bordas. */
const SAMPLES = 4

/** Silhueta de um peão, em coordenadas de 0 a 1. Fica no círculo central que os ícones mascarados preservam. */
function isPawn(x, y) {
  const dx = Math.abs(x - 0.5)
  const head = dx ** 2 + (y - 0.33) ** 2 <= 0.095 ** 2
  const collar = y >= 0.42 && y <= 0.47 && dx <= 0.11
  const body = y >= 0.45 && y <= 0.66 && dx <= 0.06 + (y - 0.45) * 0.6
  const base = y >= 0.64 && y <= 0.72 && dx <= 0.2
  return head || collar || body || base
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function png(size) {
  const rows = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    rows[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < SAMPLES; sy++)
        for (let sx = 0; sx < SAMPLES; sx++)
          if (isPawn((x + (sx + 0.5) / SAMPLES) / size, (y + (sy + 0.5) / SAMPLES) / size)) hits++
      const share = hits / SAMPLES ** 2
      for (let channel = 0; channel < 3; channel++)
        rows[y * (size * 3 + 1) + 1 + x * 3 + channel] = Math.round(
          BACKGROUND[channel] + (PAWN[channel] - BACKGROUND[channel]) * share,
        )
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

const folder = new URL('../public/icons/', import.meta.url)
await mkdir(folder, { recursive: true })
for (const size of [180, 192, 512]) await writeFile(new URL(`${size}.png`, folder), png(size))
```

`public/manifest.webmanifest`:

```json
{
  "name": "Treino de xadrez",
  "short_name": "Xadrez",
  "description": "Jogue xadrez contra bots no seu nível, sem conta e sem internet.",
  "lang": "pt-BR",
  "start_url": ".",
  "scope": ".",
  "display": "standalone",
  "background_color": "#302E2B",
  "theme_color": "#302E2B",
  "icons": [
    { "src": "icons/192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "icons/512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

`index.html`:

```diff
--- a/index.html
+++ b/index.html
@@ -4,6 +4,10 @@
     <meta charset="UTF-8" />
     <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
     <meta name="theme-color" content="#302E2B" />
+    <meta name="apple-mobile-web-app-title" content="Xadrez" />
+    <link rel="manifest" href="/manifest.webmanifest" />
+    <link rel="icon" href="/icons/192.png" />
+    <link rel="apple-touch-icon" href="/icons/180.png" />
     <title>Treino de xadrez</title>
   </head>
   <body>
```

`package.json`:

```diff
--- a/package.json
+++ b/package.json
@@ -8,7 +8,7 @@
     "engines": "node scripts/copy-engines.mjs && node scripts/fetch-maia.mjs",
     "predev": "npm run engines",
     "dev": "vite",
-    "prebuild": "npm run engines",
+    "prebuild": "npm run engines && node scripts/icons.mjs",
     "build": "tsc --noEmit && vite build",
     "preview": "vite preview",
     "phone": "npm run build && node tools/phone.mjs",
```

`.gitignore`:

```diff
--- a/.gitignore
+++ b/.gitignore
@@ -1,5 +1,6 @@
 node_modules
 dist
 public/engines
+public/icons
 test-results
 playwright-report
```

- [x] **Passo 7: proteger o histórico e explicar a falta de internet**

O Safari pode apagar os dados de um site que fica 7 dias sem ser aberto. Pedir armazenamento persistente evita isso em vários navegadores, e o site instalado na tela inicial fica fora dessa regra.

`src/storage/persist.ts`:

```ts
/** Pede ao navegador para não apagar os dados do site sozinho. Alguns navegadores perguntam antes. */
export async function persistStorage(): Promise<void> {
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
}

/** Se o navegador garante que não apaga os dados do site para liberar espaço. */
export async function isPersisted(): Promise<boolean> {
  return (await navigator.storage?.persisted?.()) ?? false
}
```

`src/ui/useAutosave.ts`:

```diff
--- a/src/ui/useAutosave.ts
+++ b/src/ui/useAutosave.ts
@@ -2,6 +2,7 @@ import { useEffect, useRef, useState } from 'react'
 import type { GameState } from '../game/game'
 import { worthSaving, type SavedGame } from '../game/savedGame'
 import { saveGame } from '../storage/db'
+import { persistStorage } from '../storage/persist'
 
 const CLOCK_SAVE_MS = 5_000
 
@@ -13,11 +14,17 @@ export function useAutosave({ id, version, startedAt }: SavedGame, game: GameSta
   const [failed, setFailed] = useState(false)
   const latest = useRef(game)
   latest.current = game
+  const askedToPersist = useRef(false)
 
   const save = () => {
     if (!worthSaving(latest.current)) return
     saveGame({ ...latest.current, id, version, startedAt, savedAt: Date.now() }).then(
-      () => setFailed(false),
+      () => {
+        setFailed(false)
+        if (askedToPersist.current) return
+        askedToPersist.current = true
+        persistStorage().catch((error) => console.error(error))
+      },
       (error) => {
         console.error(error)
         setFailed(true)
```

`src/ui/HistoryScreen.tsx`:

```diff
--- a/src/ui/HistoryScreen.tsx
+++ b/src/ui/HistoryScreen.tsx
@@ -3,6 +3,7 @@ import { botById, BOTS, ratingLabel } from '../bots/catalog'
 import { toPgn } from '../game/pgn'
 import type { SavedGame } from '../game/savedGame'
 import { deleteAllGames, deleteGame, listGames } from '../storage/db'
+import { isPersisted } from '../storage/persist'
 import { Avatar } from './Avatar'
 import { resultLabel } from './labels'
 import { paths } from './route'
@@ -15,6 +16,7 @@ export function HistoryScreen() {
   const [botId, setBotId] = useState('')
   const [deleteFailed, setDeleteFailed] = useState(false)
   const games = useSaved(listGames, String(version))
+  const persisted = useSaved(isPersisted, 'persisted')
 
   const remove = (action: Promise<void>) => {
     action.then(
@@ -37,6 +39,12 @@ export function HistoryScreen() {
       {games === null && <p role="alert">O navegador não deixou ler as partidas guardadas.</p>}
       {deleteFailed && <p role="alert">Não foi possível apagar. Tente de novo.</p>}
       {games?.length === 0 && <p>Suas partidas aparecem aqui. Elas ficam guardadas só neste navegador.</p>}
+      {games && games.length > 0 && persisted === false && (
+        <p className="hint">
+          O navegador pode apagar estas partidas se o site ficar muitos dias sem ser aberto. Para evitar, adicione o
+          site à tela inicial.
+        </p>
+      )}
       {games && games.length > 0 && (
         <div className="history-tools">
           <label>
```

`src/ui/LoadingScreen.tsx`:

```diff
--- a/src/ui/LoadingScreen.tsx
+++ b/src/ui/LoadingScreen.tsx
@@ -41,7 +41,11 @@ export function LoadingScreen({ bot, onReady, onUseStockfish, onExit }: LoadingS
       {failed ? (
         <div role="alert">
           <h1>{bot.name} não conseguiu chegar</h1>
-          <p>O primeiro jogo contra este bot precisa baixar até 26 MB. Confira sua conexão e tente de novo.</p>
+          <p>
+            {navigator.onLine
+              ? 'O primeiro jogo contra este bot precisa baixar até 26 MB. Confira sua conexão e tente de novo.'
+              : 'Você está sem internet. O primeiro jogo contra este bot precisa baixar até 26 MB. Depois disso, ele funciona sem conexão.'}
+          </p>
           <p>
             Você também pode jogar agora com o Stockfish no lugar deste bot.{' '}
             {tooStrong
```

- [x] **Passo 8: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 115 testes unitários e 152 de navegador passam.

- [x] **Passo 9: commit**

```bash
git add .gitignore index.html package.json playwright.config.ts tsconfig.json vite.config.ts public/manifest.webmanifest scripts src e2e
git commit -m "feat: uso sem internet e instalação na tela inicial"
```

---

### Tarefa 3: acessibilidade

**Arquivos:**
- Criar: `src/ui/speech.ts`, `e2e/contrast.ts`
- Modificar: `src/ui/Board.tsx`, `src/ui/GameScreen.tsx`, `src/ui/SetupScreen.tsx`, `src/styles.css`
- Testar: `src/ui/speech.test.ts`, `e2e/accessibility.spec.ts`

**Interfaces:**
- Consome: `legalTargets` (etapa 1).
- Produz:
  - `spokenMove(san): string`, como "cavalo para f3"
  - `describeSquare(fen, square): string`, como "e2, peão branco"
  - `stepSquare(square, key, orientation): Square`
  - `lowContrast(page): Promise<string[]>`, para os testes de navegador
  - o tabuleiro com `role="application"` e nome "Tabuleiro"

O tabuleiro recebe foco pelo Tab. As setas escolhem a casa, Enter pega e solta a peça, e Esc cancela. Uma região invisível diz o que há na casa. O cursor do teclado só aparece com foco de teclado, para não ficar no tabuleiro de quem usa mouse ou dedo.

A medição de contraste encontrou três problemas, corrigidos aqui:

| Texto | Antes | Correção |
|---|---|---|
| Coordenadas nas casas escuras | 2,8:1 | Verde quase preto, 4,7:1 |
| Nomes das faixas Intermediate, Master e Grandmaster | de 3,3:1 a 4,3:1 | Texto branco e a cor da faixa em uma marca ao lado |
| Lance anunciado ao leitor de tela | "Karina jogou Nf6" | "Karina jogou cavalo para f6" |

- [x] **Passo 1: escrever os testes de navegador**

`e2e/contrast.ts`:

```ts
import type { Page } from '@playwright/test'

/**
 * Textos visíveis com contraste abaixo do mínimo AA: 4,5:1, ou 3:1 para texto grande.
 * O fundo é o que está de fato atrás do centro do texto, somando camadas transparentes.
 */
export function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number]
    const parse = (color: string): Rgba => {
      const [r = 0, g = 0, b = 0, a = 1] = color.match(/[\d.]+/g)?.map(Number) ?? []
      return [r, g, b, a]
    }
    const over = (top: Rgba, bottom: number[]) => bottom.map((value, index) => top[index] * top[3] + value * (1 - top[3]))
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((value) => {
        const channel = value / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** Camadas do próprio texto para baixo. O que estiver por cima esconde o texto e não conta. */
    const backgroundAt = (target: Element, x: number, y: number) => {
      const stack = document.elementsFromPoint(x, y)
      const ancestors: Element[] = []
      for (let element: Element | null = target; element; element = element.parentElement) ancestors.push(element)
      const below = stack.includes(target) ? stack.slice(stack.indexOf(target)) : ancestors
      const layers: Rgba[] = []
      for (const element of below) {
        const color = parse(getComputedStyle(element).backgroundColor)
        if (color[3] > 0) layers.push(color)
        if (color[3] === 1) break
      }
      return layers.reverse().reduce<number[]>((below, layer) => over(layer, below), [255, 255, 255])
    }

    const problems = new Set<string>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement
      const text = node.textContent?.trim()
      if (!element || !text || element.closest('.visually-hidden, [aria-hidden="true"]')) continue
      const style = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
      if (box.width === 0 || style.visibility === 'hidden' || y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue
      const background = backgroundAt(element, x, y)
      const [light, dark] = [luminance(over(parse(style.color), background)), luminance(background)].sort((a, b) => b - a)
      const ratio = (light + 0.05) / (dark + 0.05)
      const size = parseFloat(style.fontSize)
      const large = size >= 24 || (Number(style.fontWeight) >= 700 && size >= 18.66)
      if (ratio < (large ? 3 : 4.5)) problems.add(`"${text.slice(0, 30)}": ${ratio.toFixed(2)}:1`)
    }
    return [...problems]
  })
}
```

`e2e/accessibility.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'
import { lowContrast } from './contrast'
import { moves, start, tapMove } from './helpers'

const announcement = (page: Page) => page.locator('.board > p[aria-live]')

test('move as peças pelo teclado e diz o que há em cada casa', async ({ page }) => {
  await start(page)
  const board = page.getByRole('application', { name: 'Tabuleiro' })
  await board.focus()
  await page.keyboard.press('Enter')
  await expect(announcement(page)).toHaveText('e2, peão branco, escolhida')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(announcement(page)).toHaveText('e4, vazia, lance possível')
  await page.keyboard.press('Enter')
  await expect(moves(page).first()).toHaveText('e4')
  await expect(moves(page)).toHaveCount(2)
})

test('Esc desfaz a escolha da peça', async ({ page }) => {
  await start(page)
  await page.getByRole('application', { name: 'Tabuleiro' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(announcement(page)).toHaveText('e2, peão branco')
})

test('anuncia os lances com nomes de peças', async ({ page }) => {
  await start(page)
  await tapMove(page, 'g1', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await expect(page.getByRole('complementary').locator('[aria-live]').first()).toHaveText(/^Karina jogou (peão|cavalo|bispo|torre|dama|rei|roque)/)
})

test('textos e botões legíveis e fáceis de tocar em todas as telas', async ({ page }) => {
  test.setTimeout(60_000)
  const check = async () => {
    expect(await lowContrast(page)).toEqual([])
    for (const target of await page.locator('button:visible, .button:visible, select:visible, nav a:visible').all()) {
      const box = await target.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0), await target.innerText()).toBeGreaterThanOrEqual(44)
    }
  }

  await page.goto('/')
  await check()
  await start(page)
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await check()
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.locator('.graph')).toBeVisible()
  await check()
  await page.goto('/#/historico')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await check()
})
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 16 falham e 152 passam, porque o tabuleiro ainda não recebe foco e os textos acima estão abaixo do contraste.

- [x] **Passo 3: escrever os testes unitários**

`src/ui/speech.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { START_FEN } from '../game/game'
import { describeSquare, spokenMove, stepSquare } from './speech'

describe('spokenMove', () => {
  it.each([
    ['e4', 'peão para e4'],
    ['Nf3', 'cavalo para f3'],
    ['exd5', 'peão de e captura em d5'],
    ['Nbd7', 'cavalo de b para d7'],
    ['Qxf7#', 'dama captura em f7, xeque-mate'],
    ['Bb5+', 'bispo para b5, xeque'],
    ['e8=Q+', 'peão para e8, promove a dama, xeque'],
    ['O-O', 'roque pequeno'],
    ['O-O-O+', 'roque grande, xeque'],
  ])('%s vira "%s"', (san, spoken) => expect(spokenMove(san)).toBe(spoken))
})

describe('describeSquare', () => {
  it('diz a peça e a cor, ou que a casa está vazia', () => {
    expect(describeSquare(START_FEN, 'e2')).toBe('e2, peão branco')
    expect(describeSquare(START_FEN, 'd8')).toBe('d8, dama preta')
    expect(describeSquare(START_FEN, 'e4')).toBe('e4, vazia')
  })
})

describe('stepSquare', () => {
  it('segue as setas como o jogador vê o tabuleiro', () => {
    expect(stepSquare('e2', 'ArrowUp', 'w')).toBe('e3')
    expect(stepSquare('e2', 'ArrowRight', 'w')).toBe('f2')
    expect(stepSquare('e7', 'ArrowUp', 'b')).toBe('e6')
    expect(stepSquare('e7', 'ArrowRight', 'b')).toBe('d7')
  })

  it('para na borda', () => {
    expect(stepSquare('h8', 'ArrowUp', 'w')).toBe('h8')
    expect(stepSquare('a1', 'ArrowLeft', 'w')).toBe('a1')
  })
})
```

- [x] **Passo 4: ver os testes unitários falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './speech'`. Os outros 115 passam.

- [x] **Passo 5: implementar**

`src/ui/speech.ts`:

```ts
import { Chess, type Square } from 'chess.js'
import type { Color } from '../game/clock'

const PIECES: Record<string, { name: string; white: string; black: string }> = {
  p: { name: 'peão', white: 'branco', black: 'preto' },
  n: { name: 'cavalo', white: 'branco', black: 'preto' },
  b: { name: 'bispo', white: 'branco', black: 'preto' },
  r: { name: 'torre', white: 'branca', black: 'preta' },
  q: { name: 'dama', white: 'branca', black: 'preta' },
  k: { name: 'rei', white: 'branco', black: 'preto' },
}

/** Um lance em SAN do jeito que um leitor de tela consegue falar, como "cavalo para f3". */
export function spokenMove(san: string): string {
  const ending = san.endsWith('#') ? ', xeque-mate' : san.endsWith('+') ? ', xeque' : ''
  const move = san.replace(/[+#]$/, '')
  if (move === 'O-O') return `roque pequeno${ending}`
  if (move === 'O-O-O') return `roque grande${ending}`
  const [, piece = 'P', from, capture, to, promotion] = move.match(/^([NBRQK])?([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([NBRQ]))?$/) ?? []
  if (!to) return san
  const parts = [PIECES[piece.toLowerCase()].name]
  if (from) parts.push(`de ${from}`)
  parts.push(capture ? `captura em ${to}` : `para ${to}`)
  const promoted = promotion ? `, promove a ${PIECES[promotion.toLowerCase()].name}` : ''
  return parts.join(' ') + promoted + ending
}

/** O que há em uma casa, como "e2, peão branco" ou "e4, vazia". */
export function describeSquare(fen: string, square: Square): string {
  const piece = new Chess(fen).get(square)
  if (!piece) return `${square}, vazia`
  const { name, white, black } = PIECES[piece.type]
  return `${square}, ${name} ${piece.color === 'w' ? white : black}`
}

const STEPS: Record<string, [file: number, rank: number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/** Casa vizinha na direção da seta, como o jogador vê o tabuleiro. Fica parada na borda. */
export function stepSquare(square: Square, key: string, orientation: Color): Square {
  const [file, rank] = STEPS[key] ?? [0, 0]
  const sign = orientation === 'w' ? 1 : -1
  const nextFile = Math.min(7, Math.max(0, square.charCodeAt(0) - 97 + file * sign))
  const nextRank = Math.min(8, Math.max(1, Number(square[1]) + rank * sign))
  return `${String.fromCharCode(97 + nextFile)}${nextRank}` as Square
}
```

`src/ui/Board.tsx`:

```diff
--- a/src/ui/Board.tsx
+++ b/src/ui/Board.tsx
@@ -1,8 +1,9 @@
-import { useState, type CSSProperties } from 'react'
-import type { Square } from 'chess.js'
+import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
+import { Chess, type Square } from 'chess.js'
 import { Chessboard } from 'react-chessboard'
 import type { Color } from '../game/clock'
 import { checkedKing, legalTargets } from '../game/game'
+import { describeSquare, stepSquare } from './speech'
 
 type BoardProps = {
   fen: string
@@ -23,6 +24,7 @@ const MOVE_DOT: CSSProperties = { backgroundImage: 'radial-gradient(circle, rgb(
 const CAPTURE_RING: CSSProperties = {
   backgroundImage: 'radial-gradient(circle, transparent 62%, rgb(0 0 0 / 0.2) 64%)',
 }
+const CURSOR: CSSProperties = { boxShadow: 'inset 0 0 0 4px #1f6feb' }
 
 const PROMOTIONS = [
   { piece: 'q', label: 'Dama' },
@@ -35,6 +37,11 @@ export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMov
   // A seleção vale só para a posição em que foi feita: um lance novo a descarta.
   const [selection, setSelection] = useState<{ fen: string; from: Square } | null>(null)
   const [promotion, setPromotion] = useState<{ fen: string; move: string } | null>(null)
+  // Casa escolhida pelas setas do teclado. Só aparece com o tabuleiro em foco.
+  const [cursor, setCursor] = useState<Square | null>(null)
+  const [focused, setFocused] = useState(false)
+  const boardRef = useRef<HTMLDivElement>(null)
+  const helpId = useId()
 
   const selected = movable && selection?.fen === fen ? selection.from : null
   const promoting = movable && promotion?.fen === fen ? promotion.move : null
@@ -54,6 +61,32 @@ export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMov
 
   const isMovable = (pieceType: string | undefined) => movable !== null && pieceType?.[0] === movable
 
+  /** Toque, clique ou Enter em uma casa: move a peça escolhida ou escolhe outra. */
+  const activate = (square: Square, pieceType: string | undefined) => {
+    if (selected && tryMove(selected, square)) return
+    const reselect = isMovable(pieceType) && square !== selected
+    setSelection(reselect ? { fen, from: square } : null)
+  }
+
+  const onKeyDown = (event: KeyboardEvent) => {
+    const current = cursor ?? (orientation === 'w' ? 'e2' : 'e7')
+    if (event.key.startsWith('Arrow')) setCursor(stepSquare(current, event.key, orientation))
+    else if (event.key === 'Enter' || event.key === ' ') {
+      const piece = new Chess(fen).get(current)
+      activate(current, piece ? piece.color + piece.type.toUpperCase() : undefined)
+    } else if (event.key === 'Escape') setSelection(null)
+    else return
+    event.preventDefault()
+    setFocused(true)
+  }
+
+  const shown = focused ? (cursor ?? (orientation === 'w' ? 'e2' : 'e7')) : null
+  const announcement = shown
+    ? describeSquare(fen, shown) +
+      (shown === selected ? ', escolhida' : '') +
+      (targets.some(({ to }) => to === shown) ? ', lance possível' : '')
+    : ''
+
   const styles: Record<string, CSSProperties> = {}
   if (lastMove) styles[lastMove.slice(0, 2)] = styles[lastMove.slice(2, 4)] = HIGHLIGHT
   const king = checkedKing(fen)
@@ -61,9 +94,27 @@ export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMov
   if (hintSquare) styles[hintSquare] = HINT
   if (selected) styles[selected] = HIGHLIGHT
   for (const { to, capture } of targets) styles[to] = { ...styles[to], ...(capture ? CAPTURE_RING : MOVE_DOT) }
+  if (shown) styles[shown] = { ...styles[shown], ...CURSOR }
 
   return (
-    <div className="board">
+    <div
+      className="board"
+      ref={boardRef}
+      tabIndex={0}
+      role="application"
+      aria-label="Tabuleiro"
+      aria-describedby={helpId}
+      onKeyDown={onKeyDown}
+      // Com o mouse ou o dedo, o foco não mostra a casa escolhida pelo teclado.
+      onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
+      onBlur={() => setFocused(false)}
+    >
+      <p id={helpId} className="visually-hidden">
+        Use as setas para escolher uma casa, Enter para pegar ou soltar a peça e Esc para cancelar.
+      </p>
+      <p className="visually-hidden" aria-live="polite">
+        {announcement}
+      </p>
       <Chessboard
         options={{
           id: 'tabuleiro',
@@ -72,7 +123,8 @@ export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMov
           lightSquareStyle: { backgroundColor: '#EBECD0' },
           darkSquareStyle: { backgroundColor: '#739552' },
           lightSquareNotationStyle: { color: '#4B6B2F' },
-          darkSquareNotationStyle: { color: '#EBECD0' },
+          // Contraste de 4,7:1 sobre a casa escura. O tom claro de antes ficava em 2,8:1.
+          darkSquareNotationStyle: { color: '#16260C' },
           squareStyles: styles,
           animationDurationInMs: 200,
           allowDrawingArrows: false,
@@ -84,21 +136,31 @@ export function Board({ fen, orientation, movable, lastMove, hintSquare, hintMov
           onPieceDrag: ({ square }) => setSelection({ fen, from: square as Square }),
           onPieceDrop: ({ sourceSquare, targetSquare }) =>
             targetSquare !== null && tryMove(sourceSquare as Square, targetSquare as Square),
-          onSquareClick: ({ piece, square }) => {
-            if (selected && tryMove(selected, square as Square)) return
-            const reselect = isMovable(piece?.pieceType) && square !== selected
-            setSelection(reselect ? { fen, from: square as Square } : null)
-          },
+          onSquareClick: ({ piece, square }) => activate(square as Square, piece?.pieceType),
         }}
       />
       {promoting && (
         <div className="promotion" role="dialog" aria-label="Escolha a peça da promoção">
-          {PROMOTIONS.map(({ piece, label }) => (
-            <button key={piece} onClick={() => onMove(promoting + piece)}>
+          {PROMOTIONS.map(({ piece, label }, index) => (
+            <button
+              key={piece}
+              autoFocus={index === 0}
+              onClick={() => {
+                onMove(promoting + piece)
+                boardRef.current?.focus()
+              }}
+            >
               {label}
             </button>
           ))}
-          <button onClick={() => setPromotion(null)}>Cancelar</button>
+          <button
+            onClick={() => {
+              setPromotion(null)
+              boardRef.current?.focus()
+            }}
+          >
+            Cancelar
+          </button>
         </div>
       )}
     </div>
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -5,6 +5,7 @@ import { fenAt } from '../game/game'
 import type { SavedGame } from '../game/savedGame'
 import { Avatar } from './Avatar'
 import { Board } from './Board'
+import { spokenMove } from './speech'
 import { EvaluationBar } from './EvaluationBar'
 import { formatClock, resultLabel } from './labels'
 import { MoveList } from './MoveList'
@@ -105,7 +106,7 @@ export function GameScreen({ initial, onRematch, onExit }: GameScreenProps) {
 
       <aside className="side panel">
         <p className="visually-hidden" aria-live="polite">
-          {lastSan && `${botThinking ? 'Você jogou' : `${bot.name} jogou`} ${lastSan}`}
+          {lastSan && `${botThinking ? 'Você jogou' : `${bot.name} jogou`} ${spokenMove(lastSan)}`}
         </p>
         {engineFailed && (
           <div className="status" role="alert">
```

`src/ui/SetupScreen.tsx`:

```diff
--- a/src/ui/SetupScreen.tsx
+++ b/src/ui/SetupScreen.tsx
@@ -52,7 +52,9 @@ export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }
       <div className="tiers">
         {(Object.keys(TIERS) as BotTier[]).map((tier) => (
           <fieldset key={tier} className="panel">
-            <legend style={{ color: TIERS[tier].color }}>
+            <legend>
+              {/* A cor da faixa fica na marca. No texto, várias cores ficariam abaixo do contraste mínimo. */}
+              <span className="tier-mark" style={{ background: TIERS[tier].color }} aria-hidden="true" />
               {TIERS[tier].label} <small>{TIERS[tier].range}</small>
             </legend>
             <div className="bots">
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -485,6 +485,19 @@ select {
   touch-action: none;
 }
 
+.board:focus-visible {
+  outline: 3px solid #1f6feb;
+  outline-offset: 2px;
+}
+
+.tier-mark {
+  display: inline-block;
+  width: 12px;
+  height: 12px;
+  margin-right: 8px;
+  border-radius: 3px;
+}
+
 .player {
   display: flex;
   align-items: center;
```

- [x] **Passo 6: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 127 testes unitários e 168 de navegador passam.

- [ ] **Passo 7: ouvir o site com o VoiceOver**

No Mac, ligue o VoiceOver com Cmd+F5 e abra `npm run dev`. Confira:

- o Tab chega ao tabuleiro, e o VoiceOver lê "Tabuleiro" e a instrução das setas;
- ao mover pelas setas, cada casa é lida com a peça e a cor;
- depois do seu lance, o VoiceOver lê o lance do bot por extenso.

- [x] **Passo 8: commit**

```bash
git add src e2e
git commit -m "feat: tabuleiro pelo teclado, lances falados e contraste AA"
```

---

### Tarefa 4: tela Sobre

**Arquivos:**
- Criar: `src/ui/AboutScreen.tsx`
- Modificar: `src/ui/route.ts`, `src/ui/Nav.tsx`, `src/App.tsx`, `src/styles.css`, `e2e/accessibility.spec.ts`
- Testar: `src/ui/route.test.ts`, `e2e/menu.spec.ts`

**Interfaces:**
- Consome: `paths`, `parseRoute` (etapa 4).
- Produz:
  - `paths.about`, igual a `#/sobre`, e a rota `{ name: 'about' }`
  - `SOURCE_URL: string | null`, o endereço do código-fonte, preenchido na tarefa 6

- [x] **Passo 1: escrever os testes de navegador**

`e2e/menu.spec.ts`:

```diff
--- a/e2e/menu.spec.ts
+++ b/e2e/menu.spec.ts
@@ -18,3 +18,13 @@ test('avisa quando o endereço é de uma partida que não existe', async ({ page
   await page.getByRole('link', { name: 'Escolher um bot' }).click()
   await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible()
 })
+
+test('a tela Sobre explica o rating e traz as licenças', async ({ page, request }) => {
+  await page.goto('/')
+  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Sobre' }).click()
+  await expect(page.getByRole('heading', { name: 'Sobre', level: 1 })).toBeVisible()
+  await expect(page.getByText('não tem ligação com o Chess.com')).toBeVisible()
+  await expect(page.getByText('software livre, sob a licença AGPL-3.0')).toBeVisible()
+  const license = page.getByRole('link', { name: 'Licença do Stockfish' })
+  expect((await request.get((await license.getAttribute('href')) ?? '')).ok()).toBe(true)
+})
```

`e2e/accessibility.spec.ts`:

```diff
--- a/e2e/accessibility.spec.ts
+++ b/e2e/accessibility.spec.ts
@@ -57,4 +57,6 @@ test('textos e botões legíveis e fáceis de tocar em todas as telas', async ({
   await page.goto('/#/historico')
   await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
   await check()
+  await page.goto('/#/sobre')
+  await check()
 })
```

- [x] **Passo 2: ver os testes de navegador falharem**

Comando: `npm run e2e`
Esperado: 4 falham e 168 passam, porque o menu ainda não tem "Sobre".

- [x] **Passo 3: escrever o teste unitário**

`src/ui/route.test.ts`:

```diff
--- a/src/ui/route.test.ts
+++ b/src/ui/route.test.ts
@@ -6,6 +6,7 @@ describe('parseRoute', () => {
     ['', { name: 'home' }],
     [paths.home, { name: 'home' }],
     [paths.history, { name: 'history' }],
+    [paths.about, { name: 'about' }],
     [paths.game('abc1'), { name: 'game', id: 'abc1' }],
     [paths.analysis('abc1'), { name: 'analysis', id: 'abc1' }],
     ['#diagnostico', { name: 'diagnostics' }],
```

- [x] **Passo 4: ver o teste unitário falhar**

Comando: `npm test`
Esperado: FALHA com `TypeError` em `route.test.ts`, porque `paths.about` ainda não existe. Os outros 127 passam.

- [x] **Passo 5: implementar**

`src/ui/AboutScreen.tsx`:

```tsx
/** Endereço do código-fonte, que a AGPL-3.0 exige oferecer a quem usa o site. Preenchido na publicação. */
export const SOURCE_URL: string | null = null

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
```

`src/ui/route.ts`:

```diff
--- a/src/ui/route.ts
+++ b/src/ui/route.ts
@@ -1,7 +1,7 @@
 import { useSyncExternalStore } from 'react'
 
 export type Route =
-  | { name: 'home' | 'history' | 'diagnostics' }
+  | { name: 'home' | 'history' | 'about' | 'diagnostics' }
   | { name: 'game' | 'analysis'; id: string }
 
 /**
@@ -11,6 +11,7 @@ export type Route =
 export const paths = {
   home: '#/',
   history: '#/historico',
+  about: '#/sobre',
   game: (id: string) => `#/partida/${id}`,
   analysis: (id: string) => `#/analise/${id}`,
 }
@@ -18,6 +19,7 @@ export const paths = {
 export function parseRoute(hash: string): Route {
   if (hash === '#diagnostico') return { name: 'diagnostics' }
   if (hash === paths.history) return { name: 'history' }
+  if (hash === paths.about) return { name: 'about' }
   const [, page, id] = hash.match(/^#\/(partida|analise)\/(\w+)$/) ?? []
   if (id) return { name: page === 'partida' ? 'game' : 'analysis', id }
   return { name: 'home' }
```

`src/ui/Nav.tsx`:

```diff
--- a/src/ui/Nav.tsx
+++ b/src/ui/Nav.tsx
@@ -3,6 +3,7 @@ import { paths, type Route } from './route'
 const LINKS = [
   { name: 'home', href: paths.home, icon: '♞', label: 'Jogar' },
   { name: 'history', href: paths.history, icon: '☰', label: 'Histórico' },
+  { name: 'about', href: paths.about, icon: 'ⓘ', label: 'Sobre' },
 ]
 
 /** Coluna à esquerda no computador e barra no topo no celular, menos durante a partida. */
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,6 +1,7 @@
 import { useState } from 'react'
 import type { GameSetup } from './game/game'
 import { createGame, type SavedGame } from './game/savedGame'
+import { AboutScreen } from './ui/AboutScreen'
 import { AnalysisScreen } from './ui/AnalysisScreen'
 import { Diagnostics } from './ui/Diagnostics'
 import { GameRoute } from './ui/GameRoute'
@@ -36,6 +37,8 @@ export function App() {
         return <GameRoute id={route.id} started={started} onStart={start} />
       case 'history':
         return <HistoryScreen />
+      case 'about':
+        return <AboutScreen />
       case 'home':
         return <SetupScreen onStart={start} />
       case 'analysis':
```

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -134,6 +134,10 @@ button.danger {
   color: var(--primary);
 }
 
+.about li {
+  margin-bottom: 8px;
+}
+
 .back {
   display: grid;
   place-items: center;
```

- [x] **Passo 6: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 128 testes unitários e 172 de navegador passam.

- [x] **Passo 7: commit**

```bash
git add src e2e
git commit -m "feat: tela Sobre com licenças e aviso de independência"
```


---

### Tarefa 5: calibração dos bots

**Arquivos:**
- Criar: `src/calibration/elo.ts`, `src/calibration/errors.ts`, `tools/engines.mjs`, `tools/tournament.mjs`, `tools/collect-games.mjs`, `tools/compare.mjs`, `docs/calibracao.md`
- Modificar: `src/analysis/review.ts`, `src/bots/chooseMove.ts`, `src/bots/catalog.ts`, `tools/duel.mjs`, `.gitignore`
- Testar: `src/calibration/elo.test.ts`, `src/calibration/errors.test.ts`, `src/bots/chooseMove.test.ts`

**Interfaces:**
- Consome: `classify` (etapa 4), `sample` e o catálogo (etapa 2), `tools/duel.mjs` (etapa 2).
- Produz:
  - `moveLoss(before, after, mover): number` em `review.ts`
  - `tempered(probabilities, temperature): number[]` em `chooseMove.ts`
  - `estimate({ wins, draws, losses }): { score, elo, margin }`
  - `expectedErrors(positions: Choice[][]): ErrorRate`, `gap`, `withinTarget`, `errorTrend` e `chooseInOrder`
  - `loadSite()`, `stockfishProcess()` e `maiaPolicy(load)` em `tools/engines.mjs`
  - `maiaStrength({ rating, temperature }): number`, `STRENGTH_RATINGS` e `MIN_STEP` em `errors.ts`
  - novos ratings internos e temperaturas dos 14 bots de Maia-3 e novos `UCI_Elo` dos bots de Stockfish

Cada bot é medido nas mesmas posições em que pessoas do seu rating jogaram no chess.com. Para cada posição, o Stockfish avalia todos os lances legais. Assim se sabe quanto cada lance perde. A pessoa jogou um lance. O bot de Maia-3 é medido pela probabilidade de cada lance, sem sorteio: a perda esperada é a média ponderada.

As medidas são as da análise da etapa 4: perda média de chance de vitória e erros graves a cada 100 lances.

A escolha dos ajustes segue duas metas da especificação: errar como as pessoas, com até 20% de diferença, e manter a distância de força entre vizinhos perto da distância entre os ratings. A distância vem de um modelo ajustado aos torneios do protótipo, `maiaStrength`.

- [x] **Passo 1: escrever os testes das contas**

`src/calibration/elo.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { estimate } from './elo'

describe('estimate', () => {
  it('dá diferença zero para um placar empatado', () => {
    expect(estimate({ wins: 40, draws: 20, losses: 40 }).elo).toBeCloseTo(0)
  })

  it('dá 191 pontos para 75% dos pontos', () => {
    const result = estimate({ wins: 150, draws: 0, losses: 50 })
    expect(result.score).toBe(0.75)
    expect(result.elo).toBeCloseTo(190.8, 1)
    expect(result.margin).toBeCloseTo(55.6, 1)
  })

  it('limita 100% dos pontos a meia partida da ponta', () => {
    const result = estimate({ wins: 200, draws: 0, losses: 0 })
    expect(result.score).toBe(1)
    expect(Number.isFinite(result.elo)).toBe(true)
    expect(Math.round(result.elo)).toBe(1040)
  })
})
```

`src/calibration/errors.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { moveLoss } from '../analysis/review'
import { tempered } from '../bots/chooseMove'
import { chooseInOrder, errorTrend, expectedErrors, gap, maiaStrength, MIN_STEP, withinTarget } from './errors'

describe('moveLoss', () => {
  it('mede do ponto de vista de quem jogou e não fica negativa', () => {
    expect(moveLoss(60, 45, 'w')).toBe(15)
    expect(moveLoss(60, 45, 'b')).toBe(0)
    expect(moveLoss(40, 70, 'b')).toBe(30)
  })
})

describe('expectedErrors', () => {
  it('pesa cada lance pela chance de ser jogado', () => {
    const positions = [
      [{ probability: 1, loss: 4 }],
      [
        { probability: 0.75, loss: 0 },
        { probability: 0.25, loss: 40 },
      ],
    ]
    expect(expectedErrors(positions)).toEqual({ loss: 7, blunders: 0.125 })
  })
})

describe('tempered', () => {
  it('mantém as probabilidades com 1, concentra abaixo de 1 e espalha acima', () => {
    expect(tempered([0.75, 0.25], 1)).toEqual([0.75, 0.25])
    expect(tempered([0.75, 0.25], 0.5)[0]).toBeCloseTo(0.9)
    expect(tempered([0.75, 0.25], 2)[0]).toBeCloseTo(0.634, 3)
  })
})

describe('meta', () => {
  const people = { loss: 10, blunders: 0.2 }

  it('compara com as pessoas em termos relativos', () => {
    expect(gap({ loss: 12, blunders: 0.15 }, people)).toEqual({ loss: expect.closeTo(0.2), blunders: expect.closeTo(-0.25) })
    expect(withinTarget({ loss: 11.9, blunders: 0.17 }, people)).toBe(true)
    expect(withinTarget({ loss: 12.5, blunders: 0.2 }, people)).toBe(false)
  })

})

describe('errorTrend', () => {
  it('passa uma curva exponencial pelos ratings medidos', () => {
    const points = [1000, 1500, 2000].map((rating) => ({
      rating,
      errors: { loss: 8 * 0.5 ** ((rating - 1000) / 500), blunders: 0.1 },
    }))
    const trend = errorTrend(points)
    expect(trend(1250).loss).toBeCloseTo(8 * Math.SQRT1_2)
    expect(trend(2500).loss).toBeCloseTo(1)
    expect(trend(700).blunders).toBeCloseTo(0.1)
  })
})

describe('maiaStrength', () => {
  it('soma rating interno e temperatura na mesma escala', () => {
    expect(maiaStrength({ rating: 1600, temperature: 1 }) - maiaStrength({ rating: 1500, temperature: 1 })).toBeCloseTo(52.5)
    expect(maiaStrength({ rating: 1500, temperature: 0.8 }) - maiaStrength({ rating: 1500, temperature: 1 })).toBeCloseTo(38.2, 1)
  })
})

describe('chooseInOrder', () => {
  const people = { loss: 10, blunders: 0.2 }
  const candidate = (rating: number, temperature: number, loss = 10) => ({
    rating,
    temperature,
    errors: { loss, blunders: loss / 50 },
  })
  const weaker = { candidates: [candidate(1000, 1)], target: people, nominalStep: 0 }

  it('aproxima a diferença de força da diferença entre os ratings', () => {
    // Com rating 1000 e temperatura 1 como base, 1100 fica 52 pontos acima; 1300, 157; 1600, 315.
    const stronger = { candidates: [candidate(1100, 1), candidate(1300, 1), candidate(1600, 1)], target: people, nominalStep: 150 }
    expect(chooseInOrder([weaker, stronger]).at(-1)!.rating).toBe(1300)
  })

  it('usa só ajustes dentro da meta de erros, quando há algum', () => {
    const stronger = { candidates: [candidate(1300, 1, 13), candidate(1600, 1)], target: people, nominalStep: 150 }
    expect(chooseInOrder([weaker, stronger]).at(-1)!.rating).toBe(1600)
  })

  it('deixa cada bot pelo menos MIN_STEP acima do anterior, sem baixar o rating nem subir a temperatura', () => {
    const stronger = { candidates: [candidate(1000, 1), candidate(900, 0.6), candidate(1100, 1)], target: people, nominalStep: 0 }
    expect(chooseInOrder([weaker, stronger]).at(-1)).toEqual(candidate(1100, 1))
    expect(maiaStrength(candidate(1100, 1)) - maiaStrength(candidate(1000, 1))).toBeGreaterThanOrEqual(MIN_STEP)
  })
})
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA com `Cannot find module './elo'` e `Cannot find module './errors'`. Os outros 128 passam.

- [x] **Passo 3: implementar as contas**

`src/calibration/elo.ts`:

```ts
import type { Tally } from '../game/score'

export type Estimate = {
  /** Fração dos pontos, de 0 a 1. */
  score: number
  /** Diferença de Elo correspondente ao placar. */
  elo: number
  /** Meia largura do intervalo de 95%, em pontos de Elo. */
  margin: number
}

/** Diferença de força indicada por um placar, do ponto de vista de quem somou `wins`. */
export function estimate({ wins, draws, losses }: Tally): Estimate {
  const games = wins + draws + losses
  const score = (wins + draws / 2) / games
  // 0% e 100% dariam diferença infinita, então o placar é limitado a meia partida das pontas.
  const bounded = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
  const elo = -400 * Math.log10(1 / bounded - 1)
  const spread = Math.sqrt((bounded * (1 - bounded)) / games)
  const margin = (1.96 * 400 * spread) / (Math.LN10 * bounded * (1 - bounded))
  return { score, elo, margin }
}
```

`src/calibration/errors.ts`:

```ts
import { classify } from '../analysis/review'

/** Erros típicos de um jogador: perda média de chance de vitória, em pontos, e fração de erros graves. */
export type ErrorRate = { loss: number; blunders: number }

/** Um lance possível em uma posição e a chance de ele ser jogado. */
export type Choice = { probability: number; loss: number }

/** Média por posição. Cada lance pesa com a chance de ser jogado. */
export function expectedErrors(positions: Choice[][]): ErrorRate {
  let loss = 0
  let blunders = 0
  for (const choices of positions)
    for (const { probability, loss: lost } of choices) {
      loss += probability * lost
      if (classify(lost) === 'blunder') blunders += probability
    }
  return { loss: loss / positions.length, blunders: blunders / positions.length }
}

/** Diferença relativa do bot para as pessoas: 0,1 é 10% a mais. */
export const gap = (bot: ErrorRate, people: ErrorRate): ErrorRate => ({
  loss: bot.loss / people.loss - 1,
  blunders: bot.blunders / people.blunders - 1,
})

/** Meta da especificação: as duas medidas a até 20% das pessoas. */
export const withinTarget = (bot: ErrorRate, people: ErrorRate): boolean =>
  Object.values(gap(bot, people)).every((value) => Math.abs(value) <= 0.2)

/**
 * Tendência dos erros das pessoas conforme o rating, ajustada aos ratings medidos.
 * Com 600 posições por rating, a medida de cada um oscila cerca de 20%, tanto quanto a meta. A tendência usa
 * todos os ratings juntos. Os erros caem de forma exponencial, então o ajuste é uma reta no logaritmo.
 */
export function errorTrend(points: { rating: number; errors: ErrorRate }[]): (rating: number) => ErrorRate {
  const line = (key: keyof ErrorRate) => {
    const xs = points.map(({ rating }) => rating)
    const ys = points.map(({ errors }) => Math.log(errors[key]))
    const [meanX, meanY] = [xs, ys].map((values) => values.reduce((sum, value) => sum + value, 0) / values.length)
    const slope =
      xs.reduce((sum, x, index) => sum + (x - meanX) * (ys[index] - meanY), 0) /
      xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0)
    return (rating: number) => Math.exp(meanY + slope * (rating - meanX))
  }
  const [loss, blunders] = [line('loss'), line('blunders')]
  return (rating) => ({ loss: loss(rating), blunders: blunders(rating) })
}

export type Candidate = { rating: number; temperature: number; errors: ErrorRate }

/**
 * Força de um ajuste do Maia-3, em pontos de Elo, a menos de uma constante.
 * Ajustada aos torneios de dezembro de 2026, com 16 duelos de 200 partidas: 100 pontos de rating interno valem cerca de
 * 52, e baixar a temperatura de 1 para 0,8 vale cerca de 38. A margem de erro é de algumas dezenas de pontos.
 */
export const maiaStrength = ({ rating, temperature }: { rating: number; temperature: number }): number =>
  0.525 * rating + 171 * Math.log(1 / temperature)

/** Ratings internos medidos nos torneios que ajustaram maiaStrength. Fora deles, o modelo seria um palpite. */
export const STRENGTH_RATINGS = { min: 700, max: 2200 }

/** Diferença mínima de força entre vizinhos, para o mais forte vencer com folga. */
export const MIN_STEP = 40

/** nominalStep: diferença entre o rating do bot e o do anterior. */
export type Tuning = { candidates: Candidate[]; target: ErrorRate; nominalStep: number }

/**
 * Escolhe um ajuste por bot, do mais fraco ao mais forte.
 * Entram só os ajustes com rating interno em STRENGTH_RATINGS e, entre eles, os que estão dentro da meta de erros,
 * quando há algum. Entre eles, a escolha aproxima a diferença de força
 * entre vizinhos da diferença entre os ratings, e desempata pelo erro mais parecido com o das pessoas.
 * O rating interno nunca cai, a temperatura nunca sobe, e cada bot fica pelo menos MIN_STEP acima do anterior.
 */
export function chooseInOrder(bots: Tuning[], strength = maiaStrength): Candidate[] {
  const allowed = ({ candidates, target }: Tuning) => {
    const measured = candidates.filter(({ rating }) => rating >= STRENGTH_RATINGS.min && rating <= STRENGTH_RATINGS.max)
    const inside = measured.filter(({ errors }) => withinTarget(errors, target))
    return inside.length > 0 ? inside : measured
  }
  /** De 0 a 0,2 dentro da meta: pesa menos que 100 pontos de diferença fora do indicado, que custam 1. */
  const errorCost = (errors: ErrorRate, target: ErrorRate) => {
    const { loss, blunders } = gap(errors, target)
    return (loss ** 2 + blunders ** 2) / 0.4
  }
  type Path = { total: number; chosen: Candidate[] }
  const fits = (previous: Candidate, next: Candidate) =>
    previous.rating <= next.rating &&
    previous.temperature >= next.temperature &&
    strength(next) - strength(previous) >= MIN_STEP

  let paths: Path[] = allowed(bots[0]).map((candidate) => ({
    total: errorCost(candidate.errors, bots[0].target),
    chosen: [candidate],
  }))
  for (const bot of bots.slice(1))
    paths = allowed(bot).flatMap((candidate) => {
      const through = ({ total, chosen }: Path) =>
        total + ((strength(candidate) - strength(chosen.at(-1)!) - bot.nominalStep) / 100) ** 2
      const before = paths.filter(({ chosen }) => fits(chosen.at(-1)!, candidate))
      if (before.length === 0) return []
      const best = before.reduce((a, b) => (through(b) < through(a) ? b : a))
      return [{ total: through(best) + errorCost(candidate.errors, bot.target), chosen: [...best.chosen, candidate] }]
    })
  if (paths.length === 0) throw new Error('Nenhuma combinação de ajustes mantém a ordem de força.')
  return paths.reduce((a, b) => (b.total < a.total ? b : a)).chosen
}
```

`src/analysis/review.ts`:

```diff
--- a/src/analysis/review.ts
+++ b/src/analysis/review.ts
@@ -29,12 +29,17 @@ export function reviewMoves(moves: string[], positions: AnalysedPosition[]): Mov
   return moves.map((uci, index) => {
     const [before, after] = [positions[index], positions[index + 1]]
     if (uci === before.line[0]) return { kind: 'best', accuracy: 100, loss: 0 }
-    const drop = before.chance - after.chance
-    const loss = Math.max(0, index % 2 === 0 ? drop : -drop)
+    const loss = moveLoss(before.chance, after.chance, index % 2 === 0 ? 'w' : 'b')
     return { kind: classify(loss), accuracy: moveAccuracy(loss), loss }
   })
 }
 
+/** Chance de vitória perdida por quem jogou. As chances são do ponto de vista das brancas. */
+export function moveLoss(before: number, after: number, mover: Color): number {
+  const drop = before - after
+  return Math.max(0, mover === 'w' ? drop : -drop)
+}
+
 export const classify = (loss: number): MoveClass => LIMITS.find(([limit]) => loss < limit)?.[1] ?? 'blunder'
 
 export const moveAccuracy = (loss: number): number =>
```

`src/bots/chooseMove.ts`:

```diff
--- a/src/bots/chooseMove.ts
+++ b/src/bots/chooseMove.ts
@@ -72,10 +72,15 @@ async function stockfishMove(
 }
 
 /** Temperatura 1 segue as probabilidades do modelo. Valores menores favorecem os lances mais prováveis. */
+export function tempered(probabilities: number[], temperature: number): number[] {
+  const weights = probabilities.map((probability) => probability ** (1 / temperature))
+  const total = weights.reduce((sum, weight) => sum + weight, 0)
+  return weights.map((weight) => weight / total)
+}
+
 export function sample(options: Policy['moves'], temperature: number, random: () => number): string {
-  const weights = options.map(({ probability }) => probability ** (1 / temperature))
-  let target = random() * weights.reduce((sum, weight) => sum + weight, 0)
-  const index = weights.findIndex((weight) => (target -= weight) < 0)
+  let target = random()
+  const index = tempered(options.map(({ probability }) => probability), temperature).findIndex((weight) => (target -= weight) < 0)
   return options.at(index)!.uci
 }
 
```

- [x] **Passo 4: ver os testes passarem**

Comando: `npm test`
Esperado: 140 testes passam.

- [x] **Passo 5: ferramentas de calibração**

`tools/engines.mjs` reúne o que o duelo da etapa 2 fazia sozinho: carregar o código do site pelo Vite e abrir os motores no Node.

`tools/engines.mjs`:

```js
/** O código do site e os motores rodando em Node, para as ferramentas de calibração. */
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

/** Carrega módulos de src/ como o site os vê, com TypeScript e imports sem extensão. */
export async function loadSite() {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
  return { load: (path) => vite.ssrLoadModule(path), close: () => vite.close() }
}

/** Adapta o processo do Stockfish em Node ao formato de worker que o cliente espera. */
export function stockfishProcess() {
  const path = createRequire(import.meta.url)('stockfish').findEngine('lite-single')
  const child = spawn(process.execPath, [path])
  const worker = {
    onmessage: null,
    onerror: null,
    postMessage: (command) => child.stdin.write(`${command}\n`),
    terminate: () => child.kill(),
  }
  child.stdout.on('data', (data) => worker.onmessage?.({ data: String(data) }))
  return worker
}

/** O Maia-3 com o mesmo runtime e o mesmo modelo do site. Devolve a política de lances de uma posição. */
export async function maiaPolicy(load) {
  const { createPredict } = await load('/src/engines/maia/session.ts')
  const { decodePolicy, encodeBoard } = await load('/src/engines/maia/encoding.ts')
  const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
  const model = await readFile('public/engines/maia3-5m.fp16.onnx')
  const predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
  return async ({ fen, rating }) => {
    const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
    return decodePolicy(fen, moveLogits, valueLogits)
  }
}
```

`tools/duel.mjs`:

```diff
--- a/tools/duel.mjs
+++ b/tools/duel.mjs
@@ -1,25 +1,29 @@
 /**
  * Faz dois bots jogarem entre si e estima a diferença de força.
  *
- * Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]
+ * Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas] [--json] [--save partidas.jsonl]
  * Para testar outra temperatura sem mudar o catálogo: node tools/duel.mjs elisa joao@0.5 100
+ *
+ * --json imprime o placar em JSON, para o torneio somar. --save acrescenta cada partida ao arquivo.
  */
-import { spawn } from 'node:child_process'
-import { readFile } from 'node:fs/promises'
-import { createRequire } from 'node:module'
-import { createServer } from 'vite'
+import { appendFile } from 'node:fs/promises'
+import { parseArgs } from 'node:util'
+import { loadSite, maiaPolicy, stockfishProcess } from './engines.mjs'
 
-const [weaker, stronger, total = '100'] = process.argv.slice(2)
+const { values, positionals } = parseArgs({
+  allowPositionals: true,
+  options: { json: { type: 'boolean' }, save: { type: 'string' } },
+})
+const [weaker, stronger, total = '100'] = positionals
 if (!stronger) throw new Error('Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]')
 
-const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
-const load = (path) => vite.ssrLoadModule(path)
+const site = await loadSite()
+const { load } = site
 const { botById } = await load('/src/bots/catalog.ts')
 const { chooseMove } = await load('/src/bots/chooseMove.ts')
 const { currentFen, newGame, playMove, turn } = await load('/src/game/game.ts')
-const { createPredict } = await load('/src/engines/maia/session.ts')
-const { decodePolicy, encodeBoard } = await load('/src/engines/maia/encoding.ts')
 const { StockfishClient } = await load('/src/engines/stockfish.ts')
+const { estimate } = await load('/src/calibration/elo.ts')
 
 /** "joao@0.5" muda a temperatura de João só neste duelo. */
 function contestant(text) {
@@ -29,33 +33,8 @@ function contestant(text) {
   return bot
 }
 
-/** Adapta o processo do Stockfish em Node ao formato de worker que o cliente espera. */
-function stockfishProcess() {
-  const path = createRequire(import.meta.url)('stockfish').findEngine('lite-single')
-  const child = spawn(process.execPath, [path])
-  const worker = {
-    onmessage: null,
-    onerror: null,
-    postMessage: (command) => child.stdin.write(`${command}\n`),
-    terminate: () => child.kill(),
-  }
-  child.stdout.on('data', (data) => worker.onmessage?.({ data: String(data) }))
-  return worker
-}
-
-const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
-const model = await readFile('public/engines/maia3-5m.fp16.onnx')
-const predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
 const stockfish = new StockfishClient(stockfishProcess)
-const engines = {
-  stockfish,
-  maia: {
-    policy: async ({ fen, rating }) => {
-      const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
-      return decodePolicy(fen, moveLogits, valueLogits)
-    },
-  },
-}
+const engines = { stockfish, maia: { policy: await maiaPolicy(load) } }
 
 async function play(white, black) {
   let game = newGame({ botId: white.id, playerColor: 'b', timeControl: 'none' })
@@ -69,6 +48,10 @@ async function play(white, black) {
     }
     game = playMove(game, (await chooseMove(request, engines)).move, 0)
   }
+  if (values.save) {
+    const record = { white: white.id, black: black.id, moves: game.moves.map((move) => move.uci), result: game.result }
+    await appendFile(values.save, `${JSON.stringify(record)}\n`)
+  }
   return game.result.winner
 }
 
@@ -84,16 +67,16 @@ for (let index = 0; index < games; index++) {
   else if ((winner === 'w') === highIsWhite) wins++
 }
 
-// 0% e 100% dariam diferença infinita, então o resultado é limitado a meia partida das pontas.
-const score = (wins + draws / 2) / games
-const bounded = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
-const elo = -400 * Math.log10(1 / bounded - 1)
-const margin = (1.96 * 400 * Math.sqrt((bounded * (1 - bounded)) / games)) / (Math.LN10 * bounded * (1 - bounded))
-const nominal = high.rating && low.rating ? high.rating - low.rating : '?'
-console.log(
-  `${stronger} x ${weaker}: +${wins} =${draws} -${games - wins - draws} (${Math.round(score * 100)}%) | ` +
-    `Elo ${Math.round(elo)} ± ${Math.round(margin)} | nominal ${nominal}`,
-)
+const losses = games - wins - draws
+if (values.json) console.log(JSON.stringify({ weaker, stronger, wins, draws, losses }))
+else {
+  const { score, elo, margin } = estimate({ wins, draws, losses })
+  const nominal = high.rating && low.rating ? high.rating - low.rating : '?'
+  console.log(
+    `${stronger} x ${weaker}: +${wins} =${draws} -${losses} (${Math.round(score * 100)}%) | ` +
+      `Elo ${Math.round(elo)} ± ${Math.round(margin)} | nominal ${nominal}`,
+  )
+}
 
 stockfish.dispose()
-await vite.close()
+await site.close()
```

`.gitignore`:

```diff
--- a/.gitignore
+++ b/.gitignore
@@ -4,3 +4,4 @@ public/engines
 public/icons
 test-results
 playwright-report
+.calibracao
```

`tools/tournament.mjs`:

```js
/**
 * Torneio entre cada par de bots vizinhos no catálogo, dividido entre vários processos.
 *
 * Uso: node tools/tournament.mjs [partidas por par] [--jobs 8] [--pairs nina-beto,joao-karina] [--save pasta]
 *
 * Imprime uma tabela em Markdown. Com --save, guarda as partidas de cada par em pasta/<fraco>-<forte>.jsonl.
 */
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { loadSite } from './engines.mjs'

/** Partidas por processo. Um número par mantém as cores alternadas. */
const CHUNK = 20

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { jobs: { type: 'string' }, pairs: { type: 'string' }, save: { type: 'string' } },
})
const games = Number(positionals[0] ?? 200)
const jobs = Number(values.jobs ?? Math.max(1, availableParallelism() - 2))

const site = await loadSite()
const { BOTS, botById } = await site.load('/src/bots/catalog.ts')
const { estimate } = await site.load('/src/calibration/elo.ts')
await site.close()

const pairs = values.pairs
  ? values.pairs.split(',').map((pair) => pair.split('-'))
  : BOTS.slice(1).map((bot, index) => [BOTS[index].id, bot.id])

/** Os duelos com Stockfish demoram mais e começam primeiro, para nenhum processo ficar sozinho no fim. */
const usesStockfish = ([weaker, stronger]) =>
  [weaker, stronger].some((id) => botById(id.split('@')[0]).engine.kind === 'stockfish')
const tasks = pairs
  .flatMap((pair) => Array.from({ length: Math.ceil(games / CHUNK) }, (_, index) => ({ pair, index })))
  .sort((a, b) => Number(usesStockfish(b.pair)) - Number(usesStockfish(a.pair)))

if (values.save) await mkdir(values.save, { recursive: true })

function run({ pair: [weaker, stronger], index }) {
  const count = Math.min(CHUNK, games - index * CHUNK)
  const args = ['tools/duel.mjs', weaker, stronger, String(count), '--json']
  if (values.save) args.push('--save', join(values.save, `${weaker}-${stronger}.jsonl`))
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (data) => (output += data))
    child.on('exit', (code) => (code === 0 ? resolve(JSON.parse(output.trim().split('\n').at(-1))) : reject(new Error(`${weaker} x ${stronger} saiu com ${code}`))))
  })
}

const totals = new Map(pairs.map((pair) => [pair.join('-'), { wins: 0, draws: 0, losses: 0 }]))
let done = 0
const queue = [...tasks]
await Promise.all(
  Array.from({ length: Math.min(jobs, tasks.length) }, async () => {
    for (let task = queue.shift(); task; task = queue.shift()) {
      const result = await run(task)
      const total = totals.get(task.pair.join('-'))
      for (const key of ['wins', 'draws', 'losses']) total[key] += result[key]
      console.error(`${++done}/${tasks.length} ${task.pair.join(' x ')}`)
    }
  }),
)

const name = (id) => botById(id.split('@')[0]).name + (id.includes('@') ? ` (${id.split('@')[1]})` : '')
console.log('| Duelo | Placar do mais forte | Diferença medida | Indicada | Situação |')
console.log('|---|---|---|---|---|')
for (const [weaker, stronger] of pairs) {
  const tally = totals.get(`${weaker}-${stronger}`)
  const { score, elo, margin } = estimate(tally)
  const [low, high] = [botById(weaker.split('@')[0]), botById(stronger.split('@')[0])]
  const nominal = low.rating !== null && high.rating !== null ? high.rating - low.rating : null
  const ok = score > 0.5 && (nominal === null || Math.abs(elo - nominal) <= 100)
  console.log(
    `| ${name(weaker)} × ${name(stronger)} | +${tally.wins} =${tally.draws} -${tally.losses} (${Math.round(score * 100)}%) | ` +
      `${Math.round(elo)} ± ${Math.round(margin)} | ${nominal ?? '—'} | ${ok ? 'ok' : 'fora da meta'} |`,
  )
}
```

`tools/collect-games.mjs`:

```js
/**
 * Coleta partidas públicas de blitz do chess.com perto do rating de cada bot numerado.
 *
 * Uso: node tools/collect-games.mjs [partidas por rating] [--max-mb 200]
 *
 * Parte do ranking de blitz e desce pelos adversários, um jogador por vez. As requisições são feitas em sequência,
 * como a API pede. Tudo fica em .calibracao/, fora do repositório, e uma nova execução reaproveita o que já baixou.
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'
import { loadSite } from './engines.mjs'

const API = 'https://api.chess.com/pub'
const DIR = '.calibracao/humanos'
const CACHE = '.calibracao/cache'
/** Distância máxima entre o rating do jogador e o do bot. */
const WINDOW = 50
/** Nenhum jogador responde por mais de 5% das partidas de um rating. */
const PER_PLAYER = 10
/** Partidas mais curtas costumam ser abandono ou queda de conexão. */
const MIN_PLIES = 20

const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'max-mb': { type: 'string' } } })
const wanted = Number(positionals[0] ?? 200)
const budget = Number(values['max-mb'] ?? 200) * 1e6

const { Chess } = createRequire(import.meta.url)('chess.js')
const START = new Chess().fen()
const site = await loadSite()
const { BOTS } = await site.load('/src/bots/catalog.ts')
await site.close()
const targets = BOTS.filter((bot) => bot.rating !== null).map((bot) => bot.rating)

await mkdir(DIR, { recursive: true })
await mkdir(CACHE, { recursive: true })

let downloaded = 0
async function get(url) {
  const file = `${CACHE}/${url.slice(API.length + 1).replaceAll('/', '_')}.json`
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {}
  const response = await fetch(url, { headers: { 'User-Agent': 'treino-xadrez-calibracao/0.1' } })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  const text = await response.text()
  downloaded += text.length
  await writeFile(file, text)
  return JSON.parse(text)
}

/** Lances em UCI, ou null se o PGN não for de uma partida comum desde a posição inicial. */
function uciMoves(pgn) {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  return chess.history({ verbose: true }).map(({ from, to, promotion }) => from + to + (promotion ?? ''))
}

const counts = new Map(targets.map((rating) => [rating, 0]))
const perPlayer = new Map(targets.map((rating) => [rating, new Map()]))
const seen = new Set()
for (const rating of targets) {
  const lines = (await readFile(`${DIR}/${rating}.jsonl`, 'utf8').catch(() => '')).split('\n').filter(Boolean)
  for (const line of lines) {
    const game = JSON.parse(line)
    counts.set(rating, counts.get(rating) + 1)
    const players = perPlayer.get(rating)
    players.set(game.player, (players.get(game.player) ?? 0) + 1)
    seen.add(`${rating} ${game.url} ${game.color}`)
  }
}

/** Jogadores conhecidos e o último rating de blitz visto de cada um. */
const frontier = new Map()
const visited = new Set()
const leaders = await get(`${API}/leaderboards`)
for (const { username, score } of leaders.live_blitz) frontier.set(username.toLowerCase(), score)

const missing = () => targets.filter((rating) => counts.get(rating) < wanted)
while (missing().length > 0 && downloaded < budget) {
  const target = missing().sort((a, b) => counts.get(a) - counts.get(b))[0]
  let next = null
  for (const [username, rating] of frontier) {
    if (visited.has(username)) continue
    if (!next || Math.abs(rating - target) < Math.abs(next[1] - target)) next = [username, rating]
  }
  if (!next) break
  const [username] = next
  visited.add(username)
  const archives = (await get(`${API}/player/${username}/games/archives`))?.archives ?? []
  const month = archives.length > 0 ? await get(archives.at(-1)) : null
  for (const game of month?.games ?? []) {
    // Partidas de uma posição montada não começam pela inicial e ficam de fora.
    if (game.rules !== 'chess' || game.time_class !== 'blitz' || !game.rated || game.initial_setup !== START) continue
    for (const color of ['white', 'black']) {
      const side = game[color]
      const name = side.username.toLowerCase()
      if (!visited.has(name)) frontier.set(name, side.rating)
    }
    let moves
    for (const color of ['white', 'black']) {
      const side = game[color]
      const name = side.username.toLowerCase()
      for (const rating of targets) {
        if (Math.abs(side.rating - rating) > WINDOW || counts.get(rating) >= wanted) continue
        const key = `${rating} ${game.url} ${color}`
        const players = perPlayer.get(rating)
        if (seen.has(key) || (players.get(name) ?? 0) >= PER_PLAYER) continue
        moves ??= uciMoves(game.pgn)
        if (!moves || moves.length < MIN_PLIES) continue
        seen.add(key)
        players.set(name, (players.get(name) ?? 0) + 1)
        counts.set(rating, counts.get(rating) + 1)
        const record = { url: game.url, player: name, rating: side.rating, color: color[0], moves }
        await appendFile(`${DIR}/${rating}.jsonl`, `${JSON.stringify(record)}\n`)
      }
    }
  }
  console.error(`${visited.size} jogadores, ${(downloaded / 1e6).toFixed(1)} MB | ${targets.map((r) => `${r}:${counts.get(r)}`).join(' ')}`)
}

console.log(`Baixados ${(downloaded / 1e6).toFixed(1)} MB de ${visited.size} jogadores.`)
for (const rating of targets) console.log(`${rating}: ${counts.get(rating)} partidas`)
```

`tools/compare.mjs`:

```js
/**
 * Compara os erros de cada bot com os de pessoas do mesmo rating, nas mesmas posições.
 *
 * Uso: node tools/compare.mjs [--bots nina,ana] [--positions 600] [--jobs 8] [--tune] [--save arquivo] [--load arquivo]
 *
 * Usa as partidas baixadas por tools/collect-games.mjs. Para cada rating, sorteia posições em que a pessoa medida
 * tinha a vez e avalia com o Stockfish todos os lances legais. O bot de Maia-3 é medido pela probabilidade de cada
 * lance, sem sorteio. O de Stockfish joga uma vez em cada posição. As avaliações ficam em .calibracao/avaliacoes e
 * são reaproveitadas.
 *
 * A meta é a tendência dos erros das pessoas ao longo dos ratings: a medida de um rating sozinho oscila tanto
 * quanto a meta de 20%. Por isso, rode sempre com todos os bots.
 *
 * Com --tune, testa outros ratings internos e temperaturas nos bots de Maia-3 e sugere um ajuste para cada um: dentro
 * da meta de erros, com a diferença de força entre vizinhos o mais perto possível da diferença entre os ratings. Os bots
 * de Stockfish entram só com as pessoas, para a tendência.
 *
 * --save guarda as medidas em um arquivo, e --load as lê de volta sem medir de novo.
 */
import { spawn } from 'node:child_process'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { loadSite, maiaPolicy, stockfishProcess } from './engines.mjs'

/** Profundidade das avaliações. A análise do site usa 14, mas aqui são dezenas de milhares de posições. */
const DEPTH = 10
/** As aberturas ficam de fora: pessoas e bots seguem linhas decoradas. Os finais muito longos também. */
const FIRST_PLY = 10
const LAST_PLY = 120
const TEMPERATURES = Array.from({ length: 19 }, (_, index) => Math.round((0.2 + index * 0.1) * 10) / 10)

const { values } = parseArgs({
  options: {
    bots: { type: 'string' },
    positions: { type: 'string' },
    jobs: { type: 'string' },
    tune: { type: 'boolean' },
    save: { type: 'string' },
    load: { type: 'string' },
    child: { type: 'string' },
  },
})
const positionCount = Number(values.positions ?? 600)

const site = await loadSite()
const { load } = site
const { BOTS, botById } = await load('/src/bots/catalog.ts')

if (values.child) await measure(botById(values.child))
else await report()
await site.close()

async function report() {
  const { chooseInOrder, errorTrend, gap, maiaStrength, withinTarget } = await load('/src/calibration/errors.ts')
  const bots = values.bots ? values.bots.split(',').map(botById) : BOTS.filter((bot) => bot.rating !== null)
  const jobs = Number(values.jobs ?? Math.max(1, availableParallelism() - 2))
  const queue = [...bots]
  const results = new Map(values.load ? JSON.parse(await readFile(values.load, 'utf8')).map(({ id, ...result }) => [id, result]) : [])
  if (!values.load) await Promise.all(
    Array.from({ length: Math.min(jobs, bots.length) }, async () => {
      for (let bot = queue.shift(); bot; bot = queue.shift()) {
        results.set(bot.id, await runChild(bot.id))
        console.error(`${results.size}/${bots.length} ${bot.name}`)
      }
    }),
  )
  if (values.save) await writeFile(values.save, JSON.stringify(bots.map((bot) => ({ id: bot.id, ...results.get(bot.id) }))))

  const trend = errorTrend(bots.map((bot) => ({ rating: bot.rating, errors: results.get(bot.id).people })))
  const number = (value, digits = 1) => value.toFixed(digits).replace('.', ',')
  const percent = (value) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}%`
  const row = (errors, people) => {
    const difference = gap(errors, people)
    return (
      `${number(errors.loss)} / ${number(people.loss)} (${percent(difference.loss)}) | ` +
      `${number(errors.blunders * 100)} / ${number(people.blunders * 100)} (${percent(difference.blunders)})`
    )
  }
  console.log('Pessoas: medida em cada rating e tendência usada como meta.\n')
  console.log('| Rating | Perda média: medida / tendência | Erros graves a cada 100 lances: medida / tendência |')
  console.log('|---|---|---|')
  for (const bot of bots) {
    const { people } = results.get(bot.id)
    const target = trend(bot.rating)
    console.log(
      `| ${bot.rating} | ${number(people.loss)} / ${number(target.loss)} | ` +
        `${number(people.blunders * 100)} / ${number(target.blunders * 100)} |`,
    )
  }

  const measured = bots.filter((bot) => results.get(bot.id).errors)
  console.log('\n| Bot | Rating | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Situação |')
  console.log('|---|---|---|---|---|')
  for (const bot of measured) {
    const { errors } = results.get(bot.id)
    const target = trend(bot.rating)
    console.log(`| ${bot.name} | ${bot.rating} | ${row(errors, target)} | ${withinTarget(errors, target) ? 'ok' : 'fora da meta'} |`)
  }
  if (!values.tune) return

  const maia = bots.filter(({ engine }) => engine.kind === 'maia')
  const chosen = chooseInOrder(
    maia.map((bot, index) => ({
      candidates: results.get(bot.id).candidates,
      target: trend(bot.rating),
      nominalStep: index === 0 ? 0 : bot.rating - maia[index - 1].rating,
    })),
  )
  console.log('\nForça prevista: diferença para o bot anterior, pelo modelo ajustado aos torneios.\n')
  console.log('| Bot | Atual | Sugerido | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Força prevista / indicada |')
  console.log('|---|---|---|---|---|---|')
  maia.forEach((bot, index) => {
    const { rating, temperature, errors } = chosen[index]
    const step = index === 0 ? '–' : `${Math.round(maiaStrength(chosen[index]) - maiaStrength(chosen[index - 1]))} / ${bot.rating - maia[index - 1].rating}`
    console.log(
      `| ${bot.name} | ${bot.engine.rating} @ ${number(bot.engine.temperature)} | ${rating} @ ${number(temperature)} | ` +
        `${row(errors, trend(bot.rating))} | ${step} |`,
    )
  })
}

function runChild(id) {
  const args = ['tools/compare.mjs', '--child', id, '--positions', String(positionCount)]
  if (values.tune) args.push('--tune')
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (data) => (output += data))
    child.on('exit', (code) =>
      code === 0 ? resolve(JSON.parse(output.trim().split('\n').at(-1))) : reject(new Error(`${id} saiu com ${code}`)),
    )
  })
}

/** Números sorteados sempre na mesma ordem, para as posições serem as mesmas a cada execução. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

async function measure(bot) {
  const { StockfishClient } = await load('/src/engines/stockfish.ts')
  const { finalEvaluation, winChance } = await load('/src/analysis/winChance.ts')
  const { moveLoss } = await load('/src/analysis/review.ts')
  const { tempered } = await load('/src/bots/chooseMove.ts')
  const { expectedErrors } = await load('/src/calibration/errors.ts')
  const { Chess } = createRequire(import.meta.url)('chess.js')
  const engine = new StockfishClient(stockfishProcess, 60_000)
  const signal = new AbortController().signal

  const games = (await readFile(`.calibracao/humanos/${bot.rating}.jsonl`, 'utf8')).split('\n').filter(Boolean).map(JSON.parse)
  const random = seeded(bot.rating)
  const perGame = Math.ceil(positionCount / games.length)
  const picks = games.flatMap(({ moves, color }) => {
    const plies = []
    for (let ply = FIRST_PLY; ply < Math.min(moves.length, LAST_PLY); ply++) if ((ply % 2 === 0) === (color === 'w')) plies.push(ply)
    const chosen = []
    while (chosen.length < perGame && plies.length > 0) chosen.push(...plies.splice(Math.floor(random() * plies.length), 1))
    return chosen.map((ply) => ({ moves: moves.slice(0, ply), played: moves[ply], color }))
  }).slice(0, positionCount)

  const cacheFile = `.calibracao/avaliacoes/${bot.rating}.jsonl`
  await mkdir('.calibracao/avaliacoes', { recursive: true })
  const positions = (await readFile(cacheFile, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(JSON.parse)
  const evaluate = async (moves, fen) => {
    const over = finalEvaluation(fen)
    if (over) return { chance: over.chance, best: null }
    const { score, best } = await engine.analyse({ moves, movetimeMs: 10_000, depth: DEPTH }, signal)
    return { chance: winChance(score), best }
  }
  for (const { moves, played, color } of picks.slice(positions.length)) {
    const chess = new Chess()
    // Com texto, o chess.js tenta ler o lance como SAN primeiro e pode recusar um lance em UCI.
    for (const uci of moves) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const fen = chess.fen()
    const { chance: before, best } = await evaluate(moves, fen)
    const after = {}
    for (const { lan, after: next } of chess.moves({ verbose: true })) after[lan] = (await evaluate([...moves, lan], next)).chance
    const position = { moves, fen, color, played, best, before, after }
    positions.push(position)
    await appendFile(cacheFile, `${JSON.stringify(position)}\n`)
  }

  const lossOf = ({ best, before, after, color }, uci) => (uci === best ? 0 : moveLoss(before, after[uci], color))
  const people = expectedErrors(positions.map((position) => [{ probability: 1, loss: lossOf(position, position.played) }]))

  const result = { people }
  if (bot.engine.kind === 'stockfish' && !values.tune) {
    const choices = []
    for (const position of positions) {
      const move = await engine.bestMove({ moves: position.moves, movetimeMs: bot.engine.movetimeMs, elo: bot.engine.elo }, signal)
      choices.push([{ probability: 1, loss: lossOf(position, move) }])
    }
    result.errors = expectedErrors(choices)
  } else if (bot.engine.kind === 'maia') {
    const policy = await maiaPolicy(load)
    const tryRating = async (rating, temperatures) => {
      const perTemperature = temperatures.map(() => [])
      for (const position of positions) {
        const { moves } = await policy({ fen: position.fen, rating })
        const losses = moves.map(({ uci }) => lossOf(position, uci))
        temperatures.forEach((temperature, index) => {
          const weights = tempered(moves.map(({ probability }) => probability), temperature)
          perTemperature[index].push(weights.map((probability, move) => ({ probability, loss: losses[move] })))
        })
      }
      return temperatures.map((temperature, index) => ({ rating, temperature, errors: expectedErrors(perTemperature[index]) }))
    }
    const { rating, temperature } = bot.engine
    result.errors = (await tryRating(rating, [temperature]))[0].errors
    if (values.tune) {
      result.candidates = []
      for (let offset = -500; offset <= 500; offset += 100)
        if (rating + offset >= 600) result.candidates.push(...(await tryRating(rating + offset, TEMPERATURES)))
    }
  }
  engine.dispose()
  console.log(JSON.stringify(result))
}
```

Comando: `npx tsc --noEmit && node tools/tournament.mjs 2 --jobs 2 --pairs nina-beto`
Esperado: uma tabela com a linha "Nina × Beto" e 2 partidas somadas no placar.

- [x] **Passo 6: baixar as partidas das pessoas**

```bash
node tools/collect-games.mjs 200
```

Baixa cerca de 37 MB da API pública do chess.com, em sequência, como a API pede. Os dados ficam em `.calibracao/`, fora do repositório. Esperado: 200 partidas para cada um dos 19 ratings, de pelo menos 130 jogadores diferentes em cada um.

- [x] **Passo 7: comparar bots e pessoas e escolher os ajustes**

```bash
node tools/compare.mjs --tune
```

Na primeira vez, avalia 11.400 posições e leva cerca de 1 hora em um Mac com 10 núcleos. Depois, reaproveita as avaliações, e a mesma comparação leva cerca de 10 minutos.

Esperado: a última tabela sugere, para cada bot de Maia-3, um rating interno e uma temperatura, todos a até 20% das pessoas, com a força prevista subindo pelo menos 40 pontos de um bot para o seguinte. As posições são sorteadas com semente fixa. Com as mesmas partidas, o protótipo partiu do catálogo antigo e chegou exatamente aos valores do passo 9. Uma coleta nova pode trazer outras partidas e mudar um pouco a sugestão. Nesse caso, use os valores do passo 9, que já foram conferidos no torneio.

Os valores de `UCI_Elo` dos bots de Stockfish não saem desta ferramenta. Eles vêm do torneio: Karina desceu 100 pontos, porque ganhava de João por bem mais que o indicado, e os outros seguem a diferença de rating. Na conferência, Karina venceu João por 121 ± 51 pontos, contra 50 indicados, dentro da meta de 100.

- [x] **Passo 8: atualizar o teste do catálogo**

`src/bots/chooseMove.test.ts`:

```diff
--- a/src/bots/chooseMove.test.ts
+++ b/src/bots/chooseMove.test.ts
@@ -36,7 +36,7 @@ describe('chooseMove', () => {
     const fake = engines({ stockfish: ['e7e5'] })
     await expect(chooseMove(request('nilo'), fake)).resolves.toEqual({ move: 'e7e5', source: 'stockfish' })
     expect(fake.stockfish.bestMove).toHaveBeenCalledWith(
-      { moves: ['a2a3'], movetimeMs: 600, elo: 2245 },
+      { moves: ['a2a3'], movetimeMs: 600, elo: 2275 },
       expect.anything(),
     )
   })
@@ -57,10 +57,10 @@ describe('chooseMove', () => {
 
   it('bots de Maia-3 sorteiam conforme as probabilidades', async () => {
     const fake = engines({ maia: policyOf({ e7e5: 0.7, d7d5: 0.3 }) })
-    // Bruno usa temperatura 1, que mantém as probabilidades do modelo.
-    await expect(chooseMove(request('bruno'), fake, () => 0.69)).resolves.toEqual({ move: 'e7e5', source: 'maia' })
-    await expect(chooseMove(request('bruno'), fake, () => 0.71)).resolves.toEqual({ move: 'd7d5', source: 'maia' })
-    expect(fake.maia.policy).toHaveBeenCalledWith({ fen: request('bruno').fen, rating: 1555 }, expect.anything())
+    // Nina usa temperatura 0,9, que leva 0,7 e 0,3 a cerca de 0,72 e 0,28.
+    await expect(chooseMove(request('nina'), fake, () => 0.71)).resolves.toEqual({ move: 'e7e5', source: 'maia' })
+    await expect(chooseMove(request('nina'), fake, () => 0.73)).resolves.toEqual({ move: 'd7d5', source: 'maia' })
+    expect(fake.maia.policy).toHaveBeenCalledWith({ fen: request('nina').fen, rating: 715 }, expect.anything())
   })
 
   it('troca o Maia-3 pelo Stockfish quando pedido', async () => {
@@ -124,8 +124,11 @@ describe('catálogo', () => {
     }
   })
 
-  it('quanto mais forte o bot de Maia-3, menor a temperatura', () => {
-    const temperatures = BOTS.flatMap(({ engine }) => (engine.kind === 'maia' ? engine.temperature : []))
+  it('quanto mais forte o bot de Maia-3, maior o rating interno e menor a temperatura', () => {
+    const engines = BOTS.flatMap(({ engine }) => (engine.kind === 'maia' ? [engine] : []))
+    const ratings = engines.map(({ rating }) => rating)
+    const temperatures = engines.map(({ temperature }) => temperature)
+    expect(ratings).toEqual([...ratings].sort((a, b) => a - b))
     expect(temperatures).toEqual([...temperatures].sort((a, b) => b - a))
   })
 
@@ -143,7 +146,7 @@ describe('catálogo', () => {
 
   it('o substituto do Maia-3 fica abaixo dos bots de Master', () => {
     expect(stockfishFor(botById('nina')).elo).toBe(STOCKFISH_MIN_ELO)
-    expect(stockfishFor(botById('joao')).elo).toBe(2050)
-    expect(stockfishFor(botById('karina')).elo).toBe(2075)
+    expect(stockfishFor(botById('joao')).elo).toBe(1925)
+    expect(stockfishFor(botById('karina')).elo).toBe(1975)
   })
 })
```

Comando: `npm test`
Esperado: 3 testes de `chooseMove.test.ts` falham, porque o catálogo ainda tem os valores antigos: "bots de Stockfish usam os próprios parâmetros", "bots de Maia-3 sorteiam conforme as probabilidades" e "o substituto do Maia-3 fica abaixo dos bots de Master". Os outros 137 passam.

- [x] **Passo 9: aplicar os ajustes**

`src/bots/catalog.ts`:

```diff
--- a/src/bots/catalog.ts
+++ b/src/bots/catalog.ts
@@ -15,7 +15,8 @@ export type StockfishEngine = { kind: 'stockfish'; elo: number | null; movetimeM
 
 /**
  * O rating interno do Maia-3 usa a escala de blitz do Lichess, e não a do chess.com.
- * A temperatura afasta as forças: com 1 em todos, a diferença medida entre os bots fica bem menor que a indicada.
+ * Rating interno e temperatura vêm da calibração: cada bot erra como as pessoas do seu rating, nas mesmas posições.
+ * Veja docs/calibracao.md.
  */
 export type MaiaEngine = { kind: 'maia'; rating: number; temperature: number }
 
@@ -59,97 +60,97 @@ export const BOTS: Bot[] = [
   {
     id: 'nina', name: 'Nina', tier: 'beginner', rating: 250,
     tagline: 'Aprendeu as regras ontem e já quer dar mate.',
-    engine: maia(915, 1.6), openings: ['pastor', 'doisCavalos'], look: look(TAN, '#5B3A21', 'bun'),
+    engine: maia(715, 0.9), openings: ['pastor', 'doisCavalos'], look: look(TAN, '#5B3A21', 'bun'),
   },
   {
     id: 'beto', name: 'Beto', tier: 'beginner', rating: 500,
     tagline: 'Sai capturando tudo o que vê pela frente.',
-    engine: maia(1090, 1.45), openings: ['pastor', 'italiana', 'doisCavalos'], look: look(BROWN, '#20160F', 'short', 'cap'),
+    engine: maia(890, 0.9), openings: ['pastor', 'italiana', 'doisCavalos'], look: look(BROWN, '#20160F', 'short', 'cap'),
   },
   {
     id: 'lia', name: 'Lia', tier: 'beginner', rating: 750,
     tagline: 'Protege o rei, mas esquece a dama.',
-    engine: maia(1258, 1.3), openings: ['italiana', 'doisCavalos', 'damaRecusada'], look: look(LIGHT, '#C65B2B', 'bob'),
+    engine: maia(1058, 0.8), openings: ['italiana', 'doisCavalos', 'damaRecusada'], look: look(LIGHT, '#C65B2B', 'bob'),
   },
   {
     id: 'tomas', name: 'Tomás', tier: 'beginner', rating: 950,
     tagline: 'Joga rápido e pensa depois.',
-    engine: maia(1393, 1.2), openings: ['italiana', 'londres', 'escandinava', 'damaRecusada'], look: look(DARK, '#17110D', 'curly'),
+    engine: maia(1193, 0.8), openings: ['italiana', 'londres', 'escandinava', 'damaRecusada'], look: look(DARK, '#17110D', 'curly'),
   },
   {
     id: 'ana', name: 'Ana', tier: 'intermediate', rating: 1000,
     tagline: 'Já não entrega peças de graça.',
-    engine: maia(1425, 1.15), openings: ['italiana', 'escocesa', 'doisCavalos', 'damaRecusada'], look: look(BROWN, '#2A1B12', 'long'),
+    engine: maia(1325, 0.8), openings: ['italiana', 'escocesa', 'doisCavalos', 'damaRecusada'], look: look(BROWN, '#2A1B12', 'long'),
   },
   {
     id: 'bruno', name: 'Bruno', tier: 'intermediate', rating: 1200,
     tagline: 'Monta o mesmo esquema em toda partida.',
-    engine: maia(1555, 1.0), openings: ['londres', 'caroKann', 'eslava'], look: look(LIGHT, '#3B2A1E', 'short', 'beard'),
+    engine: maia(1455, 0.8), openings: ['londres', 'caroKann', 'eslava'], look: look(LIGHT, '#3B2A1E', 'short', 'beard'),
   },
   {
     id: 'clara', name: 'Clara', tier: 'intermediate', rating: 1400,
     tagline: 'Procura garfos em cada lance.',
-    engine: maia(1685, 0.85), openings: ['escocesa', 'sicilianaAberta', 'siciliana', 'indiaDoRei'], look: look(LIGHT, '#E2B44C', 'long', 'glasses'),
+    engine: maia(1585, 0.8), openings: ['escocesa', 'sicilianaAberta', 'siciliana', 'indiaDoRei'], look: look(LIGHT, '#E2B44C', 'long', 'glasses'),
   },
   {
     id: 'davi', name: 'Davi', tier: 'intermediate', rating: 1550,
     tagline: 'Sacrifica um peão e vai para cima.',
-    engine: maia(1785, 0.7), openings: ['gambitoDoRei', 'sicilianaAberta', 'escandinava', 'indiaDoRei'], look: look(DARK, '#17110D', 'short'),
+    engine: maia(1685, 0.8), openings: ['gambitoDoRei', 'sicilianaAberta', 'escandinava', 'indiaDoRei'], look: look(DARK, '#17110D', 'short'),
   },
   {
     id: 'elisa', name: 'Elisa', tier: 'average', rating: 1600,
     tagline: 'Troca as damas e aposta no final.',
-    engine: maia(1820, 0.65), openings: ['gambitoDaDama', 'francesa', 'damaRecusada'], look: look(TAN, '#8A8A8A', 'bun', 'glasses'),
+    engine: maia(1720, 0.7), openings: ['gambitoDaDama', 'francesa', 'damaRecusada'], look: look(TAN, '#8A8A8A', 'bun', 'glasses'),
   },
   {
     id: 'fabio', name: 'Fábio', tier: 'average', rating: 1750,
     tagline: 'Conhece bem as aberturas que joga.',
-    engine: maia(1915, 0.55), openings: ['espanhola', 'sicilianaAberta', 'caroKann', 'eslava'], look: look(TAN, '#2A1B12', 'bald', 'beard'),
+    engine: maia(1815, 0.7), openings: ['espanhola', 'sicilianaAberta', 'caroKann', 'eslava'], look: look(TAN, '#2A1B12', 'bald', 'beard'),
   },
   {
     id: 'gabi', name: 'Gabi', tier: 'average', rating: 1900,
     tagline: 'Aperta a posição até você errar.',
-    engine: maia(2015, 0.45), openings: ['inglesa', 'reti', 'siciliana', 'nimzoIndia'], look: look(DARK, '#2B1A3D', 'curly', 'earrings'),
+    engine: maia(1915, 0.7), openings: ['inglesa', 'reti', 'siciliana', 'nimzoIndia'], look: look(DARK, '#2B1A3D', 'curly', 'earrings'),
   },
   {
     id: 'hugo', name: 'Hugo', tier: 'expert', rating: 2000,
     tagline: 'Pune qualquer lance distraído.',
-    engine: maia(2080, 0.4), openings: ['espanhola', 'sicilianaAberta', 'siciliana', 'nimzoIndia'], look: look(LIGHT, '#B5532A', 'short', 'glasses'),
+    engine: maia(2080, 0.7), openings: ['espanhola', 'sicilianaAberta', 'siciliana', 'nimzoIndia'], look: look(LIGHT, '#B5532A', 'short', 'glasses'),
   },
   {
     id: 'iara', name: 'Iara', tier: 'expert', rating: 2080,
     tagline: 'Prefere posições complicadas.',
-    engine: maia(2132, 0.35), openings: ['gambitoDaDama', 'catala', 'siciliana', 'grunfeld'], look: look(BROWN, '#120D0A', 'long', 'earrings'),
+    engine: maia(2132, 0.6), openings: ['gambitoDaDama', 'catala', 'siciliana', 'grunfeld'], look: look(BROWN, '#120D0A', 'long', 'earrings'),
   },
   {
     id: 'joao', name: 'João', tier: 'expert', rating: 2150,
     tagline: 'Aproveita cada casa fraca.',
-    engine: maia(2178, 0.3), openings: ['catala', 'reti', 'berlinesa', 'nimzoIndia'], look: look(TAN, '#4A4A4A', 'curly', 'beard'),
+    engine: maia(2178, 0.5), openings: ['catala', 'reti', 'berlinesa', 'nimzoIndia'], look: look(TAN, '#4A4A4A', 'curly', 'beard'),
   },
   {
     id: 'karina', name: 'Karina', tier: 'master', rating: 2200,
     tagline: 'Espera o seu erro sem pressa.',
-    engine: stockfish(2075), openings: ['inglesa', 'gambitoDaDama', 'caroKann', 'damaRecusada'], look: look(LIGHT, '#17110D', 'bob', 'glasses'),
+    engine: stockfish(1975), openings: ['inglesa', 'gambitoDaDama', 'caroKann', 'damaRecusada'], look: look(LIGHT, '#17110D', 'bob', 'glasses'),
   },
   {
     id: 'leo', name: 'Léo', tier: 'master', rating: 2300,
     tagline: 'Gosta de posições abertas.',
-    engine: stockfish(2135), openings: ['escocesa', 'sicilianaAberta', 'petrov', 'grunfeld'], look: look(BROWN, '#E0E0E0', 'short'),
+    engine: stockfish(2075), openings: ['escocesa', 'sicilianaAberta', 'petrov', 'grunfeld'], look: look(BROWN, '#E0E0E0', 'short'),
   },
   {
     id: 'marta', name: 'Marta', tier: 'master', rating: 2400,
     tagline: 'Transforma um peão a mais em vitória.',
-    engine: stockfish(2190), openings: ['catala', 'londres', 'berlinesa', 'eslava'], look: look(DARK, '#D9D9D9', 'bun'),
+    engine: stockfish(2175), openings: ['catala', 'londres', 'berlinesa', 'eslava'], look: look(DARK, '#D9D9D9', 'bun'),
   },
   {
     id: 'nilo', name: 'Nilo', tier: 'grandmaster', rating: 2500,
     tagline: 'Conhece todos os finais.',
-    engine: stockfish(2245), openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look(LIGHT, '#CFCFCF', 'bald', 'glasses'),
+    engine: stockfish(2275), openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look(LIGHT, '#CFCFCF', 'bald', 'glasses'),
   },
   {
     id: 'olga', name: 'Olga', tier: 'grandmaster', rating: 2700,
     tagline: 'Calcula longe e joga simples.',
-    engine: stockfish(2350), openings: ['gambitoDaDama', 'reti', 'petrov', 'grunfeld'], look: look(LIGHT, '#A33B2E', 'long'),
+    engine: stockfish(2475), openings: ['gambitoDaDama', 'reti', 'petrov', 'grunfeld'], look: look(LIGHT, '#A33B2E', 'long'),
   },
   {
     id: 'tita', name: 'Titã', tier: 'grandmaster', rating: null,
@@ -170,8 +171,11 @@ export const ratingLabel = (bot: Bot): string => (bot.rating === null ? 'Força
 /** Menor força que o Stockfish aceita em UCI_Elo. */
 export const STOCKFISH_MIN_ELO = 1320
 
+/** Na calibração, Karina, de rating 2200, ficou com UCI_Elo 1975. */
+const STOCKFISH_OFFSET = 225
+
 /** Substituto aproximado para quando o Maia-3 não carrega. Fica sempre abaixo dos bots de Master. */
 export function stockfishFor(bot: Bot): StockfishEngine {
   if (bot.engine.kind === 'stockfish') return bot.engine
-  return stockfish(Math.max(STOCKFISH_MIN_ELO, (bot.rating ?? 0) - 100))
+  return stockfish(Math.max(STOCKFISH_MIN_ELO, (bot.rating ?? 0) - STOCKFISH_OFFSET))
 }
```

O substituto do Maia-3, usado quando o modelo não carrega, segue a mesma escala dos bots de Stockfish e continua abaixo de Karina.

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: 140 testes unitários e 172 de navegador passam.

- [x] **Passo 10: conferir a ordem de força com um torneio**

```bash
node tools/tournament.mjs 200 --save .calibracao/torneio
```

Joga 200 partidas para cada par de vizinhos. Leva cerca de 3 horas, por causa dos pares com Stockfish. Deixe o computador na tomada, sem modo de economia de energia e sem repouso: o Stockfish joga com 600 ms por lance e fica mais fraco num processador mais lento.

Esperado: em todos os pares, o bot mais forte faz mais da metade dos pontos. Entre vizinhos de Maia-3 com força prevista a menos de 60 pontos, 200 partidas não bastam para separar os dois: a margem de erro é de cerca de 50 pontos. Se um desses pares ficar em 50% ou menos, jogue mais 400 partidas dele e some as 600:

```bash
node tools/tournament.mjs 400 --pairs elisa-fabio --save .calibracao/torneio-extra
```

Na calibração do plano, isso aconteceu com Elisa × Fábio: 49,75% nas primeiras 200 e 52,7% nas 600.

```bash
node tools/compare.mjs
```

Esperado: nos bots de Maia-3, os mesmos números de `docs/calibracao.md`, abaixo. Nos de Stockfish, que jogam um lance por posição com tempo fixo, os números oscilam. Léo e Nilo ficam fora da meta em erros graves.

- [x] **Passo 11: registrar a calibração**

`docs/calibracao.md`:

````markdown
# Calibração dos bots

Medida em dezembro de 2026, com o Maia-3 e o Stockfish 19 lite do site.

## Método

**Pessoas.** Para cada bot com rating, 200 partidas públicas de blitz do chess.com, de jogadores a até 50 pontos do rating do bot e no máximo 10 partidas de cada um. Elas foram coletadas pela API pública com `tools/collect-games.mjs`, a partir do ranking de blitz e descendo pelos adversários. Ficaram de fora partidas com menos de 20 meios-lances e partidas de posição inicial diferente.

**Posições.** De cada rating, 600 posições sorteadas entre o 10º e o 119º meio-lance, sempre com a vez da pessoa medida. A abertura fica de fora porque pessoas e bots seguem linhas decoradas.

**Medidas.** O Stockfish avalia todos os lances legais de cada posição até a profundidade 10. A perda de um lance é a chance de vitória perdida, como na análise do site. São comparadas a perda média e a frequência de erros graves, que perdem 20 pontos ou mais.

- Pessoas: o lance que jogaram.
- Bots de Maia-3: todos os lances, cada um pesado pela probabilidade de o bot jogá-lo, já com a temperatura.
- Bots de Stockfish: um lance por posição, jogado como na partida.

**Meta.** A especificação pede as duas medidas a até 20% das pessoas. Com 600 posições, a medida de um rating sozinho oscila cerca de 20% em torno da tendência, tanto quanto a meta. Por isso, a meta de cada bot é a tendência das pessoas: uma curva exponencial ajustada aos 19 ratings juntos.

**Ajuste.** Para cada bot de Maia-3, `tools/compare.mjs --tune` mede o rating interno do catálogo ±500, de 100 em 100, com temperaturas de 0,2 a 2,0. Ficam só os ajustes com rating interno entre 700 e 2200 e, se houver, os que deixam as duas medidas dentro da meta. Entre eles, a ferramenta escolhe a sequência que mais aproxima a diferença de força entre vizinhos da diferença nominal, com cada bot pelo menos 40 pontos de força acima do anterior.

**Modelo de força.** A força prevista de um bot de Maia-3 é `0,525 × rating interno + 171 × ln(1 / temperatura)`, ajustada aos resultados de 16 duelos entre bots. Ela só vale para ratings internos de 700 a 2200, a faixa desses duelos.

**Stockfish.** Os bots de Stockfish jogam com `UCI_Elo` 225 abaixo do rating. Karina ficou com 1975 porque, com 2075, ganhava de João por mais do que os 50 pontos nominais. Os outros seguem a diferença nominal entre os ratings.

**Ordem de força.** Um torneio de 200 partidas entre cada par de vizinhos confere que o mais forte vence o mais fraco. O Stockfish joga com 600 ms por lance, então o torneio precisa do computador na tomada, sem modo de economia de energia e sem repouso.

## Pessoas

| Rating | Perda média: medida / tendência | Erros graves a cada 100 lances: medida / tendência |
|---|---|---|
| 250 | 6,2 / 5,9 | 10,2 / 8,6 |
| 500 | 5,0 / 5,5 | 6,5 / 7,6 |
| 750 | 5,4 / 5,1 | 7,2 / 6,7 |
| 950 | 4,3 / 4,8 | 5,5 / 6,0 |
| 1000 | 4,4 / 4,7 | 5,3 / 5,9 |
| 1200 | 5,2 / 4,5 | 7,3 / 5,3 |
| 1400 | 3,7 / 4,2 | 3,3 / 4,8 |
| 1550 | 3,8 / 4,0 | 3,7 / 4,5 |
| 1600 | 4,6 / 4,0 | 6,0 / 4,3 |
| 1750 | 3,6 / 3,8 | 3,5 / 4,0 |
| 1900 | 3,7 / 3,6 | 4,0 / 3,7 |
| 2000 | 3,8 / 3,5 | 3,7 / 3,6 |
| 2080 | 3,5 / 3,5 | 2,3 / 3,4 |
| 2150 | 3,7 / 3,4 | 5,0 / 3,3 |
| 2200 | 3,4 / 3,3 | 3,7 / 3,2 |
| 2300 | 3,1 / 3,2 | 2,5 / 3,1 |
| 2400 | 3,5 / 3,1 | 3,5 / 2,9 |
| 2500 | 3,0 / 3,1 | 2,5 / 2,8 |
| 2700 | 2,5 / 2,9 | 2,5 / 2,5 |

A perda média cai de 6,2 em 250 para 2,5 em 2700. Em blitz, mesmo pessoas fortes perdem bastante chance por lance, por causa do relógio.

## Bots e pessoas

| Bot | Rating | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Situação |
|---|---|---|---|---|
| Nina | 250 | 6,5 / 5,9 (+11%) | 10,0 / 8,6 (+17%) | ok |
| Beto | 500 | 5,4 / 5,5 (-1%) | 7,7 / 7,6 (+1%) | ok |
| Lia | 750 | 5,0 / 5,1 (-1%) | 6,8 / 6,7 (+2%) | ok |
| Tomás | 950 | 4,5 / 4,8 (-6%) | 6,0 / 6,0 (+0%) | ok |
| Ana | 1000 | 4,2 / 4,7 (-11%) | 5,1 / 5,9 (-14%) | ok |
| Bruno | 1200 | 4,9 / 4,5 (+10%) | 6,4 / 5,3 (+20%) | ok |
| Clara | 1400 | 4,3 / 4,2 (+3%) | 5,4 / 4,8 (+13%) | ok |
| Davi | 1550 | 4,1 / 4,0 (+1%) | 4,8 / 4,5 (+7%) | ok |
| Elisa | 1600 | 3,7 / 4,0 (-7%) | 4,4 / 4,3 (+0%) | ok |
| Fábio | 1750 | 3,5 / 3,8 (-7%) | 4,6 / 4,0 (+15%) | ok |
| Gabi | 1900 | 3,2 / 3,6 (-13%) | 3,6 / 3,7 (-3%) | ok |
| Hugo | 2000 | 3,4 / 3,5 (-4%) | 3,7 / 3,6 (+4%) | ok |
| Iara | 2080 | 3,1 / 3,5 (-10%) | 2,8 / 3,4 (-17%) | ok |
| João | 2150 | 3,1 / 3,4 (-9%) | 3,6 / 3,3 (+9%) | ok |
| Karina | 2200 | 3,3 / 3,3 (-1%) | 3,2 / 3,2 (-1%) | ok |
| Léo | 2300 | 2,9 / 3,2 (-11%) | 1,5 / 3,1 (-51%) | fora da meta |
| Marta | 2400 | 3,5 / 3,1 (+11%) | 2,8 / 2,9 (-3%) | ok |
| Nilo | 2500 | 2,6 / 3,1 (-14%) | 1,0 / 2,8 (-64%) | fora da meta |
| Olga | 2700 | 2,3 / 2,9 (-20%) | 2,0 / 2,5 (-20%) | ok |

## Ajustes

Nos bots de Maia-3, rating interno @ temperatura.

| Bot | Antes | Depois |
|---|---|---|
| Nina | 915 @ 1,6 | 715 @ 0,9 |
| Beto | 1090 @ 1,45 | 890 @ 0,9 |
| Lia | 1258 @ 1,3 | 1058 @ 0,8 |
| Tomás | 1393 @ 1,2 | 1193 @ 0,8 |
| Ana | 1425 @ 1,15 | 1325 @ 0,8 |
| Bruno | 1555 @ 1 | 1455 @ 0,8 |
| Clara | 1685 @ 0,85 | 1585 @ 0,8 |
| Davi | 1785 @ 0,7 | 1685 @ 0,8 |
| Elisa | 1820 @ 0,65 | 1720 @ 0,7 |
| Fábio | 1915 @ 0,55 | 1815 @ 0,7 |
| Gabi | 2015 @ 0,45 | 1915 @ 0,7 |
| Hugo | 2080 @ 0,4 | 2080 @ 0,7 |
| Iara | 2132 @ 0,35 | 2132 @ 0,6 |
| João | 2178 @ 0,3 | 2178 @ 0,5 |
| Karina | `UCI_Elo` 2075 | `UCI_Elo` 1975 |
| Léo | `UCI_Elo` 2135 | `UCI_Elo` 2075 |
| Marta | `UCI_Elo` 2190 | `UCI_Elo` 2175 |
| Nilo | `UCI_Elo` 2245 | `UCI_Elo` 2275 |
| Olga | `UCI_Elo` 2350 | `UCI_Elo` 2475 |

Antes da calibração, as temperaturas iam de 1,6 a 0,3 para afastar as forças nos duelos. Medidos contra pessoas, os bots fracos erravam mais que elas, e os fortes, menos.

## Torneio

| Duelo | Placar do mais forte | Diferença medida | Indicada | Situação |
|---|---|---|---|---|
| Nina × Beto | +127 =25 -48 (70%) | 145 ± 52 | 250 | fora da meta |
| Beto × Lia | +139 =20 -41 (75%) | 186 ± 55 | 250 | ok |
| Lia × Tomás | +114 =20 -66 (62%) | 85 ± 50 | 200 | fora da meta |
| Tomás × Ana | +112 =29 -59 (63%) | 94 ± 50 | 50 | ok |
| Ana × Bruno | +102 =19 -79 (56%) | 40 ± 48 | 200 | fora da meta |
| Bruno × Clara | +109 =26 -65 (61%) | 78 ± 49 | 200 | fora da meta |
| Clara × Davi | +96 =28 -76 (55%) | 35 ± 48 | 150 | fora da meta |
| Davi × Elisa | +97 =22 -81 (54%) | 28 ± 48 | 50 | ok |
| Elisa × Fábio (600 partidas) | +282 =68 -250 (53%) | 19 ± 28 | 150 | fora da meta |
| Fábio × Gabi | +94 =25 -81 (53%) | 23 ± 48 | 150 | fora da meta |
| Gabi × Hugo | +100 =26 -74 (56%) | 45 ± 49 | 100 | ok |
| Hugo × Iara | +112 =27 -61 (63%) | 91 ± 50 | 80 | ok |
| Iara × João | +94 =37 -69 (56%) | 44 ± 49 | 70 | ok |
| João × Karina | +125 =17 -58 (67%) | 121 ± 51 | 50 | ok |
| Karina × Léo | +110 =8 -82 (57%) | 49 ± 49 | 100 | ok |
| Léo × Marta | +118 =4 -78 (60%) | 70 ± 49 | 100 | ok |
| Marta × Nilo | +111 =8 -81 (57%) | 53 ± 49 | 100 | ok |
| Nilo × Olga | +120 =7 -73 (62%) | 83 ± 50 | 200 | fora da meta |
| Olga × Titã | +200 =0 -0 (100%) | 1040 ± 482 | — | ok |

## Diferenças que ficam

**Léo e Nilo erram menos feio que as pessoas.** Os dois ficam dentro da meta na perda média, mas cometem cerca de metade, ou menos, dos erros graves. O Stockfish não tem ajuste para isso. Os bots de Stockfish são medidos com um lance por posição, então a frequência de erros graves de cada um vem de 6 a 20 erros e oscila bastante.

**Os bots ficam mais próximos entre si do que os ratings indicam.** De Nina a João são 1.900 pontos de rating, e as diferenças medidas somam cerca de 900. Oito pares saem da meta de 100 pontos: Nina × Beto, Lia × Tomás, Ana × Bruno, Bruno × Clara, Clara × Davi, Elisa × Fábio, Fábio × Gabi e Nilo × Olga. Entre os bots de Maia-3, as duas metas competem: para afastar mais as forças, eles teriam de errar mais, ou menos, que as pessoas. Foi mantida a semelhança com as pessoas.

**Nem toda ordem está provada.** O mais forte fez mais da metade dos pontos em todos os pares. Em oito deles, porém, a margem de erro ainda alcança o empate: Ana × Bruno, Clara × Davi, Davi × Elisa, Elisa × Fábio, Fábio × Gabi, Gabi × Hugo, Iara × João e Karina × Léo.

**Ajuste e conferência usam as mesmas posições.** Os ajustes dos bots de Maia-3 foram escolhidos nas 600 posições da tabela. Em posições novas, a semelhança com as pessoas pode ser um pouco menor.

**Elisa × Fábio teve partidas extras.** Nas primeiras 200, Fábio fez 49,75% dos pontos. Nas 400 seguintes, 54%. A tabela mostra as 600 juntas: 52,7%.

**Os pares com Stockfish foram jogados duas vezes.** Na primeira, o computador passou para a bateria no meio do torneio. Só a segunda, na tomada, está na tabela. Os últimos dois minutos de Olga × Titã também rodaram na bateria, em um duelo que o Titã venceu por 200 a 0.

## Como repetir

```bash
node tools/collect-games.mjs 200
node tools/compare.mjs --tune
node tools/tournament.mjs 200 --save .calibracao/torneio
node tools/compare.mjs
```

A coleta baixa cerca de 37 MB. A primeira comparação leva cerca de 1 hora em um Mac com 10 núcleos, e o torneio, cerca de 3 horas, com o computador na tomada. Os dados ficam em `.calibracao/`, fora do repositório.
````

- [x] **Passo 12: commit**

```bash
git add .gitignore src tools docs/calibracao.md
git commit -m "feat: bots calibrados contra partidas de pessoas"
```

---

### Tarefa 6: publicação na Vercel

**Arquivos:**
- Criar: `vercel.json`, `scripts/maia.mjs`, `tools/check-site.mjs`
- Modificar: `scripts/fetch-maia.mjs`, `package.json`, `src/ui/AboutScreen.tsx`

**Interfaces:**
- Consome: `sw.js` gerado no build (tarefa 2) e `SOURCE_URL` (tarefa 4).
- Produz:
  - `MAIA_URL` e `MAIA_SHA256` em `scripts/maia.mjs`, usados no download e na conferência
  - `node tools/check-site.mjs <endereço>`, que confere um site publicado

A Vercel compila o site a cada envio ao repositório. O build baixa o Maia-3 da Hugging Face e confere o SHA-256, como no seu computador. Os arquivos de `assets/` têm o nome mudado a cada versão e podem ficar em cache por um ano.

O plano gratuito da Vercel é para uso não comercial. A AGPL-3.0 exige oferecer o código-fonte a quem usa o site, então o repositório precisa ser público.

Os passos 4, 5 e 7 criam conta, repositório e site públicos. Cada um só acontece com a sua aprovação, na hora.

- [x] **Passo 1: configurar a Vercel e a conferência do site**

`vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "no-referrer" }
      ]
    }
  ]
}
```

`scripts/maia.mjs`:

```js
/** Versão fixa do modelo Maia-3 servido pelo site. */
export const MAIA_URL =
  'https://huggingface.co/bqrio/maia3-onnx/resolve/923df9a2e9396b54a09b168bb858ebbd5e5b76bc/maia3-5m.fp16.onnx'
export const MAIA_SHA256 = 'ca22fc3031975932e693f9758149302efc177749165443ed52de828add8864fa'
```

`scripts/fetch-maia.mjs`:

```diff
--- a/scripts/fetch-maia.mjs
+++ b/scripts/fetch-maia.mjs
@@ -1,19 +1,16 @@
 import { createHash } from 'node:crypto'
 import { mkdir, readFile, writeFile } from 'node:fs/promises'
-
-const URL_MODEL =
-  'https://huggingface.co/bqrio/maia3-onnx/resolve/923df9a2e9396b54a09b168bb858ebbd5e5b76bc/maia3-5m.fp16.onnx'
-const SHA256 = 'ca22fc3031975932e693f9758149302efc177749165443ed52de828add8864fa'
+import { MAIA_SHA256, MAIA_URL } from './maia.mjs'
 
 const folder = new URL('../public/engines/', import.meta.url)
 const target = new URL('maia3-5m.fp16.onnx', folder)
 
-const matches = (bytes) => createHash('sha256').update(bytes).digest('hex') === SHA256
+const matches = (bytes) => createHash('sha256').update(bytes).digest('hex') === MAIA_SHA256
 
 const existing = await readFile(target).catch(() => null)
 if (!existing || !matches(existing)) {
   console.log('Baixando o modelo Maia-3 (10,8 MB)...')
-  const response = await fetch(URL_MODEL)
+  const response = await fetch(MAIA_URL)
   if (!response.ok) throw new Error(`Falha ao baixar o Maia-3: ${response.status}`)
   const bytes = Buffer.from(await response.arrayBuffer())
   if (!matches(bytes)) throw new Error('O modelo baixado não confere com o SHA-256 esperado.')
```

`package.json`:

```diff
--- a/package.json
+++ b/package.json
@@ -4,6 +4,9 @@
   "version": "0.1.0",
   "type": "module",
   "license": "AGPL-3.0-only",
+  "engines": {
+    "node": ">=22"
+  },
   "scripts": {
     "engines": "node scripts/copy-engines.mjs && node scripts/fetch-maia.mjs",
     "predev": "npm run engines",
```

`tools/check-site.mjs`:

```js
/**
 * Confere um site publicado: HTTPS, todos os arquivos do modo offline e o modelo Maia-3 íntegro.
 *
 * Uso: node tools/check-site.mjs https://seu-site.vercel.app
 */
import { createHash } from 'node:crypto'
import { MAIA_SHA256 } from '../scripts/maia.mjs'

const site = new URL(process.argv[2] ?? '')
const problems = []
const check = (ok, message) => {
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${message}`)
  if (!ok) problems.push(message)
}

const local = ['localhost', '127.0.0.1'].includes(site.hostname)
check(site.protocol === 'https:' || local, 'HTTPS, necessário para o Safari rodar o Maia-3 na velocidade normal')

const worker = await fetch(new URL('sw.js', site))
check(worker.ok, `sw.js responde (${worker.status})`)
const source = await worker.text()
const { precache, onDemand } = JSON.parse(source.match(/= (\{"version".*\})\n/)?.[1] ?? '{"precache":[],"onDemand":[]}')
check(precache.length > 0, `sw.js lista ${precache.length} arquivos para guardar na instalação`)

for (const path of [...precache, ...onDemand]) {
  const response = await fetch(new URL(path, site), { headers: { 'Accept-Encoding': 'br, gzip' } })
  const bytes = Buffer.from(await response.arrayBuffer())
  check(response.ok, `${path} (${response.status}, ${(bytes.length / 1e6).toFixed(1)} MB${response.headers.get('content-encoding') ? `, ${response.headers.get('content-encoding')}` : ''})`)
  if (path.endsWith('.wasm')) check(response.headers.get('content-type') === 'application/wasm', `${path} com tipo application/wasm`)
  if (path.endsWith('.onnx')) check(createHash('sha256').update(bytes).digest('hex') === MAIA_SHA256, `${path} confere com o SHA-256 esperado`)
}

if (problems.length > 0) {
  console.log(`\n${problems.length} problema(s).`)
  process.exitCode = 1
} else console.log('\nTudo certo.')
```

- [x] **Passo 2: conferir o site compilado no seu computador**

Em um terminal:

```bash
npm run build && npm run preview
```

Em outro:

```bash
node tools/check-site.mjs http://localhost:4173/
```

Esperado: todas as linhas com "ok" e "Tudo certo." no fim, com o modelo conferido pelo SHA-256.

- [x] **Passo 3: commit**

```bash
git add vercel.json package.json scripts tools
git commit -m "chore: publicação na Vercel e conferência do site"
```

- [x] **Passo 4: criar o repositório público (com sua aprovação)**

Crie um repositório público vazio no GitHub, sem README nem licença, por exemplo `treino-xadrez`. Depois:

```bash
git remote add origin https://github.com/SEU-USUARIO/treino-xadrez.git
git push -u origin main
```

Confira no GitHub que `.calibracao/`, `node_modules/` e `public/engines/` não foram enviados.

- [x] **Passo 5: apontar o link do código-fonte**

Em `src/ui/AboutScreen.tsx`, troque `null` pelo endereço do repositório:

```diff
-export const SOURCE_URL: string | null = null
+export const SOURCE_URL: string | null = 'https://github.com/SEU-USUARIO/treino-xadrez'
```

Comando: `npm test && npx tsc --noEmit && npm run e2e`
Esperado: todos os testes passam.

```bash
git add src/ui/AboutScreen.tsx
git commit -m "chore: link do código-fonte na tela Sobre"
git push
```

- [x] **Passo 6: importar o projeto na Vercel (com sua aprovação)**

Em vercel.com, entre com a conta do GitHub e escolha "Add New…", "Project" e o repositório. A Vercel lê o `vercel.json`. Não mude nada e clique em "Deploy".

- [x] **Passo 7: conferir o site publicado**

```bash
node tools/check-site.mjs https://SEU-PROJETO.vercel.app/
```

Esperado: "Tudo certo." A linha do runtime do Maia-3 deve mostrar `br` ou `gzip`. Com compressão, o primeiro download de um bot de Maia-3 cai de 26 MB para cerca de 15 MB.

**Depois da publicação.** O `check-site.mjs` passou em https://treino-xadrez-kohl.vercel.app/, com compressão `br`. Uma partida no site publicado mostrou um defeito que os testes não viam: na primeira visita, quem abria um bot de Maia-3 antes de o service worker ficar pronto não tinha o modelo guardado, e o bot não abria sem internet. A correção está em `service-worker.js`, `register.ts` e `LoadingScreen.tsx`, com um teste novo em `e2e/offline.spec.ts`. Os testes de navegador passaram de 172 para 176.

---

### Tarefa 7: documentação e verificação

**Arquivos:**
- Modificar: `README.md`

- [x] **Passo 1: atualizar o README**

`README.md`:

```diff
--- a/README.md
+++ b/README.md
@@ -8,6 +8,8 @@ Durante a partida você pode pedir dica, desfazer lances e ligar a barra de aval
 
 As partidas ficam guardadas neste navegador. No histórico, você pode continuar, analisar lance a lance, exportar em PGN ou apagar cada uma.
 
+Depois da primeira visita, o site funciona sem internet e pode ser adicionado à tela inicial. No computador, dá para jogar pelo teclado: Tab até o tabuleiro, setas para escolher a casa e Enter para mover.
+
 ## Rodar
 
 Requer Node 22 ou mais novo.
@@ -37,10 +39,32 @@ Comparar a força de dois bots:
 
 Medir o Maia-3 em um aparelho: abra o site com `#diagnostico` no fim do endereço.
 
+## Calibrar os bots
+
+Compare os erros de cada bot com os de pessoas do mesmo rating, nas mesmas posições:
+
+    node tools/collect-games.mjs 200
+    node tools/compare.mjs
+
+O primeiro comando baixa cerca de 37 MB de partidas públicas da API do chess.com para `.calibracao/`, que fica fora do repositório. O segundo leva cerca de 1 hora na primeira vez e reaproveita as avaliações depois. Com `--tune`, ele sugere rating interno e temperatura para os bots de Maia-3.
+
+Torneio entre bots vizinhos, com 200 partidas por par. Leva cerca de 3 horas, por causa dos bots de Stockfish. Deixe o computador na tomada, sem modo de economia de energia e sem repouso: o Stockfish joga com tempo fixo por lance e fica mais fraco num processador mais lento.
+
+    node tools/tournament.mjs 200
+
+Os resultados ficam em `docs/calibracao.md`.
+
+## Publicar
+
+A Vercel publica o site a cada envio ao GitHub. Para conferir um endereço:
+
+    node tools/check-site.mjs https://seu-site.vercel.app/
+
 ## Documentação
 
 - Especificação: `docs/superpowers/specs/2026-12-17-chess-pve-design.md`
 - Roteiro: `docs/superpowers/plans/2026-12-17-roteiro.md`
+- Calibração: `docs/calibracao.md`
 
 ## Licença
 
```

- [x] **Passo 2: verificar do zero**

Comando: `rm -rf node_modules dist public/engines public/icons && npm ci && npm run engines && npm test && npm run test:model && npm run e2e`
Esperado: 140 testes unitários, 2 com o modelo real e 172 de navegador passam.

- [x] **Passo 3: commit**

```bash
git add README.md
git commit -m "docs: calibração, uso offline e publicação no README"
git push
```

- [ ] **Passo 4: testar no celular, no site publicado**

Use o endereço da Vercel em um iPhone e em um Android. Isto também cobre os testes de celular das etapas 1 a 4, que continuam pendentes.

- jogar uma partida inteira contra Nina, uma contra Elisa e uma contra Karina;
- adicionar o site à tela inicial, ativar o modo avião e jogar contra Nina pelo ícone;
- fechar o site no meio de uma partida e continuar depois;
- analisar uma partida de cerca de 40 lances, anotando o tempo (meta: menos de 90 s);
- exportar um PGN;
- abrir `#diagnostico` e anotar o tempo de carregamento e o lance mediano do Maia-3;
- no iPhone, ligar o VoiceOver e jogar alguns lances tocando nas casas.
