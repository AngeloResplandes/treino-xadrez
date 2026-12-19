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
