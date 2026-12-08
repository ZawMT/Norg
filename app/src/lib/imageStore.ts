/**
 * Image bytes, kept in IndexedDB, separate from the SQLite database. The database is
 * re-saved after every write in the browser, so keeping images out of it keeps saves fast.
 *
 * Used on both platforms: on Android the app's web view keeps IndexedDB in the app's
 * private storage, removed only when the app is uninstalled.
 */
const DB_NAME = 'norg-images'
const STORE = 'images'

let opening: Promise<IDBDatabase> | undefined

function openStore(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openStore()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = action(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(request.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export async function putImageBlob(id: string, blob: Blob): Promise<void> {
  await run('readwrite', (store) => store.put(blob, id))
}

export async function getImageBlob(id: string): Promise<Blob | undefined> {
  return run<Blob | undefined>('readonly', (store) => store.get(id))
}

export async function deleteImageBlobs(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const db = await openStore()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    for (const id of ids) tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  for (const id of ids) {
    const url = urlCache.get(id)
    if (url) URL.revokeObjectURL(url)
    urlCache.delete(id)
  }
}

const urlCache = new Map<string, string>()

/** A displayable URL for an image, or undefined if its file is missing. Cached per image. */
export async function getImageUrl(id: string): Promise<string | undefined> {
  const cached = urlCache.get(id)
  if (cached) return cached
  const blob = await getImageBlob(id)
  if (!blob) return undefined
  const url = URL.createObjectURL(blob)
  urlCache.set(id, url)
  return url
}
