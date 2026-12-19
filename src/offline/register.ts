/** Só no site compilado: em desenvolvimento, o service worker mostraria arquivos antigos. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => console.error(error))
  })
}

/** Depois de o Maia-3 carregar: guarda o que foi baixado antes de o service worker ficar pronto. */
export function keepMaiaOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.ready.then(({ active }) => active?.postMessage('guardar-maia'))
}
