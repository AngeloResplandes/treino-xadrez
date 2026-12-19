// No build, src/offline/plugin.ts troca o marcador da linha abaixo pela lista de arquivos.
const { version, precache, onDemand } = self.__OFFLINE__
const SITE = `site-${version}`
/** O Maia-3 fica de uma versão para a outra enquanto o arquivo for o mesmo, para não baixar 25 MB de novo. */
const ENGINES = 'motores'
/** Arquivos do Maia-3 que estão sendo guardados agora, por endereço. */
const saving = new Map()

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
  if (response.ok) {
    const { url } = event.request
    const saved = cache.put(event.request, response.clone()).finally(() => saving.delete(url))
    saving.set(url, saved)
    event.waitUntil(saved)
  }
  return response
}

// Na primeira visita, o Maia-3 pode ser baixado antes de este service worker controlar a página.
self.addEventListener('message', (event) => {
  if (event.data === 'guardar-maia') event.waitUntil(saveEngines())
})

async function saveEngines() {
  const cache = await caches.open(ENGINES)
  for (const path of onDemand) {
    const { href } = new URL(path, self.registration.scope)
    await saving.get(href)?.catch(() => undefined)
    // A página acabou de baixar o arquivo: "force-cache" reaproveita a cópia do navegador, quando ela existe.
    if (!(await cache.match(href))) await cache.add(new Request(href, { cache: 'force-cache' }))
  }
}
