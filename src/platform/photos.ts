export const pose = { x: -126, y: 2.6, z: -135, yaw: 181, pitch: -8, fov: 60 }
export type Photo = { name: string; credit: string; file: Blob; id: string; camera: typeof pose }
export function photos<T>(fn: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('xiang.photo', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('local', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction('local', 'readwrite')
      const req = fn(tx.objectStore('local'))
      tx.oncomplete = () => {
        db.close()
        resolve(req.result)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export async function comparison(id: string) {
  const photo: Photo | undefined = await photos((s) => s.get(id))
  if (!photo) throw Error('本机未找到该照片')
  const layer = document.createElement('div')
  layer.style.cssText = 'position:fixed;inset:0;z-index:30;pointer-events:auto'
  layer.innerHTML =
    '<img alt="本机参考" style="width:100%;height:100%;object-fit:contain;clip-path:inset(0 50% 0 0)"><div style="position:absolute;bottom:5%;left:5%;width:90%;background:#081825dc;padding:14px">参考照片　<input type="range" style="width:53%" value="50">　实时场景　 <a href="./editor.html" style="color:#8fd">返回工坊</a></div>'
  const img = layer.querySelector('img')!,
    slider = layer.querySelector('input')!
  img.src = URL.createObjectURL(photo.file)
  slider.oninput = () => {
    img.style.clipPath = 'inset(0 ' + (100 - Number(slider.value)) + '% 0 0)'
  }
  document.body.append(layer)
  return photo.camera
}
