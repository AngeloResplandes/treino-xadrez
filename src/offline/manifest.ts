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
