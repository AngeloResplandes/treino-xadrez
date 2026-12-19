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
