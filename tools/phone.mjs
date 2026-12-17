/**
 * Serve o site pronto com HTTPS na rede local, para testar em celulares.
 *
 * Sem HTTPS, o WebKit (Safari) roda JavaScript e WebAssembly cerca de 50 vezes mais devagar, e qualquer
 * medição fica errada. O certificado é criado neste computador, por isso o celular mostra um aviso.
 *
 * Uso: npm run phone
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { preview } from 'vite'

const folder = 'node_modules/.cache/phone'
const key = `${folder}/key.pem`
const cert = `${folder}/cert.pem`
const addresses = Object.values(networkInterfaces())
  .flat()
  .filter(({ family, internal }) => family === 'IPv4' && !internal)
  .map(({ address }) => `IP:${address}`)

mkdirSync(folder, { recursive: true })
execFileSync(
  'openssl',
  [
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7', '-keyout', key, '-out', cert],
    ...['-subj', '/CN=Treino de xadrez', '-addext', `subjectAltName=${['DNS:localhost', ...addresses].join(',')}`],
  ],
  { stdio: 'ignore' },
)

const https = { key: readFileSync(key), cert: readFileSync(cert) }
const server = await preview({ preview: { host: true, port: 4174, strictPort: true, https } })
server.printUrls()
