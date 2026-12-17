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
