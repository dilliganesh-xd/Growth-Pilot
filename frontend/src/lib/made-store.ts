/**
 * Keeps the poster or video the owner made today on this phone (IndexedDB), so the Run step
 * still has it after a reload. Pictures never leave the phone; the server only keeps the words.
 */
const DB = 'ingage-made'
const STORE = 'files'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export interface MadeFile { blob: Blob; kind: 'poster' | 'video'; name: string }

/** One file per task of a day. */
export const madeKey = (day: number, task: number) => `day-${day}-t${task}`

export async function saveMade(key: string, file: MadeFile) {
  try {
    const db = await open()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(file, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Private mode or storage blocked: Run still works in this visit from memory.
  }
}

export async function loadMade(key: string): Promise<MadeFile | null> {
  try {
    const db = await open()
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => resolve((req.result as MadeFile) ?? null)
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}
