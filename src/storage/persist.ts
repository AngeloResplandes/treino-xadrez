/** Pede ao navegador para não apagar os dados do site sozinho. Alguns navegadores perguntam antes. */
export async function persistStorage(): Promise<void> {
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
}

/** Se o navegador garante que não apaga os dados do site para liberar espaço. */
export async function isPersisted(): Promise<boolean> {
  return (await navigator.storage?.persisted?.()) ?? false
}
