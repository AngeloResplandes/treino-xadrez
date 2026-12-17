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
