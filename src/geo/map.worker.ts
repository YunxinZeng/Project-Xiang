import { partition } from './geo'
import { apply } from './contributions'
self.onmessage = async ({ data: { url, draft, desktopScene } }) => {
  try {
    const load = async (u: string) => {
      const res = await fetch(u)
      if (!res.ok) throw Error('地图 ' + res.status)
      return res.json()
    }
    const city = apply(await load(url), await load(new URL('content/district.json', url).href))
    if (draft) apply(city, draft)
    const { tiles, lines } = partition(city, desktopScene)
    self.postMessage({ city, tiles, lines })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
