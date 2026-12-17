import type { AnalysedPosition } from '../analysis/review'
import type { SavedGame } from '../game/savedGame'

export type SavedAnalysis = {
  gameId: string
  version: 1
  /** Lances analisados, para reconhecer quando a partida mudou. */
  moves: string
  positions: AnalysedPosition[]
}

const NAME = 'treino-xadrez'
const VERSION = 1

const STORES = ['games', 'analyses'] as const

type Action<T> = (store: (name: (typeof STORES)[number]) => IDBObjectStore) => IDBRequest<T>

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('games', { keyPath: 'id' })
      request.result.createObjectStore('analyses', { keyPath: 'gameId' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onclose = forget
      // Outra aba abriu uma versão mais nova do site e precisa atualizar o banco.
      db.onversionchange = () => (db.close(), forget())
      resolve(db)
    }
  }).catch((error) => {
    forget()
    throw error
  })
  return opening
}

function forget(): void {
  opening = null
}

/** Executa uma operação e só responde quando ela estiver gravada. */
async function run<T>(mode: IDBTransactionMode, action: Action<T>): Promise<T> {
  const start = async () => (await open()).transaction(STORES, mode)
  // O iOS pode encerrar a conexão com a aba em segundo plano. Nesse caso, abre outra.
  const transaction = await start().catch(() => (forget(), start()))
  return new Promise<T>((resolve, reject) => {
    const request = action((name) => transaction.objectStore(name))
    // Grava já, sem esperar a resposta: a página pode estar fechando.
    transaction.commit()
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function saveGame(game: SavedGame): Promise<void> {
  await run('readwrite', (store) => store('games').put(game))
}

export const getGame = (id: string): Promise<SavedGame | undefined> =>
  run('readonly', (store) => store('games').get(id))

/** Da mais recente para a mais antiga. */
export async function listGames(): Promise<SavedGame[]> {
  const games: SavedGame[] = await run('readonly', (store) => store('games').getAll())
  return games.sort((a, b) => b.startedAt - a.startedAt)
}

export async function deleteGame(id: string): Promise<void> {
  await run('readwrite', (store) => {
    store('analyses').delete(id)
    return store('games').delete(id)
  })
}

export async function deleteAllGames(): Promise<void> {
  await run('readwrite', (store) => {
    store('analyses').clear()
    return store('games').clear()
  })
}

export async function saveAnalysis(analysis: SavedAnalysis): Promise<void> {
  await run('readwrite', (store) => store('analyses').put(analysis))
}

export const getAnalysis = (gameId: string): Promise<SavedAnalysis | undefined> =>
  run('readonly', (store) => store('analyses').get(gameId))
