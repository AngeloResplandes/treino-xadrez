# Etapa 2: elenco completo — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** jogar contra os 20 bots, de 250 à força máxima, com o Maia-3 imitando jogadores humanos até 2150.

**Arquitetura:** o Maia-3 roda em um segundo Web Worker, com `onnxruntime-web`. Um cliente com fila cuida do download, do cancelamento e das falhas, no mesmo formato do cliente do Stockfish. `chooseMove` decide entre repertório, Maia-3 e Stockfish, e as telas continuam sem saber qual motor respondeu.

**Tecnologias:** as da etapa 1, mais `onnxruntime-web` 1.31.1 e o modelo Maia-3 5M (fp16). Python, via `uv`, só para gerar os dados de referência.

**Especificação:** [2026-12-17-chess-pve-design.md](../specs/2026-12-17-chess-pve-design.md) · **Roteiro:** [2026-12-17-roteiro.md](2026-12-17-roteiro.md)

## Restrições globais

- Textos da interface em português do Brasil. Nomes das faixas em inglês.
- Licença do projeto: AGPL-3.0. O Maia-3 também é AGPL-3.0.
- Site estático, sem servidor próprio. Nenhum dado sai do navegador.
- Avatares desenhados neste projeto. Nenhum arquivo do chess.com.
- Motores em uma thread, sem cabeçalhos especiais na hospedagem.
- Modelo em versão fixa, com SHA-256 conferido ao baixar.
- O rating enviado ao Maia-3 usa a escala de blitz do Lichess. O rating exibido usa a do chess.com.
- A troca do Maia-3 pelo Stockfish nunca é silenciosa.
- Versões de dependências fixas, sem `^`. Node 22 ou mais novo.

## O que já foi medido

Este código foi testado em uma pasta temporária, em um Mac, antes de o plano ser escrito.

| Medida | Resultado |
|---|---|
| Tempo por lance do Maia-3 | 34 ms no lance mediano, 70 ms no mais lento |
| Carregar o modelo, com arquivos locais | 1,1 s |
| Download | 25,6 MB sem compressão, cerca de 15 MB se a hospedagem comprimir o runtime |
| Partidas entre bots de Maia-3 | 7 completas, sem lance ilegal |

**Ainda não medido:** a comparação com o modelo oficial (tarefa 1) e o desempenho em celulares reais (tarefa 3). As duas são pontos de decisão.

### Força dos bots

Com temperatura 1 em todos, como previa a especificação, a ordem dos bots ficou certa, mas as distâncias não. João marcou só 17% contra Karina, que deveria estar 50 pontos acima. Por isso, o catálogo usa temperatura decrescente: 1,6 para Nina até 0,3 para João.

| Duelo | Diferença indicada | Temperatura 1 | Temperatura do catálogo |
|---|---|---|---|
| Nina × Ana | 750 | 319 (40 partidas) | 325 ± 129 (60 partidas) |
| Ana × Elisa | 600 | 117 (40 partidas) | 352 ± 137 (60 partidas) |
| Elisa × João | 550 | 158 (40 partidas) | 215 ± 105 (60 partidas) |
| João × Karina | 50 | 280 (30 partidas, Karina com 0,3 s por lance) | 35 ± 153 (20 partidas) |

A correção ajudou entre Ana e Karina, mas a distância entre Nina e Ana não mudou, e os bots de Maia-3 continuam mais próximos entre si do que o rating indica. São amostras pequenas, com margem de erro grande. Elas comparam os bots entre si, e não com pessoas. A comparação com partidas reais do chess.com continua na etapa 5 e define os valores finais.

**Resultado na execução** (60 partidas por duelo, somadas às 60 anteriores): Nina × Ana 400, Ana × Elisa 365 e Elisa × João 191 pontos de diferença.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `scripts/fetch-maia.mjs` | Baixar o modelo e conferir o SHA-256 |
| `tools/maia-reference/generate.py` | Gerar posições de referência com o modelo oficial |
| `tools/duel.mjs` | Medir a diferença de força entre dois bots |
| `src/engines/error.ts` | Erro comum aos motores |
| `src/engines/index.ts` | Os dois motores usados pelo site |
| `src/engines/maia/encoding.ts` | Posição → entrada do modelo, e saída → probabilidades |
| `src/engines/maia/session.ts` | Executar o modelo, no worker ou em Node |
| `src/engines/maia/protocol.ts` | Mensagens entre página e worker |
| `src/engines/maia/maia.worker.ts` | Download com progresso e execução |
| `src/engines/maia/client.ts` | Fila, cancelamento, limite de espera e reinício |
| `src/engines/maia/model.check.ts` | Testes com o modelo real |
| `src/bots/openings.ts` | Repertórios |
| `src/ui/LoadingScreen.tsx` | Progresso do download e escolha quando ele falha |
| `src/ui/Diagnostics.tsx` | Medição em aparelhos reais |

Os trechos em `diff` podem ser aplicados com `git apply`.

---

### Tarefa 1: modelo e conversão de posições

**Arquivos:**
- Criar: `scripts/fetch-maia.mjs`, `src/engines/maia/encoding.ts`, `src/engines/maia/session.ts`, `tools/maia-reference/generate.py`, `src/engines/maia/reference.json` (gerado)
- Modificar: `package.json`, `vite.config.ts`
- Testar: `src/engines/maia/encoding.test.ts`, `src/engines/maia/model.check.ts`

**Interfaces:**
- Consome: `chess.js`.
- Produz:
  - `encodeBoard(fen): Float32Array`, `moveIndex(uci, turn): number`, `VOCABULARY_SIZE`
  - `type Policy = { moves: { uci: string; probability: number }[]; win: number }`
  - `decodePolicy(fen, moveLogits, valueLogits): Policy`
  - `createPredict(runtime, model): Promise<Predict>`, com `Predict = (tokens, rating) => Promise<{ moveLogits; valueLogits }>`

O modelo sempre joga de brancas. Com as pretas na vez, o tabuleiro é espelhado, as cores trocam e os lances também são espelhados. Um erro aqui não gera falha visível: o bot só joga mal. Por isso existe a comparação com o modelo oficial.

- [x] **Passo 1: guardar o plano e configurar o projeto**

```bash
git add docs
git commit -m "docs: plano da etapa 2"
```

`package.json`:

```diff
--- a/package.json
+++ b/package.json
@@ -5,17 +5,20 @@
   "type": "module",
   "license": "AGPL-3.0-only",
   "scripts": {
-    "engines": "node scripts/copy-engines.mjs",
+    "engines": "node scripts/copy-engines.mjs && node scripts/fetch-maia.mjs",
     "predev": "npm run engines",
     "dev": "vite",
     "prebuild": "npm run engines",
     "build": "tsc --noEmit && vite build",
     "preview": "vite preview",
-    "test": "vitest run",
+    "test": "vitest run --project unit",
+    "pretest:model": "npm run engines",
+    "test:model": "vitest run --project model",
     "e2e": "playwright test"
   },
   "dependencies": {
     "chess.js": "1.4.0",
+    "onnxruntime-web": "1.31.1",
     "react": "19.3.1",
     "react-chessboard": "5.12.4",
     "react-dom": "19.3.1",
```

`vite.config.ts`:

```diff
--- a/vite.config.ts
+++ b/vite.config.ts
@@ -3,5 +3,11 @@ import { defineConfig } from 'vitest/config'
 
 export default defineConfig({
   plugins: [react()],
-  test: { include: ['src/**/*.test.ts'] },
+  test: {
+    projects: [
+      { test: { name: 'unit', include: ['src/**/*.test.ts'] } },
+      // Carrega o modelo de verdade e leva cerca de um minuto.
+      { test: { name: 'model', include: ['src/**/*.check.ts'] } },
+    ],
+  },
 })
```

`scripts/fetch-maia.mjs`:

```js
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const URL_MODEL =
  'https://huggingface.co/bqrio/maia3-onnx/resolve/923df9a2e9396b54a09b168bb858ebbd5e5b76bc/maia3-5m.fp16.onnx'
const SHA256 = 'ca22fc3031975932e693f9758149302efc177749165443ed52de828add8864fa'

const folder = new URL('../public/engines/', import.meta.url)
const target = new URL('maia3-5m.fp16.onnx', folder)

const matches = (bytes) => createHash('sha256').update(bytes).digest('hex') === SHA256

const existing = await readFile(target).catch(() => null)
if (!existing || !matches(existing)) {
  console.log('Baixando o modelo Maia-3 (10,8 MB)...')
  const response = await fetch(URL_MODEL)
  if (!response.ok) throw new Error(`Falha ao baixar o Maia-3: ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!matches(bytes)) throw new Error('O modelo baixado não confere com o SHA-256 esperado.')
  await mkdir(folder, { recursive: true })
  await writeFile(target, bytes)
}
```

- [x] **Passo 2: instalar e baixar o modelo**

Comando: `npm install && npm run engines && ls -l public/engines`
Esperado: `maia3-5m.fp16.onnx` com 10755531 bytes. Rodar de novo não baixa outra vez.

- [x] **Passo 3: escrever o teste da conversão**

`src/engines/maia/encoding.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { BOARD_SIZE, decodePolicy, encodeBoard, moveIndex, VOCABULARY_SIZE } from './encoding'

const WHITE = 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8'
const BLACK = WHITE.replace(' w ', ' b ')

const at = (tokens: Float32Array, square: number) => [...tokens.slice(square * 12, square * 12 + 12)].indexOf(1)

describe('encodeBoard', () => {
  it('marca uma peça por casa, com as do jogador nos seis primeiros canais', () => {
    const tokens = encodeBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(tokens).toHaveLength(BOARD_SIZE)
    expect(tokens.reduce((sum, value) => sum + value, 0)).toBe(32)
    expect(at(tokens, 0)).toBe(3) // a1: torre própria
    expect(at(tokens, 4)).toBe(5) // e1: rei próprio
    expect(at(tokens, 8)).toBe(0) // a2: peão próprio
    expect(at(tokens, 60)).toBe(11) // e8: rei adversário
    expect(at(tokens, 28)).toBe(-1) // e4: vazia
  })

  it('espelha o tabuleiro com as pretas na vez', () => {
    expect(encodeBoard(BLACK)).toEqual(encodeBoard(WHITE))
    expect(encodeBoard('4k3/8/8/8/8/8/P7/4K3 b - - 0 1')).not.toEqual(encodeBoard('4k3/8/8/8/8/8/P7/4K3 w - - 0 1'))
  })
})

describe('moveIndex', () => {
  it('segue a ordem do vocabulário oficial', () => {
    expect(moveIndex('a1a1', 'w')).toBe(0)
    expect(moveIndex('e2e4', 'w')).toBe(12 * 64 + 28)
    expect(moveIndex('a7a8q', 'w')).toBe(4096)
    expect(moveIndex('a7b8n', 'w')).toBe(4096 + 4 + 3)
    expect(moveIndex('h7h8n', 'w')).toBe(VOCABULARY_SIZE - 1)
  })

  it('espelha os lances das pretas', () => {
    expect(moveIndex('e7e5', 'b')).toBe(moveIndex('e2e4', 'w'))
    expect(moveIndex('g2h1r', 'b')).toBe(moveIndex('g7h8r', 'w'))
  })
})

describe('decodePolicy', () => {
  it('distribui a probabilidade só entre lances legais', () => {
    const fen = '4k3/8/8/8/8/8/8/K7 b - - 0 1'
    const logits = new Float32Array(VOCABULARY_SIZE)
    logits[moveIndex('a1a2', 'b')] = 100 // ilegal: não há peça preta ali
    logits[moveIndex('e8d7', 'b')] = Math.log(3)
    const { moves, win } = decodePolicy(fen, logits, new Float32Array([0, 0, Math.log(2)]))
    expect(moves).toHaveLength(5)
    expect(moves.find((move) => move.uci === 'e8d7')?.probability).toBeCloseTo(3 / 7)
    expect(moves.reduce((sum, move) => sum + move.probability, 0)).toBeCloseTo(1)
    expect(win).toBeCloseTo(0.5)
  })
})
```

- [x] **Passo 4: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./encoding` não existe.

- [x] **Passo 5: implementar a conversão**

`src/engines/maia/encoding.ts`:

```ts
import { Chess } from 'chess.js'

/** Entrada do modelo: 64 casas (a1 = 0, h8 = 63) × 12 peças. */
export const BOARD_SIZE = 64 * 12

/** Saída do modelo: 64 × 64 pares de casas, mais 256 promoções. */
export const VOCABULARY_SIZE = 64 * 64 + 256

const PIECES = 'pnbrqk'
const PROMOTIONS = 'qrbn'

const squareIndex = (square: string) => (Number(square[1]) - 1) * 8 + square.charCodeAt(0) - 97

const mirrorSquare = (square: string) => square[0] + (9 - Number(square[1]))

/** O modelo sempre joga de brancas. Com as pretas na vez, o tabuleiro é espelhado e as cores trocam. */
export function encodeBoard(fen: string): Float32Array {
  const chess = new Chess(fen)
  const mover = chess.turn()
  const tokens = new Float32Array(BOARD_SIZE)
  for (const piece of chess.board().flat()) {
    if (!piece) continue
    const square = squareIndex(mover === 'w' ? piece.square : mirrorSquare(piece.square))
    const channel = PIECES.indexOf(piece.type) + (piece.color === mover ? 0 : 6)
    tokens[square * 12 + channel] = 1
  }
  return tokens
}

/** Posição do lance na saída do modelo. Promoções vêm depois dos 4096 pares de casas. */
export function moveIndex(uci: string, turn: 'w' | 'b'): number {
  const side = (square: string) => (turn === 'w' ? square : mirrorSquare(square))
  const from = side(uci.slice(0, 2))
  const to = side(uci.slice(2, 4))
  if (uci.length === 4) return squareIndex(from) * 64 + squareIndex(to)
  const file = (square: string) => square.charCodeAt(0) - 97
  return 64 * 64 + file(from) * 32 + file(to) * 4 + PROMOTIONS.indexOf(uci[4])
}

export type Policy = {
  /** Probabilidade de cada lance legal. A soma é 1. */
  moves: { uci: string; probability: number }[]
  /** Chance de vitória de quem tem a vez, de 0 a 1. */
  win: number
}

/** Descarta os lances ilegais e transforma as saídas brutas do modelo em probabilidades. */
export function decodePolicy(fen: string, moveLogits: Float32Array, valueLogits: Float32Array): Policy {
  const chess = new Chess(fen)
  const legal = chess.moves({ verbose: true }).map((move) => move.lan)
  const probabilities = softmax(legal.map((uci) => moveLogits[moveIndex(uci, chess.turn())]))
  const [, , win] = softmax([...valueLogits])
  return { moves: legal.map((uci, index) => ({ uci, probability: probabilities[index] })), win }
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits)
  const weights = logits.map((logit) => Math.exp(logit - max))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => weight / total)
}
```

- [x] **Passo 6: ver o teste passar**

Comando: `npm test`
Esperado: 43 testes passam.

- [x] **Passo 7: executar o modelo e gerar a referência oficial**

`src/engines/maia/session.ts`:

```ts
import * as ort from 'onnxruntime-web/wasm'

export type Prediction = { moveLogits: Float32Array; valueLogits: Float32Array }

export type Predict = (tokens: Float32Array, rating: number) => Promise<Prediction>

/** Roda no worker do site e nos testes em Node. */
export async function createPredict(runtime: ArrayBuffer, model: Uint8Array): Promise<Predict> {
  // Uma thread dispensa os cabeçalhos especiais que SharedArrayBuffer exigiria da hospedagem.
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = runtime
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    // Níveis acima de "basic" falham em modelos fp16.
    graphOptimizationLevel: 'basic',
  })

  return async (tokens, rating) => {
    const ratings = new ort.Tensor('float32', new Float32Array([rating]), [1])
    const output = await session.run({
      tokens: new ort.Tensor('float32', tokens, [1, 64, 12]),
      elo_self: ratings,
      elo_oppo: ratings,
    })
    return {
      moveLogits: output.logits_move.data as Float32Array,
      valueLogits: output.logits_value.data as Float32Array,
    }
  }
}
```

`src/engines/maia/model.check.ts`:

```ts
import { readFile } from 'node:fs/promises'
import { beforeAll, describe, expect, it } from 'vitest'
import { decodePolicy, encodeBoard } from './encoding'
import { createPredict, type Predict } from './session'

type ReferenceCase = { fen: string; rating: number; win: number; moves: Record<string, number> }

let predict: Predict
let reference: ReferenceCase[]

beforeAll(async () => {
  const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
  const model = await readFile('public/engines/maia3-5m.fp16.onnx')
  reference = JSON.parse(await readFile('src/engines/maia/reference.json', 'utf8'))
  predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
}, 30_000)

const policy = async ({ fen, rating }: { fen: string; rating: number }) => {
  const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
  return decodePolicy(fen, moveLogits, valueLogits)
}

describe('Maia-3 no navegador', () => {
  it('dá as mesmas probabilidades que o modelo oficial', async () => {
    expect(reference).toHaveLength(50)
    for (const { fen, rating, win, moves } of reference) {
      const actual = await policy({ fen, rating })
      expect(Math.abs(actual.win - win), `vitória em ${fen}`).toBeLessThanOrEqual(0.005)
      expect(actual.moves.map((move) => move.uci).sort(), fen).toEqual(Object.keys(moves).sort())
      for (const { uci, probability } of actual.moves) {
        expect(Math.abs(probability - moves[uci]), `${uci} em ${fen}`).toBeLessThanOrEqual(0.005)
      }
    }
  }, 30_000)
})
```

`tools/maia-reference/generate.py`:

```python
# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "maia3 @ git+https://github.com/CSSLab/maia3@1e13597c42d4858b7cfd7cfdae01e297263364b2",
# ]
# ///
"""Gera as posições de referência com o modelo oficial do Maia-3.

Uso: uv run tools/maia-reference/generate.py > src/engines/maia/reference.json
"""

import json
import random

import chess
import torch
from maia3.dataset import get_historical_tokens, get_legal_moves_mask, tokenize_board
from maia3.uci import Maia3UCIEngine, parse_args
from maia3.utils import get_all_possible_moves, mirror_move

REVISION = "b6559de2398d7140b985f28fd2c19fb5e47ddabe"

# Casos que uma conversão errada costuma quebrar: pretas na vez, roque, en passant, promoção e xeque.
SPECIAL = [
    chess.STARTING_FEN,
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8",
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 0 8",
    "rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
    "rnbqkbnr/pppp1ppp/8/8/3Pp3/2N2N2/PPP1PPPP/R1BQKB1R b KQkq d3 0 3",
    "1n2k3/P7/8/8/8/8/6p1/4K2N w - - 0 1",
    "1n2k3/P7/8/8/8/8/6p1/4K2N b - - 0 1",
    "rnbqk1nr/pppp1ppp/8/4p3/1b1P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 2 3",
    "4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1",
]


def positions(total: int) -> list[str]:
    rng = random.Random(2026)
    fens = list(SPECIAL)
    while len(fens) < total:
        board = chess.Board()
        for _ in range(rng.randint(4, 90)):
            if board.is_game_over():
                break
            board.push(rng.choice(list(board.legal_moves)))
        if not board.is_game_over():
            fens.append(board.fen())
    return fens


def main() -> None:
    cfg = parse_args(["--model", "maia3-5m", "--device", "cpu", "--revision", REVISION])
    engine = Maia3UCIEngine(cfg)
    engine.ensure_model_loaded()
    vocabulary = {move: index for index, move in enumerate(get_all_possible_moves())}
    by_index = {index: move for move, index in vocabulary.items()}
    rng = random.Random(64)

    cases = []
    for fen in positions(50):
        board = chess.Board(fen)
        rating = rng.randrange(600, 2601, 50)
        tokens = get_historical_tokens([tokenize_board(board)], cfg, 0.0, 0.0, 0.0, 0.0).unsqueeze(0)
        ratings = torch.tensor([rating])
        with torch.no_grad():
            move_logits, value_logits, _ = engine.model(tokens, ratings, ratings)
        legal = get_legal_moves_mask(board, vocabulary)
        policy = torch.softmax(move_logits[0].float().masked_fill(~legal, float("-inf")), dim=-1)
        moves = {}
        for index in legal.nonzero().flatten().tolist():
            uci = by_index[index] if board.turn == chess.WHITE else mirror_move(by_index[index])
            moves[uci] = round(policy[index].item(), 6)
        win = torch.softmax(value_logits[0].float(), dim=-1)[2].item()
        cases.append({"fen": fen, "rating": rating, "win": round(win, 6), "moves": moves})

    print("[\n" + ",\n".join(json.dumps(case) for case in cases) + "\n]")


if __name__ == "__main__":
    main()
```

Comando: `uv run tools/maia-reference/generate.py > src/engines/maia/reference.json`
Esperado: 50 posições em JSON. O comando baixa o pacote oficial do GitHub, o PyTorch e o modelo original, em versões fixas, e os executa neste computador. Só é preciso rodá-lo uma vez, porque o resultado entra no repositório.

- [x] **Passo 8: comparar com o modelo oficial**

Comando: `npm run test:model`
Esperado: 1 teste passa, com diferença de até 0,005 por probabilidade.

**Ponto de decisão:** se a comparação falhar, pare. Não aumente a tolerância. Ou a conversão está errada, ou o arquivo ONNX de terceiros não equivale ao original.

- [x] **Passo 9: commit**

```bash
git add -A
git commit -m "feat: conversão de posições e execução do Maia-3"
```

---

### Tarefa 2: worker e cliente do Maia-3

**Arquivos:**
- Criar: `src/engines/error.ts`, `src/engines/index.ts`, `src/engines/maia/protocol.ts`, `src/engines/maia/maia.worker.ts`, `src/engines/maia/client.ts`
- Modificar: `src/engines/stockfish.ts`, `src/engines/stockfish.test.ts`, `src/bots/chooseMove.ts`
- Testar: `src/engines/maia/client.test.ts`

**Interfaces:**
- Consome: `encodeBoard`, `decodePolicy` e `createPredict` da tarefa 1.
- Produz:
  - `class EngineError`, agora em `src/engines/error.ts`
  - `class MaiaClient` com `ready: boolean`, `load(onProgress?): Promise<void>`, `policy({ fen, rating }, signal): Promise<Policy>` e `dispose()`
  - `engines = { stockfish, maia }`, em `src/engines/index.ts`

O limite de espera do download conta o tempo **sem progresso**, e não o total. Assim, uma conexão lenta termina, e uma parada é detectada em 30 s.

- [x] **Passo 1: mover o erro comum**

`src/engines/error.ts`:

```ts
export class EngineError extends Error {}
```

`src/engines/stockfish.ts`:

```diff
--- a/src/engines/stockfish.ts
+++ b/src/engines/stockfish.ts
@@ -1,3 +1,5 @@
+import { EngineError } from './error'
+
 export type UciWorker = {
   postMessage(command: string): void
   terminate(): void
@@ -13,8 +15,6 @@ export type Search = {
   elo: number | null
 }
 
-export class EngineError extends Error {}
-
 type Pending = { matches: (line: string) => boolean; resolve: (line: string) => void; reject: (error: Error) => void }
 
 const ENGINE_URL = `${import.meta.env.BASE_URL}engines/stockfish-19-lite-single.js`
```

`src/engines/stockfish.test.ts`:

```diff
--- a/src/engines/stockfish.test.ts
+++ b/src/engines/stockfish.test.ts
@@ -1,5 +1,6 @@
 import { describe, expect, it, vi } from 'vitest'
-import { EngineError, StockfishClient, type UciWorker } from './stockfish'
+import { EngineError } from './error'
+import { StockfishClient, type UciWorker } from './stockfish'
 
 const search = { moves: ['e2e4'], movetimeMs: 10, elo: 2075 }
 const never = new AbortController().signal
```

`src/bots/chooseMove.ts`:

```diff
--- a/src/bots/chooseMove.ts
+++ b/src/bots/chooseMove.ts
@@ -1,4 +1,5 @@
-import { EngineError, type Search } from '../engines/stockfish'
+import { EngineError } from '../engines/error'
+import type { Search } from '../engines/stockfish'
 import { isLegal } from '../game/game'
 import { botById } from './catalog'
 
```

Comando: `npm test`
Esperado: 43 testes passam.

- [x] **Passo 2: escrever o teste do cliente**

`src/engines/maia/client.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { START_FEN } from '../../game/game'
import { EngineError } from '../error'
import { MaiaClient, type MaiaWorker } from './client'
import { moveIndex, VOCABULARY_SIZE } from './encoding'
import type { MaiaCommand, MaiaEvent } from './protocol'

const request = { fen: START_FEN, rating: 1500 }
const never = new AbortController().signal

const favouring = (uci: string): MaiaEvent => {
  const moveLogits = new Float32Array(VOCABULARY_SIZE)
  moveLogits[moveIndex(uci, 'w')] = 20
  return { type: 'prediction', moveLogits, valueLogits: new Float32Array(3) }
}

type Reply = (event: MaiaEvent) => void

/** Worker falso: cada teste decide como ele responde. */
function fakeWorker(onPredict: (reply: Reply) => void, onLoad: (reply: Reply) => void = (reply) => reply({ type: 'ready' })) {
  const sent: MaiaCommand[] = []
  const worker: MaiaWorker = {
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
    postMessage(command) {
      sent.push(command)
      const reply: Reply = (data) => queueMicrotask(() => worker.onmessage?.({ data }))
      if (command.type === 'load') onLoad(reply)
      else onPredict(reply)
    },
  }
  return { worker, sent }
}

const best = async (policy: ReturnType<MaiaClient['policy']>) =>
  (await policy).moves.reduce((top, move) => (move.probability > top.probability ? move : top)).uci

describe('MaiaClient', () => {
  it('carrega uma vez, informa o progresso e responde', async () => {
    const { worker, sent } = fakeWorker(
      (reply) => reply(favouring('e2e4')),
      (reply) => (reply({ type: 'progress', fraction: 0.5 }), reply({ type: 'ready' })),
    )
    const client = new MaiaClient(() => worker)
    const onProgress = vi.fn()
    await Promise.all([client.load(onProgress), client.load()])
    expect(client.ready).toBe(true)
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(0.5)
    expect(await best(client.policy(request, never))).toBe('e2e4')
    expect(sent.map((command) => command.type)).toEqual(['load', 'predict'])
  })

  it('permite tentar de novo quando o download falha', async () => {
    const broken = fakeWorker(
      () => undefined,
      (reply) => reply({ type: 'error', message: 'sem rede' }),
    )
    const healthy = fakeWorker((reply) => reply(favouring('e2e4')))
    const workers = [broken.worker, healthy.worker]
    const client = new MaiaClient(() => workers.shift()!)
    await expect(client.load()).rejects.toThrow('sem rede')
    expect(client.ready).toBe(false)
    await client.load()
    expect(client.ready).toBe(true)
  })

  it('só desiste do download quando ele para de avançar', async () => {
    const slow = fakeWorker(
      () => undefined,
      (reply) => {
        for (const delay of [15, 30, 45]) setTimeout(() => reply({ type: 'progress', fraction: delay / 60 }), delay)
        setTimeout(() => reply({ type: 'ready' }), 60)
      },
    )
    await expect(new MaiaClient(() => slow.worker, 25, 25).load()).resolves.toBeUndefined()
    const stuck = fakeWorker(
      () => undefined,
      () => undefined,
    )
    await expect(new MaiaClient(() => stuck.worker, 25, 25).load()).rejects.toThrow(EngineError)
  })

  it('não entrega a resposta de um pedido cancelado', async () => {
    const abort = new AbortController()
    const replies = [favouring('a2a3'), favouring('d2d4')]
    const { worker } = fakeWorker((reply) => {
      abort.abort()
      reply(replies.shift()!)
    })
    const client = new MaiaClient(() => worker)
    const cancelled = client.policy(request, abort.signal)
    const next = client.policy(request, never)
    await expect(cancelled).rejects.toThrow()
    expect(await best(next)).toBe('d2d4')
  })

  it('recarrega uma vez quando trava e depois desiste', async () => {
    const stuck = fakeWorker(() => undefined)
    const healthy = fakeWorker((reply) => reply(favouring('e2e4')))
    const workers = [stuck.worker, healthy.worker]
    expect(await best(new MaiaClient(() => workers.shift()!, 20).policy(request, never))).toBe('e2e4')
    expect(stuck.worker.terminate).toHaveBeenCalledOnce()

    const createWorker = vi.fn(() => fakeWorker(() => undefined).worker)
    await expect(new MaiaClient(createWorker, 20).policy(request, never)).rejects.toThrow(EngineError)
    expect(createWorker).toHaveBeenCalledTimes(2)
  })
})
```

- [x] **Passo 3: ver o teste falhar**

Comando: `npm test`
Esperado: FALHA, porque `./client` não existe.

- [x] **Passo 4: implementar mensagens, worker e cliente**

`src/engines/maia/protocol.ts`:

```ts
/** Mensagens entre a página e o worker do Maia-3. */
export type MaiaCommand = { type: 'load' } | { type: 'predict'; tokens: Float32Array; rating: number }

export type MaiaEvent =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'prediction'; moveLogits: Float32Array; valueLogits: Float32Array }
  | { type: 'error'; message: string }
```

`src/engines/maia/maia.worker.ts`:

```ts
import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import type { MaiaCommand, MaiaEvent } from './protocol'
import { createPredict, type Predict } from './session'

const MODEL_URL = `${import.meta.env.BASE_URL}engines/maia3-5m.fp16.onnx`

/** Soma do modelo e do runtime. O servidor pode comprimir a resposta, então o cabeçalho não serve de total. */
const TOTAL_BYTES = 10_755_531 + 14_848_852

const send = (event: MaiaEvent) => postMessage(event)

let predict: Predict | null = null
let loadedBytes = 0

async function download(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Falha ao baixar ${url}: ${response.status}`)
  const chunks: Uint8Array<ArrayBuffer>[] = []
  const reader = response.body.getReader()
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    chunks.push(part.value)
    loadedBytes += part.value.length
    send({ type: 'progress', fraction: Math.min(1, loadedBytes / TOTAL_BYTES) })
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}

async function handle(command: MaiaCommand): Promise<MaiaEvent> {
  if (command.type === 'load') {
    const [runtime, model] = await Promise.all([download(runtimeUrl), download(MODEL_URL)])
    predict = await createPredict(runtime.buffer, model)
    return { type: 'ready' }
  }
  if (!predict) throw new Error('O modelo ainda não foi carregado.')
  return { type: 'prediction', ...(await predict(command.tokens, command.rating)) }
}

onmessage = ({ data }: MessageEvent<MaiaCommand>) => {
  handle(data).then(send, (error) => send({ type: 'error', message: String(error) }))
}
```

`src/engines/maia/client.ts`:

```ts
import { EngineError } from '../error'
import { decodePolicy, encodeBoard, type Policy } from './encoding'
import type { MaiaCommand, MaiaEvent } from './protocol'

export type MaiaWorker = {
  postMessage(command: MaiaCommand): void
  terminate(): void
  onmessage: ((event: { data: MaiaEvent }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export type PolicyRequest = { fen: string; rating: number }

type Pending = { settle: (event: MaiaEvent) => void; fail: (error: Error) => void; keepAlive: () => void }

const spawn = () => new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' }) as MaiaWorker

/** Conversa com o worker do Maia-3. Atende um pedido por vez, na ordem em que chegam. */
export class MaiaClient {
  /** Verdadeiro quando o modelo já está na memória. */
  ready = false

  private worker: MaiaWorker | null = null
  private loading: Promise<void> | null = null
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private readonly listeners = new Set<(fraction: number) => void>()

  constructor(
    private readonly createWorker: () => MaiaWorker = spawn,
    private readonly timeoutMs = 10_000,
    private readonly stallMs = 30_000,
  ) {}

  /** Baixa e prepara o modelo. Chamadas simultâneas dividem o mesmo download. */
  async load(onProgress?: (fraction: number) => void): Promise<void> {
    if (onProgress) this.listeners.add(onProgress)
    this.loading ??= this.start()
    try {
      await this.loading
    } finally {
      if (onProgress) this.listeners.delete(onProgress)
    }
  }

  policy(request: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    const answer = this.queue.then(() => this.predictWithRetry(request, signal))
    this.queue = answer.catch(() => undefined)
    return answer
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.loading = null
    this.ready = false
    this.pending?.fail(new EngineError('O Maia-3 foi encerrado.'))
  }

  private async start(): Promise<void> {
    try {
      const worker = this.createWorker()
      worker.onmessage = ({ data }) => {
        if (data.type !== 'progress') return this.pending?.settle(data)
        this.pending?.keepAlive()
        for (const listener of this.listeners) listener(data.fraction)
      }
      worker.onerror = () => this.pending?.fail(new EngineError('O worker do Maia-3 não carregou.'))
      this.worker = worker
      await this.ask({ type: 'load' }, this.stallMs)
      this.ready = true
    } catch (error) {
      this.dispose()
      throw error
    }
  }

  /** Se o modelo travar, recarrega e tenta só mais uma vez. */
  private async predictWithRetry(request: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    signal.throwIfAborted()
    try {
      return await this.predict(request, signal)
    } catch {
      signal.throwIfAborted()
      this.dispose()
      return await this.predict(request, signal)
    }
  }

  private async predict({ fen, rating }: PolicyRequest, signal: AbortSignal): Promise<Policy> {
    await this.load()
    signal.throwIfAborted()
    const event = await this.ask({ type: 'predict', tokens: encodeBoard(fen), rating }, this.timeoutMs)
    signal.throwIfAborted()
    if (event.type !== 'prediction') throw new EngineError(`Resposta inesperada do Maia-3: ${event.type}`)
    return decodePolicy(fen, event.moveLogits, event.valueLogits)
  }

  /** O limite de espera recomeça a cada avanço do download, para não punir conexões lentas. */
  private ask(command: MaiaCommand, timeoutMs: number): Promise<MaiaEvent> {
    return new Promise((resolve, reject) => {
      const expire = () => this.pending?.fail(new EngineError('O Maia-3 não respondeu.'))
      let timer = setTimeout(expire, timeoutMs)
      const finish = () => {
        clearTimeout(timer)
        this.pending = null
      }
      this.pending = {
        settle: (event) => {
          finish()
          if (event.type === 'error') reject(new EngineError(event.message))
          else resolve(event)
        },
        fail: (error) => {
          finish()
          reject(error)
        },
        keepAlive: () => {
          clearTimeout(timer)
          timer = setTimeout(expire, timeoutMs)
        },
      }
      this.worker!.postMessage(command)
    })
  }
}
```

`src/engines/index.ts`:

```ts
import { MaiaClient } from './maia/client'
import { StockfishClient } from './stockfish'

/** Um worker de cada motor para o site inteiro. Eles só são criados no primeiro uso. */
export const engines = { stockfish: new StockfishClient(), maia: new MaiaClient() }
```

- [x] **Passo 5: ver o teste passar**

Comando: `npm test && npx tsc --noEmit`
Esperado: 48 testes passam, sem erros de tipo.

- [x] **Passo 6: commit**

```bash
git add src
git commit -m "feat: worker e cliente do Maia-3"
```

---

### Tarefa 3: medir em celulares reais

**Arquivos:**
- Criar: `src/ui/Diagnostics.tsx`
- Modificar: `src/App.tsx`

**Interfaces:**
- Consome: `engines.maia` da tarefa 2.
- Produz: a página `#diagnostico`.

- [x] **Passo 1: criar a página de medição**

`src/ui/Diagnostics.tsx`:

```tsx
import { useState } from 'react'
import { engines } from '../engines'
import { currentFen, newGame, playMove } from '../game/game'

const MOVES = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 f1e1 a7a6 a2a4 c5a7 h2h3 h7h6 b1d2 f8e8'.split(' ')

type Report = { loadMs: number; medianMs: number; slowestMs: number }

async function measure(): Promise<Report> {
  engines.maia.dispose()
  const startedAt = performance.now()
  await engines.maia.load()
  const loadMs = performance.now() - startedAt

  let game = newGame({ botId: 'ana', playerColor: 'w', timeControl: 'none' })
  const times: number[] = []
  for (const uci of MOVES) {
    const askedAt = performance.now()
    await engines.maia.policy({ fen: currentFen(game), rating: 1500 }, new AbortController().signal)
    times.push(performance.now() - askedAt)
    game = playMove(game, uci, 0)
  }
  times.sort((a, b) => a - b)
  return { loadMs, medianMs: times[times.length / 2], slowestMs: times.at(-1)! }
}

/** Página de medição, aberta em #diagnostico. Serve para testar o Maia-3 em aparelhos reais. */
export function Diagnostics() {
  const [status, setStatus] = useState<'idle' | 'running' | 'failed' | Report>('idle')

  const run = () => {
    setStatus('running')
    measure().then(setStatus, (error) => {
      console.error(error)
      setStatus('failed')
    })
  }

  return (
    <main className="notice">
      <h1>Diagnóstico do Maia-3</h1>
      <button className="primary" onClick={run} disabled={status === 'running'}>
        Medir
      </button>
      <div role="status">
        {status === 'running' && <p>Medindo…</p>}
        {status === 'failed' && <p>O Maia-3 não carregou neste aparelho.</p>}
        {typeof status === 'object' && (
          <ul>
            <li>Carregar: {(status.loadMs / 1000).toFixed(1)} s</li>
            <li>Lance mediano: {Math.round(status.medianMs)} ms</li>
            <li>Lance mais lento: {Math.round(status.slowestMs)} ms</li>
          </ul>
        )}
      </div>
    </main>
  )
}
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,5 +1,6 @@
 import { useState } from 'react'
 import type { GameSetup } from './game/game'
+import { Diagnostics } from './ui/Diagnostics'
 import { GameScreen } from './ui/GameScreen'
 import { SetupScreen } from './ui/SetupScreen'
 
@@ -16,6 +17,8 @@ export function App() {
     )
   }
 
+  if (location.hash === '#diagnostico') return <Diagnostics />
+
   if (!setup) return <SetupScreen onStart={setSetup} />
 
   return (
```

- [x] **Passo 2: conferir no computador**

Comando: `npm run phone`
Abra o endereço "Local", aceite o aviso de certificado, com `#diagnostico` no fim e toque em "Medir".
Esperado: três números, com o lance mediano bem abaixo de 1000 ms.

**Ajuste feito na execução:** pela rede local, o plano usava `http://`. O WebKit roda JavaScript e WebAssembly cerca de 50 vezes mais devagar em páginas sem HTTPS: 1,6 s por lance, contra 33 ms com HTTPS no mesmo endereço. `tools/phone.mjs` serve o site com HTTPS, e a página de diagnóstico avisa quando ele falta.

- [x] **Passo 3: medir no celular**

Com o mesmo comando rodando, abra no celular o endereço "Network" com `#diagnostico` no fim, na mesma rede Wi-Fi. Meça duas vezes e anote modelo do aparelho, navegador e os três números na tabela abaixo.

| Aparelho | Navegador | Carregar | Lance mediano | Lance mais lento |
|---|---|---|---|---|
| Não informado | Não informado | 2,3 s | 40 ms | 100 ms |

**Ponto de decisão:** siga se o lance mais lento ficar em até 1 s e o navegador não fechar a página. Se não, pare e reveja a abordagem com a pessoa responsável. As opções são o modelo menor, de 3M, ou Stockfish nos aparelhos que não aguentarem.

- [x] **Passo 4: commit**

```bash
git add src docs
git commit -m "feat: página de diagnóstico do Maia-3"
```

---

### Tarefa 4: 20 bots e escolha do lance

**Arquivos:**
- Criar: `src/bots/openings.ts`
- Modificar: `src/bots/catalog.ts`, `src/bots/chooseMove.ts`, `src/game/game.ts`, `src/ui/useGame.ts`, `src/engines/maia/model.check.ts`, `e2e/game.spec.ts`
- Testar: `src/bots/openings.test.ts`, `src/bots/chooseMove.test.ts`, `src/game/game.test.ts`

**Interfaces:**
- Consome: `engines`, `Policy` e `PolicyRequest` das tarefas anteriores.
- Produz:
  - `bookMove(openings, moves, random?): string | null` e `lineMoves(id)`
  - `Bot` com `engine: StockfishEngine | MaiaEngine`, `openings` e `look`
  - `stockfishFor(bot): StockfishEngine` e `STOCKFISH_MIN_ELO`
  - `repeatsPosition(moves, uci): boolean`
  - `GameSetup.stockfishFallback?: boolean` e o mesmo campo em `BotRequest`
  - `chooseMove(request, engines, random?)`

O modelo recebe só a posição atual e não enxerga repetições. Sem o tratamento em `maiaMove`, um bot ganhando poderia repetir lances até o empate.

- [x] **Passo 1: escrever os testes**

`src/bots/openings.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { BOTS } from './catalog'
import { bookMove, lineMoves } from './openings'

describe('repertório', () => {
  it('segue a linha e sai dela quando o adversário desvia', () => {
    const openings = ['italiana', 'siciliana'] as const
    expect(bookMove([...openings], [])).toBe('e2e4')
    expect(bookMove([...openings], ['e2e4', 'e7e5'])).toBe('g1f3')
    expect(bookMove([...openings], ['e2e4', 'a7a6'])).toBeNull()
    expect(bookMove([...openings], ['e2e4'])).toBe('c7c5')
    expect(bookMove([...openings], ['d2d4'])).toBeNull()
  })

  it('sorteia entre linhas possíveis', () => {
    expect(bookMove(['italiana', 'londres'], [], () => 0)).toBe('e2e4')
    expect(bookMove(['italiana', 'londres'], [], () => 0.99)).toBe('d2d4')
  })

  it('cada bot tem de 2 a 4 linhas válidas, com até 4 lances seus', () => {
    for (const { openings } of BOTS) {
      expect(openings.length).toBeGreaterThanOrEqual(2)
      expect(openings.length).toBeLessThanOrEqual(4)
      for (const id of openings) expect(lineMoves(id).length).toBeLessThanOrEqual(8)
    }
  })
})
```

Substitua `src/bots/chooseMove.test.ts`:

`src/bots/chooseMove.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Policy } from '../engines/maia/encoding'
import { currentFen, newGame, playMove } from '../game/game'
import { BOTS, botById, STOCKFISH_MIN_ELO, stockfishFor, TIERS } from './catalog'
import { chooseMove, replyDelayMs, sample, type BotRequest } from './chooseMove'

/** 1.a3 não está em nenhum repertório, então a resposta vem sempre do motor. */
const request = (botId: string, overrides: Partial<BotRequest> = {}): BotRequest => {
  const moves = overrides.moves ?? ['a2a3']
  const game = moves.reduce(
    (state, uci) => playMove(state, uci, 0),
    newGame({ botId, playerColor: 'w', timeControl: 'none' }),
  )
  return { botId, fen: currentFen(game), moves, remainingMs: null, signal: new AbortController().signal, ...overrides }
}

const policyOf = (moves: Record<string, number>, win = 0.5): Policy => ({
  moves: Object.entries(moves).map(([uci, probability]) => ({ uci, probability })),
  win,
})

const engines = (replies: { stockfish?: string[]; maia?: Policy }) => ({
  stockfish: { bestMove: vi.fn(async () => replies.stockfish!.shift()!) },
  maia: { policy: vi.fn(async () => replies.maia!) },
})

afterEach(() => vi.restoreAllMocks())

describe('chooseMove', () => {
  it('joga o repertório sem chamar o motor', async () => {
    const fake = engines({})
    await expect(chooseMove(request('nina', { moves: [] }), fake)).resolves.toEqual({ move: 'e2e4', source: 'book' })
  })

  it('bots de Stockfish usam os próprios parâmetros', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await expect(chooseMove(request('nilo'), fake)).resolves.toEqual({ move: 'e7e5', source: 'stockfish' })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(
      { moves: ['a2a3'], movetimeMs: 600, elo: 2245 },
      expect.anything(),
    )
  })

  it('pensa menos quando resta pouco tempo', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await chooseMove(request('nilo', { remainingMs: 19_999 }), fake)
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(expect.objectContaining({ movetimeMs: 300 }), expect.anything())
  })

  it('pede outro lance uma vez quando o primeiro é ilegal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const recovered = engines({ stockfish: ['e7e4', 'd7d5'] })
    await expect(chooseMove(request('nilo'), recovered)).resolves.toMatchObject({ move: 'd7d5' })
    const broken = engines({ stockfish: ['e7e4', 'e7e4'] })
    await expect(chooseMove(request('nilo'), broken)).rejects.toThrow('dois lances ilegais')
  })

  it('bots de Maia-3 sorteiam conforme as probabilidades', async () => {
    const fake = engines({ maia: policyOf({ e7e5: 0.7, d7d5: 0.3 }) })
    // Bruno usa temperatura 1, que mantém as probabilidades do modelo.
    await expect(chooseMove(request('bruno'), fake, () => 0.69)).resolves.toEqual({ move: 'e7e5', source: 'maia' })
    await expect(chooseMove(request('bruno'), fake, () => 0.71)).resolves.toEqual({ move: 'd7d5', source: 'maia' })
    expect(fake.maia.policy).toHaveBeenCalledWith({ fen: request('bruno').fen, rating: 1555 }, expect.anything())
  })

  it('troca o Maia-3 pelo Stockfish quando pedido', async () => {
    const fake = engines({ stockfish: ['e7e5'] })
    await expect(chooseMove(request('nina', { stockfishFallback: true }), fake)).resolves.toMatchObject({
      source: 'stockfish',
    })
    expect(fake.stockfish.bestMove).toHaveBeenCalledWith(
      expect.objectContaining({ elo: STOCKFISH_MIN_ELO }),
      expect.anything(),
    )
  })

  it('evita a repetição tripla só quando está ganhando', async () => {
    const moves = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'.split(' ')
    const options = { f6g8: 0.9, e7e5: 0.1 }
    const winning = engines({ maia: policyOf(options, 0.61) })
    await expect(chooseMove(request('nina', { moves }), winning, () => 0)).resolves.toMatchObject({ move: 'e7e5' })
    const level = engines({ maia: policyOf(options, 0.6) })
    await expect(chooseMove(request('nina', { moves }), level, () => 0)).resolves.toMatchObject({ move: 'f6g8' })
  })
})

describe('sample', () => {
  const options = policyOf({ a: 0.6, b: 0.4 }).moves

  it('temperatura baixa favorece o lance mais provável', () => {
    expect(sample(options, 1, () => 0.65)).toBe('b')
    expect(sample(options, 0.5, () => 0.65)).toBe('a')
  })

  it('devolve o último lance quando o arredondamento passa do total', () => {
    expect(sample(options, 1, () => 1)).toBe('b')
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
  it('tem 20 bots, com 3 ou 4 por faixa', () => {
    expect(BOTS).toHaveLength(20)
    for (const tier of Object.keys(TIERS)) {
      expect([3, 4]).toContain(BOTS.filter((bot) => bot.tier === tier).length)
    }
  })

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

  it('quanto mais forte o bot de Maia-3, menor a temperatura', () => {
    const temperatures = BOTS.flatMap(({ engine }) => (engine.kind === 'maia' ? engine.temperature : []))
    expect(temperatures).toEqual([...temperatures].sort((a, b) => b - a))
  })

  it('pede a cada motor só forças que ele aceita', () => {
    for (const { engine } of BOTS) {
      if (engine.kind === 'maia') {
        expect(engine.rating).toBeGreaterThanOrEqual(600)
        expect(engine.rating).toBeLessThanOrEqual(2600)
      } else {
        expect(engine.elo ?? 3190).toBeGreaterThanOrEqual(STOCKFISH_MIN_ELO)
        expect(engine.elo ?? 3190).toBeLessThanOrEqual(3190)
      }
    }
  })

  it('o substituto do Maia-3 fica abaixo dos bots de Master', () => {
    expect(stockfishFor(botById('nina')).elo).toBe(STOCKFISH_MIN_ELO)
    expect(stockfishFor(botById('joao')).elo).toBe(2050)
    expect(stockfishFor(botById('karina')).elo).toBe(2075)
  })
})
```

`src/game/game.test.ts`:

```diff
--- a/src/game/game.test.ts
+++ b/src/game/game.test.ts
@@ -8,6 +8,7 @@ import {
   newGame,
   pauseGame,
   playMove,
+  repeatsPosition,
   resign,
   resultOf,
   resumeGame,
@@ -69,6 +70,12 @@ describe('fim de jogo', () => {
     expect(game.result).toEqual({ winner: null, reason: 'repetition' })
   })
 
+  it('prevê a repetição antes do lance', () => {
+    const moves = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'.split(' ')
+    expect(repeatsPosition(moves, 'f6g8')).toBe(true)
+    expect(repeatsPosition(moves, 'e7e5')).toBe(false)
+  })
+
   it('material insuficiente e 50 lances', () => {
     expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KB2 w - - 0 1'))).toEqual({ winner: null, reason: 'insufficient' })
     expect(resultOf(new Chess('4k3/8/8/8/8/8/8/4KR2 w - - 100 80'))).toEqual({ winner: null, reason: 'fifty-move' })
```

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -94,7 +94,7 @@ test('desiste e pede revanche', async ({ page }) => {
 test('pausa quando o motor falha e continua ao tentar de novo', async ({ page }) => {
   await page.route(ENGINE, (route) => route.abort())
   await start(page, { time: '5 min' })
-  await tapMove(page, 'e2', 'e4')
+  await tapMove(page, 'a2', 'a3') // fora do repertório, para exigir o motor
   await expect(page.getByRole('alert')).toContainText('O relógio está pausado')
   await page.unroute(ENGINE)
   await page.getByRole('button', { name: 'Tentar de novo' }).click()
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm test`
Esperado: FALHA, porque `./openings` e `repeatsPosition` não existem.

- [x] **Passo 3: implementar repertórios e catálogo**

`src/bots/openings.ts`:

```ts
import { Chess } from 'chess.js'

/** Linhas de abertura. "side" é a cor do bot que segue a linha. */
const LINES = {
  pastor: { side: 'w', san: 'e4 e5 Qh5 Nc6 Bc4' },
  italiana: { side: 'w', san: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  espanhola: { side: 'w', san: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  escocesa: { side: 'w', san: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  gambitoDoRei: { side: 'w', san: 'e4 e5 f4 exf4 Nf3' },
  sicilianaAberta: { side: 'w', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4' },
  londres: { side: 'w', san: 'd4 d5 Bf4 Nf6 e3 e6 Nf3' },
  gambitoDaDama: { side: 'w', san: 'd4 d5 c4 e6 Nc3 Nf6 Bg5' },
  catala: { side: 'w', san: 'd4 Nf6 c4 e6 g3 d5 Bg2' },
  inglesa: { side: 'w', san: 'c4 e5 Nc3 Nf6 g3 d5 cxd5' },
  reti: { side: 'w', san: 'Nf3 d5 g3 Nf6 Bg2 e6 O-O' },

  doisCavalos: { side: 'b', san: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  berlinesa: { side: 'b', san: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  petrov: { side: 'b', san: 'e4 e5 Nf3 Nf6 Nxe5 d6' },
  siciliana: { side: 'b', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6' },
  francesa: { side: 'b', san: 'e4 e6 d4 d5 Nc3 Nf6' },
  caroKann: { side: 'b', san: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  escandinava: { side: 'b', san: 'e4 d5 exd5 Qxd5 Nc3 Qa5' },
  damaRecusada: { side: 'b', san: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7' },
  eslava: { side: 'b', san: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4' },
  indiaDoRei: { side: 'b', san: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6' },
  nimzoIndia: { side: 'b', san: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  grunfeld: { side: 'b', san: 'd4 Nf6 c4 g6 Nc3 d5' },
} as const satisfies Record<string, { side: 'w' | 'b'; san: string }>

export type OpeningId = keyof typeof LINES

/** Lances da linha em UCI. */
export function lineMoves(id: OpeningId): string[] {
  const chess = new Chess()
  return LINES[id].san.split(' ').map((san) => chess.move(san).lan)
}

/** Próximo lance do repertório, ou null quando a partida já saiu dele. */
export function bookMove(openings: OpeningId[], moves: string[], random = Math.random): string | null {
  const turn = moves.length % 2 === 0 ? 'w' : 'b'
  const replies = openings
    .filter((id) => LINES[id].side === turn)
    .map(lineMoves)
    .filter((line) => line.length > moves.length && moves.every((move, ply) => line[ply] === move))
    .map((line) => line[moves.length])
  return replies[Math.floor(random() * replies.length)] ?? null
}
```

Substitua `src/bots/catalog.ts`:

`src/bots/catalog.ts`:

```ts
import type { OpeningId } from './openings'

export type BotTier = 'beginner' | 'intermediate' | 'average' | 'expert' | 'master' | 'grandmaster'

export const TIERS: Record<BotTier, { label: string; range: string; color: string }> = {
  beginner: { label: 'Beginner', range: '0–999', color: '#5DB33D' },
  intermediate: { label: 'Intermediate', range: '1000–1599', color: '#3B8BD9' },
  average: { label: 'Average Player', range: '1600–1999', color: '#E3B130' },
  expert: { label: 'Expert', range: '2000–2199', color: '#E8802B' },
  master: { label: 'Master', range: '2200–2499', color: '#DB3A34' },
  grandmaster: { label: 'Grandmaster', range: '2500+', color: '#9A52C7' },
}

export type StockfishEngine = { kind: 'stockfish'; elo: number | null; movetimeMs: number }

/**
 * O rating interno do Maia-3 usa a escala de blitz do Lichess, e não a do chess.com.
 * A temperatura afasta as forças: com 1 em todos, a diferença medida entre os bots fica bem menor que a indicada.
 */
export type MaiaEngine = { kind: 'maia'; rating: number; temperature: number }

export type BotEngine = StockfishEngine | MaiaEngine

export type BotLook = {
  skin: string
  hair: string
  style: 'short' | 'long' | 'bun' | 'curly' | 'bob' | 'bald' | 'robot'
  extra?: 'glasses' | 'beard' | 'cap' | 'earrings'
}

export type Bot = {
  id: string
  name: string
  tier: BotTier
  /** Rating aproximado de blitz do chess.com. Null aparece como "Força máxima". */
  rating: number | null
  tagline: string
  engine: BotEngine
  openings: OpeningId[]
  look: BotLook
}

const maia = (rating: number, temperature: number): MaiaEngine => ({ kind: 'maia', rating, temperature })
const stockfish = (elo: number): StockfishEngine => ({ kind: 'stockfish', elo, movetimeMs: 600 })

const look = (skin: string, hair: string, style: BotLook['style'], extra?: BotLook['extra']): BotLook => ({
  skin,
  hair,
  style,
  extra,
})

const LIGHT = '#F6D3B8'
const TAN = '#E0AC84'
const BROWN = '#B07A50'
const DARK = '#7A4E32'

export const BOTS: Bot[] = [
  {
    id: 'nina', name: 'Nina', tier: 'beginner', rating: 250,
    tagline: 'Aprendeu as regras ontem e já quer dar mate.',
    engine: maia(915, 1.6), openings: ['pastor', 'doisCavalos'], look: look(TAN, '#5B3A21', 'bun'),
  },
  {
    id: 'beto', name: 'Beto', tier: 'beginner', rating: 500,
    tagline: 'Sai capturando tudo o que vê pela frente.',
    engine: maia(1090, 1.45), openings: ['pastor', 'italiana', 'doisCavalos'], look: look(BROWN, '#20160F', 'short', 'cap'),
  },
  {
    id: 'lia', name: 'Lia', tier: 'beginner', rating: 750,
    tagline: 'Protege o rei, mas esquece a dama.',
    engine: maia(1258, 1.3), openings: ['italiana', 'doisCavalos', 'damaRecusada'], look: look(LIGHT, '#C65B2B', 'bob'),
  },
  {
    id: 'tomas', name: 'Tomás', tier: 'beginner', rating: 950,
    tagline: 'Joga rápido e pensa depois.',
    engine: maia(1393, 1.2), openings: ['italiana', 'londres', 'escandinava', 'damaRecusada'], look: look(DARK, '#17110D', 'curly'),
  },
  {
    id: 'ana', name: 'Ana', tier: 'intermediate', rating: 1000,
    tagline: 'Já não entrega peças de graça.',
    engine: maia(1425, 1.15), openings: ['italiana', 'escocesa', 'doisCavalos', 'damaRecusada'], look: look(BROWN, '#2A1B12', 'long'),
  },
  {
    id: 'bruno', name: 'Bruno', tier: 'intermediate', rating: 1200,
    tagline: 'Monta o mesmo esquema em toda partida.',
    engine: maia(1555, 1.0), openings: ['londres', 'caroKann', 'eslava'], look: look(LIGHT, '#3B2A1E', 'short', 'beard'),
  },
  {
    id: 'clara', name: 'Clara', tier: 'intermediate', rating: 1400,
    tagline: 'Procura garfos em cada lance.',
    engine: maia(1685, 0.85), openings: ['escocesa', 'sicilianaAberta', 'siciliana', 'indiaDoRei'], look: look(LIGHT, '#E2B44C', 'long', 'glasses'),
  },
  {
    id: 'davi', name: 'Davi', tier: 'intermediate', rating: 1550,
    tagline: 'Sacrifica um peão e vai para cima.',
    engine: maia(1785, 0.7), openings: ['gambitoDoRei', 'sicilianaAberta', 'escandinava', 'indiaDoRei'], look: look(DARK, '#17110D', 'short'),
  },
  {
    id: 'elisa', name: 'Elisa', tier: 'average', rating: 1600,
    tagline: 'Troca as damas e aposta no final.',
    engine: maia(1820, 0.65), openings: ['gambitoDaDama', 'francesa', 'damaRecusada'], look: look(TAN, '#8A8A8A', 'bun', 'glasses'),
  },
  {
    id: 'fabio', name: 'Fábio', tier: 'average', rating: 1750,
    tagline: 'Conhece bem as aberturas que joga.',
    engine: maia(1915, 0.55), openings: ['espanhola', 'sicilianaAberta', 'caroKann', 'eslava'], look: look(TAN, '#2A1B12', 'bald', 'beard'),
  },
  {
    id: 'gabi', name: 'Gabi', tier: 'average', rating: 1900,
    tagline: 'Aperta a posição até você errar.',
    engine: maia(2015, 0.45), openings: ['inglesa', 'reti', 'siciliana', 'nimzoIndia'], look: look(DARK, '#2B1A3D', 'curly', 'earrings'),
  },
  {
    id: 'hugo', name: 'Hugo', tier: 'expert', rating: 2000,
    tagline: 'Pune qualquer lance distraído.',
    engine: maia(2080, 0.4), openings: ['espanhola', 'sicilianaAberta', 'siciliana', 'nimzoIndia'], look: look(LIGHT, '#B5532A', 'short', 'glasses'),
  },
  {
    id: 'iara', name: 'Iara', tier: 'expert', rating: 2080,
    tagline: 'Prefere posições complicadas.',
    engine: maia(2132, 0.35), openings: ['gambitoDaDama', 'catala', 'siciliana', 'grunfeld'], look: look(BROWN, '#120D0A', 'long', 'earrings'),
  },
  {
    id: 'joao', name: 'João', tier: 'expert', rating: 2150,
    tagline: 'Aproveita cada casa fraca.',
    engine: maia(2178, 0.3), openings: ['catala', 'reti', 'berlinesa', 'nimzoIndia'], look: look(TAN, '#4A4A4A', 'curly', 'beard'),
  },
  {
    id: 'karina', name: 'Karina', tier: 'master', rating: 2200,
    tagline: 'Espera o seu erro sem pressa.',
    engine: stockfish(2075), openings: ['inglesa', 'gambitoDaDama', 'caroKann', 'damaRecusada'], look: look(LIGHT, '#17110D', 'bob', 'glasses'),
  },
  {
    id: 'leo', name: 'Léo', tier: 'master', rating: 2300,
    tagline: 'Gosta de posições abertas.',
    engine: stockfish(2135), openings: ['escocesa', 'sicilianaAberta', 'petrov', 'grunfeld'], look: look(BROWN, '#E0E0E0', 'short'),
  },
  {
    id: 'marta', name: 'Marta', tier: 'master', rating: 2400,
    tagline: 'Transforma um peão a mais em vitória.',
    engine: stockfish(2190), openings: ['catala', 'londres', 'berlinesa', 'eslava'], look: look(DARK, '#D9D9D9', 'bun'),
  },
  {
    id: 'nilo', name: 'Nilo', tier: 'grandmaster', rating: 2500,
    tagline: 'Conhece todos os finais.',
    engine: stockfish(2245), openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look(LIGHT, '#CFCFCF', 'bald', 'glasses'),
  },
  {
    id: 'olga', name: 'Olga', tier: 'grandmaster', rating: 2700,
    tagline: 'Calcula longe e joga simples.',
    engine: stockfish(2350), openings: ['gambitoDaDama', 'reti', 'petrov', 'grunfeld'], look: look(LIGHT, '#A33B2E', 'long'),
  },
  {
    id: 'tita', name: 'Titã', tier: 'grandmaster', rating: null,
    tagline: 'O motor sem nenhum limite.',
    engine: { kind: 'stockfish', elo: null, movetimeMs: 1000 },
    openings: ['espanhola', 'catala', 'berlinesa', 'nimzoIndia'], look: look('#B9C4CE', '#5F6B76', 'robot'),
  },
]

export function botById(id: string): Bot {
  const bot = BOTS.find((candidate) => candidate.id === id)
  if (!bot) throw new Error(`Bot desconhecido: ${id}`)
  return bot
}

export const ratingLabel = (bot: Bot): string => (bot.rating === null ? 'Força máxima' : String(bot.rating))

/** Menor força que o Stockfish aceita em UCI_Elo. */
export const STOCKFISH_MIN_ELO = 1320

/** Substituto aproximado para quando o Maia-3 não carrega. Fica sempre abaixo dos bots de Master. */
export function stockfishFor(bot: Bot): StockfishEngine {
  if (bot.engine.kind === 'stockfish') return bot.engine
  return stockfish(Math.max(STOCKFISH_MIN_ELO, (bot.rating ?? 0) - 100))
}
```

- [x] **Passo 4: implementar a escolha do lance**

Substitua `src/bots/chooseMove.ts`:

`src/bots/chooseMove.ts`:

```ts
import { EngineError } from '../engines/error'
import type { Policy } from '../engines/maia/encoding'
import type { PolicyRequest } from '../engines/maia/client'
import type { Search } from '../engines/stockfish'
import { isLegal, repeatsPosition } from '../game/game'
import { botById, stockfishFor, type MaiaEngine, type StockfishEngine } from './catalog'
import { bookMove } from './openings'

export type BotRequest = {
  botId: string
  fen: string
  /** Lances em UCI desde o início. */
  moves: string[]
  /** Tempo no relógio do bot, ou null sem relógio. */
  remainingMs: number | null
  /** Usa o Stockfish mesmo que o bot seja do Maia-3. */
  stockfishFallback?: boolean
  signal: AbortSignal
}

export type BotReply = { move: string; source: 'book' | 'maia' | 'stockfish' }

export type Engines = {
  stockfish: { bestMove(search: Search, signal: AbortSignal): Promise<string> }
  maia: { policy(request: PolicyRequest, signal: AbortSignal): Promise<Policy> }
}

const LOW_TIME_MS = 20_000
const HURRY_MS = 300

/** Acima desta chance de vitória, o bot evita o empate por repetição. */
const WINNING = 0.6

const inHurry = (remainingMs: number | null) => remainingMs !== null && remainingMs < LOW_TIME_MS

export async function chooseMove(request: BotRequest, engines: Engines, random = Math.random): Promise<BotReply> {
  const bot = botById(request.botId)
  const engine = request.stockfishFallback ? stockfishFor(bot) : bot.engine

  const book = bookMove(bot.openings, request.moves, random)
  if (book) return { move: book, source: 'book' }
  if (engine.kind === 'maia') return { move: await maiaMove(request, engine, engines, random), source: 'maia' }
  return { move: await stockfishMove(request, engine, engines), source: 'stockfish' }
}

/** O Maia-3 recebe só a posição atual e não enxerga repetições. Por isso, elas são tratadas aqui. */
async function maiaMove(
  { fen, moves, signal }: BotRequest,
  { rating, temperature }: MaiaEngine,
  engines: Engines,
  random: () => number,
): Promise<string> {
  const policy = await engines.maia.policy({ fen, rating }, signal)
  const move = sample(policy.moves, temperature, random)
  if (policy.win <= WINNING || !repeatsPosition(moves, move)) return move
  const others = policy.moves.filter((option) => !repeatsPosition(moves, option.uci))
  return others.length > 0 ? sample(others, temperature, random) : move
}

async function stockfishMove(
  { fen, moves, remainingMs, signal }: BotRequest,
  engine: StockfishEngine,
  engines: Engines,
): Promise<string> {
  const movetimeMs = inHurry(remainingMs) ? Math.min(HURRY_MS, engine.movetimeMs) : engine.movetimeMs
  for (let attempt = 1; attempt <= 2; attempt++) {
    const move = await engines.stockfish.bestMove({ moves, movetimeMs, elo: engine.elo }, signal)
    if (isLegal(fen, move)) return move
    console.error('Lance ilegal do motor', { move, fen })
  }
  throw new EngineError('O motor devolveu dois lances ilegais.')
}

/** Temperatura 1 segue as probabilidades do modelo. Valores menores favorecem os lances mais prováveis. */
export function sample(options: Policy['moves'], temperature: number, random: () => number): string {
  const weights = options.map(({ probability }) => probability ** (1 / temperature))
  let target = random() * weights.reduce((sum, weight) => sum + weight, 0)
  const index = weights.findIndex((weight) => (target -= weight) < 0)
  return options.at(index)!.uci
}

/** Tempo mínimo entre o seu lance e a resposta, para o bot não responder instantaneamente. */
export function replyDelayMs(remainingMs: number | null, random = Math.random()): number {
  return inHurry(remainingMs) ? HURRY_MS : 600 + random * 1_900
}
```

`src/game/game.ts`:

```diff
--- a/src/game/game.ts
+++ b/src/game/game.ts
@@ -23,7 +23,13 @@ export type GameResult = { winner: Color | null; reason: ResultReason }
 
 export type MoveRecord = { uci: string; san: string; fen: string; clock: Clock | null }
 
-export type GameSetup = { botId: string; playerColor: Color; timeControl: TimeControlId }
+export type GameSetup = {
+  botId: string
+  playerColor: Color
+  timeControl: TimeControlId
+  /** Joga com o Stockfish no lugar do Maia-3, quando ele não carrega. */
+  stockfishFallback?: boolean
+}
 
 export type GameState = GameSetup & { moves: MoveRecord[]; clock: Clock | null; result: GameResult | null }
 
@@ -61,9 +67,9 @@ export function checkedKing(fen: string): Square | null {
 }
 
 /** Refaz a partida desde o início, porque a repetição tripla depende do histórico. */
-function replay(moves: MoveRecord[]): Chess {
+function replay(moves: string[]): Chess {
   const chess = new Chess()
-  for (const { uci } of moves) chess.move(uci)
+  for (const uci of moves) chess.move(uci)
   return chess
 }
 
@@ -82,7 +88,7 @@ export function playMove(game: GameState, uci: string, now: number): GameState {
   if (timed.result || !isLegal(currentFen(game), uci)) return timed
 
   const mover = turn(game)
-  const chess = replay(game.moves)
+  const chess = replay(game.moves.map((move) => move.uci))
   const { san } = chess.move(uci)
   const increment = TIME_CONTROLS[game.timeControl]?.incrementMs ?? 0
   const moved = game.clock && afterMove(game.clock, mover, increment, now)
@@ -91,6 +97,9 @@ export function playMove(game: GameState, uci: string, now: number): GameState {
   return { ...game, moves: [...game.moves, { uci, san, fen: chess.fen(), clock }], clock, result }
 }
 
+/** Diz se o lance levaria a partida ao empate por repetição tripla. */
+export const repeatsPosition = (moves: string[], uci: string): boolean => replay([...moves, uci]).isThreefoldRepetition()
+
 export function resign(game: GameState, now: number): GameState {
   if (game.result) return game
   return finish(game, { winner: opposite(game.playerColor), reason: 'resignation' }, now)
```

`src/ui/useGame.ts`:

```diff
--- a/src/ui/useGame.ts
+++ b/src/ui/useGame.ts
@@ -1,6 +1,6 @@
 import { useEffect, useState } from 'react'
-import { chooseMove, replyDelayMs, type Engines } from '../bots/chooseMove'
-import { StockfishClient } from '../engines/stockfish'
+import { chooseMove, replyDelayMs } from '../bots/chooseMove'
+import { engines } from '../engines'
 import { opposite, remaining, type Color } from '../game/clock'
 import {
   checkFlag,
@@ -15,8 +15,6 @@ import {
   type GameState,
 } from '../game/game'
 
-const engines: Engines = { stockfish: new StockfishClient() }
-
 const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
 
 async function botMove(game: GameState, signal: AbortSignal): Promise<string> {
@@ -27,6 +25,7 @@ async function botMove(game: GameState, signal: AbortSignal): Promise<string> {
     fen: currentFen(game),
     moves: game.moves.map((move) => move.uci),
     remainingMs,
+    stockfishFallback: game.stockfishFallback,
     signal,
   }
   const [reply] = await Promise.all([chooseMove(request, engines), wait(replyDelayMs(remainingMs))])
```

- [x] **Passo 5: ver os testes passarem**

Comando: `npm test && npx tsc --noEmit`
Esperado: 61 testes passam, sem erros de tipo.

- [x] **Passo 6: jogar partidas completas com o modelo real**

`src/engines/maia/model.check.ts`:

```diff
--- a/src/engines/maia/model.check.ts
+++ b/src/engines/maia/model.check.ts
@@ -1,6 +1,10 @@
 import { readFile } from 'node:fs/promises'
 import { beforeAll, describe, expect, it } from 'vitest'
+import { BOTS } from '../../bots/catalog'
+import { chooseMove } from '../../bots/chooseMove'
+import { currentFen, newGame, playMove, turn } from '../../game/game'
 import { decodePolicy, encodeBoard } from './encoding'
+import type { PolicyRequest } from './client'
 import { createPredict, type Predict } from './session'
 
 type ReferenceCase = { fen: string; rating: number; win: number; moves: Record<string, number> }
@@ -15,7 +19,7 @@ beforeAll(async () => {
   predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
 }, 30_000)
 
-const policy = async ({ fen, rating }: { fen: string; rating: number }) => {
+const policy = async ({ fen, rating }: PolicyRequest) => {
   const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
   return decodePolicy(fen, moveLogits, valueLogits)
 }
@@ -32,4 +36,28 @@ describe('Maia-3 no navegador', () => {
       }
     }
   }, 30_000)
+
+  it('todos os bots de Maia-3 terminam partidas sem lance ilegal', async () => {
+    const engines = { maia: { policy }, stockfish: { bestMove: () => Promise.reject(new Error('não deveria ser usado')) } }
+    const bots = BOTS.filter((bot) => bot.engine.kind === 'maia')
+    for (let index = 0; index < bots.length; index += 2) {
+      const [white, black] = [bots[index].id, bots[index + 1].id]
+      let game = newGame({ botId: white, playerColor: 'b', timeControl: 'none' })
+      while (!game.result) {
+        const plies = game.moves.length
+        const { move } = await chooseMove(
+          {
+            botId: turn(game) === 'w' ? white : black,
+            fen: currentFen(game),
+            moves: game.moves.map((played) => played.uci),
+            remainingMs: null,
+            signal: new AbortController().signal,
+          },
+          engines,
+        )
+        game = playMove(game, move, 0)
+        expect(game.moves, `${move} em ${currentFen(game)}`).toHaveLength(plies + 1)
+      }
+    }
+  }, 300_000)
 })
```

Comando: `npm run test:model`
Esperado: 2 testes passam em cerca de um minuto. Os 14 bots de Maia-3 terminam suas partidas sem lance ilegal.

- [x] **Passo 7: commit**

```bash
git add src e2e
git commit -m "feat: 20 bots, repertórios e lances do Maia-3"
```

---

### Tarefa 5: escolha do bot, avatares e download

**Arquivos:**
- Criar: `src/ui/LoadingScreen.tsx`
- Modificar: `src/ui/Avatar.tsx`, `src/ui/SetupScreen.tsx`, `src/ui/GameScreen.tsx`, `src/App.tsx`, `src/styles.css`
- Testar: `e2e/game.spec.ts`

**Interfaces:**
- Consome: `Bot.look`, `stockfishFor`, `STOCKFISH_MIN_ELO`, `engines.maia.load` e `engines.maia.ready`.
- Produz: `<LoadingScreen bot onReady onUseStockfish onExit />` e `<Avatar bot />` em SVG.

- [x] **Passo 1: escrever os testes de navegador**

`e2e/game.spec.ts`:

```diff
--- a/e2e/game.spec.ts
+++ b/e2e/game.spec.ts
@@ -1,6 +1,7 @@
 import { expect, test, type Page } from '@playwright/test'
 
 const ENGINE = '**/engines/stockfish-19-lite-single.js'
+const MODEL = '**/engines/maia3-5m.fp16.onnx'
 
 const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
 const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
@@ -8,9 +9,9 @@ const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRo
 // A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
 const result = (page: Page) => page.getByRole('complementary').getByRole('status')
 
-async function start(page: Page, options: { color?: string; time?: string } = {}) {
+async function start(page: Page, options: { bot?: string; color?: string; time?: string } = {}) {
   await page.goto('/')
-  await page.getByText('Karina').click()
+  await page.getByText(options.bot ?? 'Karina', { exact: true }).click()
   await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
   await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
   await page.getByRole('button', { name: 'Jogar' }).click()
@@ -113,3 +114,48 @@ test('tabuleiro e ações cabem na tela sem rolar', async ({ page }) => {
   })
   expect(overflow).toEqual({ x: 0, y: 0 })
 })
+
+test('bot de Maia-3 carrega e responde', async ({ page }) => {
+  await start(page, { bot: 'Nina' })
+  await expect(page.getByRole('heading', { name: 'Preparando Nina' })).toBeVisible()
+  await tapMove(page, 'a2', 'a3')
+  await expect(moves(page)).toHaveCount(2)
+  await tapMove(page, 'h2', 'h3')
+  await expect(moves(page)).toHaveCount(4)
+})
+
+test('quando o Maia-3 não baixa, oferece nova tentativa', async ({ page }) => {
+  await page.route(MODEL, (route) => route.abort())
+  await start(page, { bot: 'Hugo' })
+  await expect(page.getByRole('alert')).toContainText('Hugo não conseguiu chegar')
+  await page.unroute(MODEL)
+  await page.getByRole('button', { name: 'Tentar de novo' }).click()
+  await tapMove(page, 'a2', 'a3')
+  await expect(moves(page)).toHaveCount(2)
+})
+
+test('quando o Maia-3 não baixa, oferece o Stockfish com aviso', async ({ page }) => {
+  await page.route(MODEL, (route) => route.abort())
+  await start(page, { bot: 'Nina' })
+  await expect(page.getByRole('alert')).toContainText('mais forte que o rating indicado: cerca de 1320')
+  await page.getByRole('button', { name: 'Jogar com Stockfish' }).click()
+  await expect(page.getByText('250 · Stockfish')).toBeVisible()
+  await tapMove(page, 'a2', 'a3')
+  await expect(moves(page)).toHaveCount(2)
+})
+
+test('a escolha mostra os 20 bots e o botão Jogar sem rolagem lateral', async ({ page }) => {
+  await page.goto('/')
+  await expect(page.locator('input[name=bot]')).toHaveCount(20)
+  await page.getByText('Olga', { exact: true }).click()
+  await expect(page.getByRole('heading', { name: 'Olga 2700' })).toBeVisible()
+  await expect(page.getByRole('button', { name: 'Jogar' })).toBeInViewport({ ratio: 1 })
+  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
+  expect(overflow).toBe(0)
+})
+
+test('o diagnóstico mede o Maia-3', async ({ page }) => {
+  await page.goto('/#diagnostico')
+  await page.getByRole('button', { name: 'Medir' }).click()
+  await expect(page.getByRole('status')).toContainText('Lance mediano', { timeout: 30_000 })
+})
```

- [x] **Passo 2: ver os testes falharem**

Comando: `npm run e2e`
Esperado: FALHA nos testes novos da tela de download e da escolha.

- [x] **Passo 3: desenhar os avatares**

Substitua `src/ui/Avatar.tsx`:

`src/ui/Avatar.tsx`:

```tsx
import type { ReactNode } from 'react'
import { TIERS, type Bot, type BotLook } from '../bots/catalog'

/** Cabelo desenhado atrás do rosto. */
const BACK: Partial<Record<BotLook['style'], ReactNode>> = {
  long: <path d="M15 28a17 17 0 0 1 34 0v22H15z" />,
  bob: <path d="M15 28a17 17 0 0 1 34 0v11H15z" />,
  bun: <circle cx="32" cy="8" r="7" />,
  curly: (
    <>
      {[[17, 26], [19, 17], [26, 11], [35, 10], [43, 15], [47, 24]].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r="7" />
      ))}
    </>
  ),
}

/** Cabelo desenhado sobre a testa. */
const FRONT: Partial<Record<BotLook['style'], ReactNode>> = {
  short: <path d="M17 27c-1-12 6-17 15-17s16 5 15 17c-3-6-7-8-15-8s-12 2-15 8z" />,
  long: <path d="M17 28c0-11 6-17 15-17s15 6 15 17c-4-7-9-9-17-10-4 4-8 6-13 10z" />,
  bob: <path d="M17 27c0-10 6-16 15-16s15 6 15 16c-8-5-22-5-30 0z" />,
  bun: <path d="M17 27c0-10 6-15 15-15s15 5 15 15c-5-7-25-7-30 0z" />,
  curly: <path d="M18 23c3-8 25-8 28 0-8-4-20-4-28 0z" />,
}

const EXTRAS: Record<NonNullable<BotLook['extra']>, (look: BotLook) => ReactNode> = {
  glasses: () => (
    <g fill="none" stroke="#222" strokeWidth="1.6">
      <circle cx="26" cy="30" r="4.5" />
      <circle cx="38" cy="30" r="4.5" />
      <path d="M30.5 30h3" />
    </g>
  ),
  beard: ({ hair }) => <path fill={hair} d="M18 32c0 10 6 15 14 15s14-5 14-15c-2 4-4 5-7 5H25c-3 0-5-1-7-5zm9 7h10c-1 3-9 3-10 0z" />,
  cap: () => <path fill="#2F6FB3" d="M16 23c0-10 7-14 16-14s16 4 16 14h7v3H16z" />,
  earrings: () => (
    <g fill="#F4C542">
      <circle cx="17" cy="38" r="2" />
      <circle cx="47" cy="38" r="2" />
    </g>
  ),
}

export function Avatar({ bot }: { bot: Bot }) {
  const { look } = bot
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" fill={TIERS[bot.tier].color} />
      {look.style === 'robot' ? <Robot look={look} /> : <Person look={look} />}
    </svg>
  )
}

function Person({ look }: { look: BotLook }) {
  return (
    <>
      <g fill={look.hair}>{BACK[look.style]}</g>
      <path fill="#262421" d="M10 64c0-11 9-16 22-16s22 5 22 16z" />
      <path fill={look.skin} d="M26 40h12v9a6 6 0 0 1-12 0z" />
      <ellipse cx="32" cy="30" rx="15" ry="16" fill={look.skin} />
      <g fill="#222">
        <circle cx="26" cy="30" r="1.8" />
        <circle cx="38" cy="30" r="1.8" />
      </g>
      <path d="M27 38q5 4 10 0" fill="none" stroke="#222" strokeWidth="1.6" strokeLinecap="round" />
      <g fill={look.hair}>{FRONT[look.style]}</g>
      {look.extra && EXTRAS[look.extra](look)}
    </>
  )
}

function Robot({ look }: { look: BotLook }) {
  return (
    <>
      <path fill={look.hair} d="M12 64V54h40v10zM30 6h4v10h-4z" />
      <circle cx="32" cy="6" r="4" fill="#FF5A4F" />
      <rect x="13" y="15" width="38" height="34" rx="7" fill={look.skin} />
      <rect x="18" y="23" width="28" height="11" rx="5" fill="#1B2A38" />
      <g fill="#6FE3FF">
        <circle cx="26" cy="28.5" r="3" />
        <circle cx="38" cy="28.5" r="3" />
      </g>
      <path d="M23 41h18" stroke={look.hair} strokeWidth="3" strokeDasharray="3 2" />
    </>
  )
}
```

- [x] **Passo 4: refazer a tela de escolha**

Substitua `src/ui/SetupScreen.tsx`:

`src/ui/SetupScreen.tsx`:

```tsx
import { useState } from 'react'
import { botById, BOTS, ratingLabel, TIERS, type BotTier } from '../bots/catalog'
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
  const [botId, setBotId] = useState('ana')
  const [color, setColor] = useState<ColorChoice>('w')
  const [timeControl, setTimeControl] = useState<TimeControlId>('none')
  const selected = botById(botId)

  const start = () => {
    const playerColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    onStart({ botId, playerColor, timeControl })
  }

  return (
    <main className="setup">
      <h1>Jogue contra um bot</h1>
      <section className="selected panel" aria-live="polite">
        <Avatar bot={selected} />
        <div>
          <h2>
            {selected.name} <small>{ratingLabel(selected)}</small>
          </h2>
          <p>{selected.tagline}</p>
        </div>
      </section>
      <div className="tiers">
        {(Object.keys(TIERS) as BotTier[]).map((tier) => (
          <fieldset key={tier} className="panel">
            <legend style={{ color: TIERS[tier].color }}>
              {TIERS[tier].label} <small>{TIERS[tier].range}</small>
            </legend>
            <div className="bots">
              {BOTS.filter((bot) => bot.tier === tier).map((bot) => (
                <label key={bot.id} className="bot">
                  <input type="radio" name="bot" checked={bot.id === botId} onChange={() => setBotId(bot.id)} />
                  <Avatar bot={bot} />
                  <strong>{bot.name}</strong>
                  <small>{bot.rating ?? 'Máx.'}</small>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="choices">
        <Choice legend="Suas peças" name="color" options={COLORS} value={color} onChange={setColor} />
        <Choice legend="Tempo" name="time" options={TIMES} value={timeControl} onChange={setTimeControl} />
      </div>
      <p className="hint">Os ratings são aproximados e usam a escala de blitz do chess.com.</p>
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

`src/styles.css`:

```diff
--- a/src/styles.css
+++ b/src/styles.css
@@ -79,14 +79,9 @@ button.danger {
   height: 36px;
   border-radius: 6px;
   background: var(--button);
-  color: #111;
   font-weight: 700;
 }
 
-.avatar.you {
-  color: var(--text);
-}
-
 .notice,
 .setup {
   max-width: 760px;
@@ -95,8 +90,13 @@ button.danger {
 }
 
 /* Escolha do bot */
+.setup h1 {
+  margin: 8px 0 12px;
+  font-size: 1.5rem;
+}
+
 .setup .panel {
-  margin: 0 0 16px;
+  margin: 0 0 12px;
   padding: 12px;
 }
 
@@ -108,11 +108,35 @@ button.danger {
   font-weight: 700;
 }
 
+.selected {
+  position: sticky;
+  top: 0;
+  z-index: 1;
+  display: flex;
+  align-items: center;
+  gap: 12px;
+}
+
+.selected .avatar {
+  width: 72px;
+  height: 72px;
+}
+
+.selected h2,
+.selected p {
+  margin: 0;
+}
+
+.selected p {
+  min-height: 2.6em;
+  line-height: 1.3;
+}
+
 .bots {
   display: grid;
   clear: both;
-  gap: 8px;
-  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
+  gap: 6px;
+  grid-template-columns: repeat(4, minmax(0, 1fr));
 }
 
 .options {
@@ -125,19 +149,28 @@ button.danger {
 .bot,
 .option {
   position: relative;
-  display: flex;
-  align-items: center;
-  gap: 10px;
-  min-height: 44px;
-  padding: 8px 12px;
   border: 2px solid transparent;
   border-radius: 6px;
   background: var(--button);
   cursor: pointer;
 }
 
-.bot small {
-  display: block;
+.bot {
+  display: grid;
+  justify-items: center;
+  padding: 6px 2px;
+}
+
+.bot .avatar {
+  width: 48px;
+  height: 48px;
+}
+
+.option {
+  display: flex;
+  align-items: center;
+  min-height: 44px;
+  padding: 8px 12px;
 }
 
 .bot input,
@@ -156,6 +189,11 @@ button.danger {
   outline: 3px solid #fff;
 }
 
+.hint {
+  color: var(--muted);
+  font-size: 0.875rem;
+}
+
 .start {
   position: sticky;
   bottom: 0;
@@ -169,6 +207,49 @@ button.danger {
   font-size: 1.25rem;
 }
 
+@media (min-width: 720px) {
+  .tiers,
+  .choices {
+    display: grid;
+    gap: 12px;
+    margin-bottom: 12px;
+    grid-template-columns: 1fr 1fr;
+  }
+
+  .tiers .panel,
+  .choices .panel {
+    margin: 0;
+  }
+}
+
+/* Download do Maia-3 */
+.loading {
+  display: grid;
+  align-content: center;
+  justify-items: center;
+  gap: 16px;
+  min-height: 100dvh;
+  max-width: 480px;
+  margin: 0 auto;
+  padding: 16px;
+  text-align: center;
+}
+
+.loading .avatar {
+  width: 120px;
+  height: 120px;
+}
+
+.loading progress {
+  width: 100%;
+  height: 12px;
+  accent-color: var(--primary);
+}
+
+.loading [role='alert'] button {
+  margin: 4px;
+}
+
 /* Partida: no celular, tudo cabe na altura da tela */
 .game {
   display: flex;
```

- [x] **Passo 5: criar a tela de download**

`src/ui/LoadingScreen.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { STOCKFISH_MIN_ELO, stockfishFor, type Bot } from '../bots/catalog'
import { engines } from '../engines'
import { Avatar } from './Avatar'

type LoadingScreenProps = { bot: Bot; onReady: () => void; onUseStockfish: () => void; onExit: () => void }

/** Aparece só na primeira partida contra um bot de Maia-3 depois de abrir o site. */
export function LoadingScreen({ bot, onReady, onUseStockfish, onExit }: LoadingScreenProps) {
  const [fraction, setFraction] = useState(0)
  const [attempt, setAttempt] = useState(1)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    engines.maia.load((value) => active && setFraction(value)).then(
      () => active && onReady(),
      (error) => {
        console.error(error)
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
    // Cada tentativa inicia um único carregamento.
  }, [attempt])

  const retry = () => {
    setFailed(false)
    setFraction(0)
    setAttempt(attempt + 1)
  }

  const percent = Math.round(fraction * 100)
  const tooStrong = (bot.rating ?? 0) < STOCKFISH_MIN_ELO

  return (
    <main className="loading">
      <Avatar bot={bot} />
      {failed ? (
        <div role="alert">
          <h1>{bot.name} não conseguiu chegar</h1>
          <p>O primeiro jogo contra este bot precisa baixar até 26 MB. Confira sua conexão e tente de novo.</p>
          <p>
            Você também pode jogar agora com o Stockfish no lugar deste bot.{' '}
            {tooStrong
              ? `Neste nível ele joga mais forte que o rating indicado: cerca de ${stockfishFor(bot).elo}.`
              : 'O rating é parecido, mas os erros são menos humanos.'}
          </p>
          <button className="primary" onClick={retry}>
            Tentar de novo
          </button>
          <button onClick={onUseStockfish}>Jogar com Stockfish</button>
        </div>
      ) : (
        <div>
          <h1>Preparando {bot.name}</h1>
          <progress value={fraction} aria-label="Download do bot" />
          <p>{percent < 100 ? `${percent}% de 26 MB, só na primeira vez` : 'Quase lá…'}</p>
        </div>
      )}
      <button onClick={onExit}>Trocar de bot</button>
    </main>
  )
}
```

`src/App.tsx`:

```diff
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,12 +1,16 @@
 import { useState } from 'react'
+import { botById } from './bots/catalog'
+import { engines } from './engines'
 import type { GameSetup } from './game/game'
 import { Diagnostics } from './ui/Diagnostics'
 import { GameScreen } from './ui/GameScreen'
+import { LoadingScreen } from './ui/LoadingScreen'
 import { SetupScreen } from './ui/SetupScreen'
 
 export function App() {
   const [setup, setSetup] = useState<GameSetup | null>(null)
   const [gameNumber, setGameNumber] = useState(0)
+  const [maiaReady, setMaiaReady] = useState(engines.maia.ready)
 
   if (typeof WebAssembly === 'undefined') {
     return (
@@ -21,12 +25,26 @@ export function App() {
 
   if (!setup) return <SetupScreen onStart={setSetup} />
 
+  const bot = botById(setup.botId)
+  const exit = () => setSetup(null)
+
+  if (bot.engine.kind === 'maia' && !setup.stockfishFallback && !maiaReady) {
+    return (
+      <LoadingScreen
+        bot={bot}
+        onReady={() => setMaiaReady(true)}
+        onUseStockfish={() => setSetup({ ...setup, stockfishFallback: true })}
+        onExit={exit}
+      />
+    )
+  }
+
   return (
     <GameScreen
       key={gameNumber}
       setup={setup}
       onRematch={() => setGameNumber((current) => current + 1)}
-      onExit={() => setSetup(null)}
+      onExit={exit}
     />
   )
 }
```

`src/ui/GameScreen.tsx`:

```diff
--- a/src/ui/GameScreen.tsx
+++ b/src/ui/GameScreen.tsx
@@ -40,9 +40,14 @@ export function GameScreen({ setup, onRematch, onExit }: GameScreenProps) {
     const time = timeLeft(color)
     return (
       <div className="player">
-        {isBot ? <Avatar bot={bot} /> : <span className="avatar you" aria-hidden="true">V</span>}
+        {isBot ? <Avatar bot={bot} /> : <span className="avatar" aria-hidden="true">V</span>}
         <span className="name">
-          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && <small>{ratingLabel(bot)}</small>}
+          <strong>{isBot ? bot.name : 'Você'}</strong> {isBot && (
+            <small>
+              {ratingLabel(bot)}
+              {setup.stockfishFallback && ' · Stockfish'}
+            </small>
+          )}
           {isBot && botThinking && <small>pensando…</small>}
         </span>
         {time !== null && (
```

- [x] **Passo 6: ver tudo passar**

Comando: `npm test && npm run e2e`
Esperado: 61 testes unitários e 52 de navegador passam (13 cenários em 4 combinações de tela e navegador).

- [x] **Passo 7: commit**

```bash
git add src e2e
git commit -m "feat: escolha entre 20 bots, avatares e download do Maia-3"
```

---

### Tarefa 6: força relativa e verificação final

**Arquivos:**
- Criar: `tools/duel.mjs`
- Modificar: `README.md`

**Interfaces:**
- Consome: todos os módulos de bot e motor.
- Produz: `node tools/duel.mjs <mais fraco> <mais forte> [partidas]`, que a etapa 5 usa na calibração.

- [x] **Passo 1: criar a ferramenta de duelos**

`tools/duel.mjs`:

```js
/**
 * Faz dois bots jogarem entre si e estima a diferença de força.
 *
 * Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]
 * Para testar outra temperatura sem mudar o catálogo: node tools/duel.mjs elisa joao@0.5 100
 */
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const [weaker, stronger, total = '100'] = process.argv.slice(2)
if (!stronger) throw new Error('Uso: node tools/duel.mjs <mais fraco> <mais forte> [partidas]')

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const load = (path) => vite.ssrLoadModule(path)
const { botById } = await load('/src/bots/catalog.ts')
const { chooseMove } = await load('/src/bots/chooseMove.ts')
const { currentFen, newGame, playMove, turn } = await load('/src/game/game.ts')
const { createPredict } = await load('/src/engines/maia/session.ts')
const { decodePolicy, encodeBoard } = await load('/src/engines/maia/encoding.ts')
const { StockfishClient } = await load('/src/engines/stockfish.ts')

/** "joao@0.5" muda a temperatura de João só neste duelo. */
function contestant(text) {
  const [id, temperature] = text.split('@')
  const bot = botById(id)
  if (temperature) bot.engine.temperature = Number(temperature)
  return bot
}

/** Adapta o processo do Stockfish em Node ao formato de worker que o cliente espera. */
function stockfishProcess() {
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

const runtime = await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
const model = await readFile('public/engines/maia3-5m.fp16.onnx')
const predict = await createPredict(new Uint8Array(runtime).buffer, new Uint8Array(model))
const stockfish = new StockfishClient(stockfishProcess)
const engines = {
  stockfish,
  maia: {
    policy: async ({ fen, rating }) => {
      const { moveLogits, valueLogits } = await predict(encodeBoard(fen), rating)
      return decodePolicy(fen, moveLogits, valueLogits)
    },
  },
}

async function play(white, black) {
  let game = newGame({ botId: white.id, playerColor: 'b', timeControl: 'none' })
  while (!game.result) {
    const request = {
      botId: turn(game) === 'w' ? white.id : black.id,
      fen: currentFen(game),
      moves: game.moves.map((move) => move.uci),
      remainingMs: null,
      signal: new AbortController().signal,
    }
    game = playMove(game, (await chooseMove(request, engines)).move, 0)
  }
  return game.result.winner
}

const low = contestant(weaker)
const high = contestant(stronger)
const games = Number(total)
let wins = 0
let draws = 0
for (let index = 0; index < games; index++) {
  const highIsWhite = index % 2 === 0
  const winner = await play(highIsWhite ? high : low, highIsWhite ? low : high)
  if (!winner) draws++
  else if ((winner === 'w') === highIsWhite) wins++
}

// 0% e 100% dariam diferença infinita, então o resultado é limitado a meia partida das pontas.
const score = (wins + draws / 2) / games
const bounded = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
const elo = -400 * Math.log10(1 / bounded - 1)
const margin = (1.96 * 400 * Math.sqrt((bounded * (1 - bounded)) / games)) / (Math.LN10 * bounded * (1 - bounded))
const nominal = high.rating && low.rating ? high.rating - low.rating : '?'
console.log(
  `${stronger} x ${weaker}: +${wins} =${draws} -${games - wins - draws} (${Math.round(score * 100)}%) | ` +
    `Elo ${Math.round(elo)} ± ${Math.round(margin)} | nominal ${nominal}`,
)

stockfish.dispose()
await vite.close()
```

- [x] **Passo 2: conferir a ordem de força**

```bash
node tools/duel.mjs nina ana 60
```

```bash
node tools/duel.mjs ana elisa 60
```

```bash
node tools/duel.mjs elisa joao 60
```

Esperado: o segundo bot marca mais de 50% em cada duelo, com resultados próximos aos da tabela "Força dos bots". Cada comando leva alguns minutos. João × Karina fica para a etapa 5, porque a diferença indicada, de 50 pontos, é menor que a margem de erro de um duelo curto.

- [x] **Passo 3: atualizar o README**

`README.md`:

```diff
--- a/README.md
+++ b/README.md
@@ -17,6 +17,16 @@ Requer Node 22 ou mais novo.
     npx playwright install chromium webkit
     npm run e2e
 
+Testes com o modelo Maia-3 real, que levam cerca de um minuto:
+
+    npm run test:model
+
+Comparar a força de dois bots:
+
+    node tools/duel.mjs ana elisa 100
+
+Medir o Maia-3 em um aparelho: abra o site com `#diagnostico` no fim do endereço.
+
 ## Documentação
 
 - Especificação: `docs/superpowers/specs/2026-12-17-chess-pve-design.md`
@@ -24,4 +34,4 @@ Requer Node 22 ou mais novo.
 
 ## Licença
 
-AGPL-3.0. Inclui o [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), o [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause) e o [react-chessboard](https://github.com/Clariity/react-chessboard) (MIT).
+AGPL-3.0. Inclui o modelo [Maia-3](https://github.com/CSSLab/maia3) (AGPL-3.0), da Universidade de Toronto, em uma [conversão para ONNX](https://huggingface.co/bqrio/maia3-onnx), o [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), o [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), o [react-chessboard](https://github.com/Clariity/react-chessboard) (MIT) e o [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT).
```

- [x] **Passo 4: verificar do zero**

Comando: `rm -rf node_modules dist public/engines && npm ci && npm run engines && npm test && npm run test:model && npm run e2e`
Esperado: 61 testes unitários, 2 com o modelo real e 52 de navegador passam.

- [ ] **Passo 5: jogar no celular**

Com `npm run phone`, jogue uma partida contra Nina e outra contra Elisa. Confira se o download mostra progresso, se os lances parecem humanos e se Nina é claramente mais fraca.

- [x] **Passo 6: commit**

```bash
git add tools README.md
git commit -m "feat: ferramenta de duelos e documentação da etapa 2"
```

## Cobertura da especificação

| Seção | Nesta etapa | Depois |
|---|---|---|
| 3.1 e 3.2 Elenco | 20 bots com avatar, frase, motor e repertório | Valores finais na calibração (etapa 5) |
| 3.3 Escolha do lance | Repertório, Maia-3, repetição tripla | — |
| 4.1 Escolha do bot | Tela completa | Placar e "Continuar partida" (etapa 4) |
| 7.2 Downloads | Sob demanda, com progresso e versão fixa | Cache para uso offline (etapa 5) |
| 8 Falhas | Download do Maia-3, travamento e troca pelo Stockfish | Registro do motor usado no histórico (etapa 4) |
| 9 Calibração | Ferramenta de duelos e primeira correção das temperaturas | Torneio completo e comparação com pessoas (etapa 5) |
| 10 Testes | Comparação com o modelo oficial e partidas completas | Offline (etapa 5) |
