import { storageKey } from './runtime'
export type Capture = { at: number; place: string; blob: Blob }
export async function album<T>(
  op: (s: IDBObjectStore) => IDBRequest<T>,
  mode: IDBTransactionMode = 'readwrite',
) {
  return new Promise<T>((resolve, reject) => {
    const r = indexedDB.open(storageKey('xiang.album'), 1)
    r.onupgradeneeded = () => r.result.createObjectStore('shots', { keyPath: 'at' })
    r.onerror = () => reject(r.error)
    r.onsuccess = () => {
      const db = r.result,
        tx = db.transaction('shots', mode),
        result = op(tx.objectStore('shots'))
      tx.oncomplete = () => {
        db.close()
        resolve(result.result)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export async function capture(canvas: HTMLCanvasElement, place: string) {
  const blob = await new Promise<Blob>((ok, bad) =>
    canvas.toBlob((b) => (b ? ok(b) : bad(Error('无画面'))), 'image/jpeg', 0.96),
  )
  return album((s) => s.put({ blob, place, at: Date.now() }))
}

export async function recentPhotos(before?: number) {
  const items: Capture[] = []
  await album((store) => {
    const cursor = store.openCursor(before === undefined ? null : IDBKeyRange.upperBound(before, true), 'prev')
    cursor.onsuccess = () => {
      if (!cursor.result) return
      items.push(cursor.result.value)
      if (items.length < 31) cursor.result.continue()
    }
    return cursor
  }, 'readonly')
  return items
}
