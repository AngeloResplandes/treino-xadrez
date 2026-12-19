import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { MAIA_SHA256, MAIA_URL } from './maia.mjs'

const folder = new URL('../public/engines/', import.meta.url)
const target = new URL('maia3-5m.fp16.onnx', folder)

const matches = (bytes) => createHash('sha256').update(bytes).digest('hex') === MAIA_SHA256

const existing = await readFile(target).catch(() => null)
if (!existing || !matches(existing)) {
  console.log('Baixando o modelo Maia-3 (10,8 MB)...')
  const response = await fetch(MAIA_URL)
  if (!response.ok) throw new Error(`Falha ao baixar o Maia-3: ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!matches(bytes)) throw new Error('O modelo baixado não confere com o SHA-256 esperado.')
  await mkdir(folder, { recursive: true })
  await writeFile(target, bytes)
}
