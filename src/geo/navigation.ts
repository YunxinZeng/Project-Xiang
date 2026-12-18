import { dist, project, type Pt, type Segment } from './geo.ts'
export type Edge = { to: string; cost: number }
export function nearest(q: Pt, lines: Segment[], filter?: (s: Segment) => boolean) {
  let min = Infinity,
    best: Segment | undefined
  for (const s of lines) {
    if (filter && !filter(s)) continue
    const dx = q[0] - s.a[0],
      dz = q[1] - s.a[1]
    const t = Math.max(0, Math.min(s.l, dx * s.dx + dz * s.dz))
    const d = (dx - t * s.dx) ** 2 + (dz - t * s.dz) ** 2
    if (d < min) {
      min = d
      best = s
    }
  }
  return { s: best!, point: best ? project(q, best) : q, d: Math.sqrt(min) }
}
// A map worker result owns an immutable street network. The editor makes a new
// segment array on reload. Split only the two projected edges for each request.
type Arc = Edge & { road: Segment }
function network(lines: Segment[], walking: boolean) {
  const moves = walking ? lines : lines.filter((s) => !s.r.walk)
  const graph = new Map<string, Arc[]>(),
    coords = new Map<string, Pt>()
  for (const s of moves) {
    const a = s.a.join(),
      b = s.b.join()
    coords.set(a, s.a)
    coords.set(b, s.b)
    if (!graph.has(a)) graph.set(a, [])
    graph.get(a)!.push({ to: b, cost: s.l, road: s })
    if (walking || !s.r.one) {
      if (!graph.has(b)) graph.set(b, [])
      graph.get(b)!.push({ to: a, cost: s.l, road: s })
    }
  }
  return { moves, graph, coords }
}
const networks = new WeakMap<Segment[], Map<boolean, ReturnType<typeof network>>>()
export function route(from: Pt, to: Pt, lines: Segment[], walking: boolean) {
  let cache = networks.get(lines)
  if (!cache) {
    cache = new Map()
    networks.set(lines, cache)
  }
  if (!cache.has(walking)) cache.set(walking, network(lines, walking))
  const { moves, graph, coords } = cache.get(walking)!
  const start = nearest(from, moves),
    end = nearest(to, moves)
  if (!start.s || !end.s) return []
  const local = new Map<string, Edge[]>()
  const split = new Set([start.s, end.s])
  for (const s of split) {
    const pts = [s.a, s.b]
    if (s === start.s) pts.push(start.point)
    if (s === end.s) pts.push(end.point)
    pts.sort((a, b) => dist(a, s.a) - dist(b, s.a))
    for (const p of pts) {
      const key = p.join()
      if (!local.has(key))
        local.set(
          key,
          (graph.get(key) || []).filter((e) => !split.has(e.road)),
        )
    }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1].join(),
        b = pts[i].join(),
        cost = dist(pts[i - 1], pts[i])
      local.get(a)!.push({ to: b, cost })
      if (walking || !s.r.one) local.get(b)!.push({ to: a, cost })
    }
  }
  const point = (k: string) => (k === first ? start.point : k === last ? end.point : coords.get(k)!)
  const first = start.point.join(),
    last = end.point.join()
  const cost = new Map([[first, 0]]),
    via = new Map<string, string>(),
    open = new Set([first])
  while (open.size) {
    let u = '',
      low = Infinity
    for (const k of open) {
      const f = cost.get(k)! + dist(point(k), end.point)
      if (f < low) {
        low = f
        u = k
      }
    }
    if (u === last) {
      const travel: Pt[] = []
      for (let k: string | undefined = u; k; k = via.get(k)) travel.unshift(point(k))
      return travel
    }
    open.delete(u)
    for (const e of local.get(u) || graph.get(u) || []) {
      const next = cost.get(u)! + e.cost
      if (next < (cost.get(e.to) ?? Infinity)) {
        cost.set(e.to, next)
        via.set(e.to, u)
        open.add(e.to)
      }
    }
  }
  return []
}
export const lengthOf = (path: Pt[]) => path.reduce((n, p, i) => (i ? n + dist(p, path[i - 1]) : 0), 0)
export function steerTo(p: Pt, yaw: number, speed: number, path: Pt[]) {
  let i = 1,
    rem = 6 + Math.abs(speed) * 0.63,
    t = path[0] || p
  while (i < path.length) {
    const a = path[i - 1],
      b = path[i],
      l = dist(a, b)
    if (l >= rem) {
      t = [a[0] + ((b[0] - a[0]) * rem) / l, a[1] + ((b[1] - a[1]) * rem) / l]
      break
    }
    t = b
    rem -= l
    i++
  }
  const err = Math.atan2(t[0] - p[0], p[1] - t[1]) - yaw
  return Math.atan2(Math.sin(err), Math.cos(err))
}
