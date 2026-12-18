import './style.css'
import {
  area,
  center,
  clamp,
  dist,
  partition,
  stops,
  type City,
  type Pt,
  type Building,
  type Road,
  type Facility,
} from '../geo/geo'
import { draftKey, key, validate, checkModel, apply, type District, type Change } from '../geo/contributions'
import { photos, pose, type Photo } from '../platform/photos'
const $ = (id: string) => document.getElementById(id) as HTMLInputElement
const canvas = document.getElementById('city') as HTMLCanvasElement,
  g = canvas.getContext('2d')!
const read = async (path: string) => (await fetch('./' + path)).json()
const base: City = apply(await read('xiang.json'), await read('content/district.json'))
partition(base)
const layers = ['buildings', 'roads', 'facilities'] as const
const all = layers.flatMap((layer) => base[layer]!.map((entity) => ({ layer, entity })))
let draft: District = {
  version: 1,
  revision: 1,
  source: '本地绘制',
  license: '仅本地预览',
  block: 'wuyi',
  changes: [],
}
const undo: District[] = [],
  redo: District[] = []
let records = all,
  chosen = 'buildings:527545435',
  scale = 1.48,
  cx = -80,
  cz = -88,
  w = 0,
  h = 0
const selected = () => records.find((r) => key(r) === chosen)
const point = (x: number, y: number): Pt => [cx + (x - w / 2) / scale, cz + (y - h / 2) / scale]
const px = ([x, z]: Pt): Pt => [(x - cx) * scale + w / 2, (z - cz) * scale + h / 2]
function hint(e: unknown) {
  $('hint').textContent = String(e)
}
function draw() {
  g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  g.fillStyle = '#091820'
  g.fillRect(0, 0, w, h)
  function plot({ layer, entity: e }: Change, mode = 0) {
    const p = e.p
    g.beginPath()
    for (const a of p) g.lineTo(...px(a))
    const accent = mode === 1 ? '#7effdb' : mode === 2 ? '#ed8b70' : mode === 3 ? '#43c6ae' : ''
    if (layer === 'buildings') {
      g.closePath()
      g.fillStyle = accent ? accent + '42' : (e as Building).style === 'historic' ? '#574333' : '#1d3643'
      if (mode !== 2) g.fill()
      g.lineWidth = mode ? 2 : 0.7
      g.strokeStyle = accent || '#315469'
      g.stroke()
    } else if (layer === 'roads') {
      const r = e as Road
      g.lineWidth = mode === 2 ? 2 : r.w * scale
      g.strokeStyle = accent ? accent + 'a6' : r.walk ? '#504a3c' : '#355469'
      g.stroke()
      g.lineWidth = 1
      g.strokeStyle = accent || '#79939f'
      g.stroke()
    } else {
      g.arc(...px(p[0]), mode ? 6 : 3, 0, 7)
      g.fillStyle = accent || '#ffc88d'
      g.fill()
    }
  }
  for (const c of records) plot(c)
  if ($('compare').checked) {
    g.setLineDash([5, 4])
    for (const c of all) if (c.entity.id === selectedId || changed.has(key(c))) plot(c, 2)
    g.setLineDash([])
  }
  for (const c of draft.changes) plot(c, 3)
  g.textAlign = 'center'
  for (const e of [
    ...base.buildings.filter((b) => b.n && b.n.length < 18 && b.h > 29),
    ...stops.map((s) => ({ p: [s.p], n: s.name })),
  ]) {
    if (scale < 1.7 && e.p.length > 1) continue
    const [x, y] = px(center(e.p))
    g.font = e.p.length > 1 ? '12px sans-serif' : 'bold 14px sans-serif'
    g.lineWidth = 3
    g.strokeStyle = '#081722'
    g.strokeText(e.n, x, y)
    g.fillStyle = e.p.length > 1 ? '#94b6c6' : '#efdbb8'
    g.fillText(e.n, x, y)
  }
  const c = drag?.edit || selected()
  if (c) {
    plot(c, 1)
    for (const p of c.entity.p) {
      const [x, y] = px(p)
      g.fillStyle = '#83ffdf'
      g.fillRect(x - 3, y - 3, 6, 6)
    }
  }
  $('cursor').textContent =
    '中心 ' + cx.toFixed(1) + ' E　' + (-cz).toFixed(1) + ' N　 /　' + scale.toFixed(2) + ' px/m'
}
let changed = new Set<string>(),
  selectedId = 0
function refresh() {
  changed = new Set(draft.changes.map(key))
  records = all.filter((c) => !changed.has(key(c))).concat(draft.changes)
  for (const k of ['block', 'source', 'license'] as const) $(k).value = draft[k]
  $('revision').textContent = draft.block + '　/　v1 · r' + draft.revision + '　' + changed.size + ' 项'
  $('history').textContent = draft.changes.map((c) => '▸ ' + key(c)).join('　')
  $('undo').disabled = !undo.length
  $('redo').disabled = !redo.length
  inspect()
  draw()
}
function commit(next: District, log = true) {
  try {
    validate(next)
    localStorage.setItem(draftKey, JSON.stringify(next))
    if (log) {
      undo.push(draft)
      if (undo.length > 35) undo.shift()
      redo.length = 0
    }
    draft = next
    refresh()
    hint('已保存本地草稿。珊瑚色虚线为原始轮廓，绿色为修改。')
  } catch (e) {
    hint(e)
    draw()
  }
}
function write(c: Change) {
  const next = {
    ...draft,
    revision: draft.revision + 1,
    changes: draft.changes.filter((a) => key(a) !== key(c)).concat(c),
  }
  chosen = key(c)
  commit(next)
}
function field(
  parent: string,
  id: string,
  label: string,
  value: string | number | boolean,
  options?: string[],
) {
  const row = document.createElement('label'),
    input = document.createElement(options ? 'select' : 'input') as HTMLInputElement
  row.textContent = label
  input.id = id
  if (options) for (const o of options) input.append(new Option(o, o))
  else {
    input.type = typeof value === 'boolean' ? 'checkbox' : typeof value === 'number' ? 'number' : 'text'
    input.step = 'any'
  }
  if (typeof value === 'boolean') input.checked = value
  else input.value = String(value)
  row.append(input)
  $(parent).append(row)
}
const num = (k: string) => Number($(k).value)
function inspect() {
  const c = selected(),
    parent = $('inspector')
  parent.innerHTML = ''
  $('name').textContent = '选择实体'
  if (!c) return
  const { layer, entity: e } = c,
    p = e.p,
    [x, z] = center(p)
  selectedId = e.id
  $('name').textContent = e.n || e.k
  const meta = document.createElement('p')
  meta.textContent =
    key(c) + '　' + (changed.has(chosen) ? '草稿' : e.source || 'OSM') + '　' + (e.confidence || '')
  parent.append(meta)
  const f = (k: string, t: string, v: string | number | boolean, o?: string[]) => field('inspector', k, t, v, o)
  f('label', '名称', e.n)
  f('x', '中心 X · 东', +x.toFixed(3))
  f('z', '中心 Z · 南', +z.toFixed(3))
  f('a', '旋转增量 °', 0)
  if (layer !== 'facilities') {
    f('sx', '横向缩放', 1)
    f('sz', '纵向缩放', 1)
  }
  if (layer === 'buildings') {
    const b = e as Building
    f('height', '高度 m', b.h)
    f('levels', '楼层 · 0 未知', b.levels || 0)
    f('style', '立面', b.style || 'unknown', ['unknown', 'commercial', 'residential', 'historic', 'office'])
    f('tint', '材质色 HEX', b.color || '')
    f('shop', '主立面店招', b.shop || '')
    const node = document.createElement('label')
    node.className = 'btn'
    node.innerHTML = '替换模型 · GLB / glTF<input id="model" type="file" accept=".glb,.gltf">'
    parent.append(node)
    $('model').onchange = async () => {
      const file = $('model').files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const model = String(reader.result).replace(
            /^data:.*?;base64,/,
            'data:application/octet-stream;base64,',
          )
          checkModel(model)
          write({ layer, entity: { ...b, model } })
        } catch (e) {
          hint(e)
        }
      }
      reader.readAsDataURL(file)
    }
    if (b.model) f('clear', '移除替换模型', false)
  } else if (layer === 'roads') {
    const r = e as Road
    f('width', '路幅 m', r.w)
    f('lanes', '车道 · 0 自动', r.lanes || 0)
    f('side', '人行道宽 m', r.sidewalk ?? (r.w > 9 ? 3.7 : 1.8))
    f('one', '单向通行', r.one)
    f('walk', '仅步行', r.walk)
  } else f('kind', '设施类型', e.k, ['bus', 'metro', 'signal', 'shop', 'tree', 'barrier'])
  const button = document.createElement('button')
  button.id = 'apply'
  button.className = 'accent'
  button.textContent = '应用修改'
  parent.append(button)
  button.onclick = () => {
    const entity = structuredClone(e),
      a = (num('a') * Math.PI) / 180,
      cos = Math.cos(a),
      sin = Math.sin(a)
    entity.n = $('label').value
    entity.p = p.map(([u, v]) => {
      const dx = (u - x) * ($('sx') ? num('sx') : 1),
        dz = (v - z) * ($('sz') ? num('sz') : 1)
      return [+(num('x') + dx * cos - dz * sin).toFixed(3), +(num('z') + dx * sin + dz * cos).toFixed(3)]
    })
    if (layer === 'buildings')
      Object.assign(entity, {
        h: num('height'),
        levels: num('levels'),
        style: $('style').value,
        color: $('tint').value,
        shop: $('shop').value,
        measured: false,
        modelYaw: ((e as Building).modelYaw || 0) - num('a'),
        ...($('clear')?.checked ? { model: undefined } : {}),
      })
    else if (layer === 'roads')
      Object.assign(entity, {
        w: num('width'),
        lanes: num('lanes'),
        sidewalk: num('side'),
        one: $('one').checked,
        walk: $('walk').checked,
      })
    else Object.assign(entity, { k: $('kind').value, angle: ((e as Facility).angle || 0) - num('a') })
    write({ layer, entity })
  }
  if (changed.has(chosen)) {
    const reset = document.createElement('button')
    reset.textContent = '撤回此项'
    parent.append(reset)
    reset.onclick = () =>
      commit({
        ...draft,
        revision: draft.revision + 1,
        changes: draft.changes.filter((a) => key(a) !== chosen),
      })
  }
}
function hit(pt: Pt) {
  let score = Infinity
  for (const c of records) {
    if ($('filter').value && c.layer !== $('filter').value) continue
    const p = c.entity.p
    g.beginPath()
    for (const a of p) g.lineTo(...px(a))
    g.lineWidth = c.layer === 'roads' ? Math.max(9, (c.entity as Road).w * scale) : 7
    const [x, y] = px(pt)
    const value =
      c.layer === 'buildings'
        ? g.isPointInPath((x * canvas.width) / w, (y * canvas.height) / h)
          ? Math.abs(area(p))
          : Infinity
        : c.layer === 'roads'
          ? g.isPointInStroke((x * canvas.width) / w, (y * canvas.height) / h)
            ? 1
            : Infinity
          : dist(p[0], pt) * scale < 9
            ? 0
            : Infinity
    if (value < score) {
      score = value
      chosen = key(c)
    }
  }
  inspect()
  draw()
}
let drag: { x: number; y: number; sx: number; sz: number; i: number; edit?: Change } | undefined
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  const c = selected(),
    i = c?.entity.p.findIndex((a) => dist(px(a), [e.offsetX, e.offsetY]) < 8) ?? -1
  drag = { x: e.offsetX, y: e.offsetY, sx: cx, sz: cz, i, edit: i < 0 ? undefined : structuredClone(c) }
}
canvas.onpointermove = (e) => {
  if (!drag) return
  if (drag.edit) drag.edit.entity.p[drag.i] = point(e.offsetX, e.offsetY).map((n) => +n.toFixed(2)) as Pt
  else {
    cx = drag.sx + (drag.x - e.offsetX) / scale
    cz = drag.sz + (drag.y - e.offsetY) / scale
  }
  draw()
}
canvas.onpointerup = (e) => {
  if (!drag) return
  const d = drag
  drag = undefined
  if (d.edit) write(d.edit)
  else if (Math.hypot(d.x - e.offsetX, d.y - e.offsetY) < 4) hit(point(e.offsetX, e.offsetY))
}
canvas.onpointercancel = () => {
  drag = undefined
  draw()
}
function zoom(f: number, x = w / 2, y = h / 2) {
  const a = point(x, y)
  scale = clamp(scale * f, 0.23, 45)
  const b = point(x, y)
  cx += a[0] - b[0]
  cz += a[1] - b[1]
  draw()
}
canvas.onwheel = (e) => {
  e.preventDefault()
  zoom(e.deltaY < 0 ? 1.23 : 0.813, e.offsetX, e.offsetY)
}
$('plus').onclick = () => zoom(1.5)
$('minus').onclick = () => zoom(0.66)
$('compare').onchange = draw
for (const s of stops) $('stop').append(new Option(s.name))
$('stop').onchange = () => {
  ;[cx, cz] = stops[($('stop') as unknown as HTMLSelectElement).selectedIndex].p
  scale = 2
  draw()
}
$('undo').onclick = () => {
  const a = undo.pop()
  if (a) {
    redo.push(draft)
    commit(a, false)
  }
}
$('redo').onclick = () => {
  const a = redo.pop()
  if (a) {
    undo.push(draft)
    commit(a, false)
  }
}
for (const k of ['block', 'source', 'license'])
  $(k).onchange = () => commit({ ...draft, revision: draft.revision + 1, [k]: $(k).value })
$('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(validate(draft), null, 2)], { type: 'application/json' }),
  )
  a.download = draft.block + '-r' + draft.revision + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
$('import').onchange = async () => {
  try {
    const file = $('import').files?.[0]
    if (!file) return
    const d = validate(JSON.parse(await file.text()))
    chosen = d.changes.length ? key(d.changes[0]) : chosen
    commit(d)
  } catch (e) {
    hint(e)
  }
}
const id = () => -Date.now()
$('building').onclick = () =>
  write({
    layer: 'buildings',
    entity: {
      id: id(),
      n: '新增建筑',
      k: 'yes',
      h: 12,
      measured: false,
      p: [
        [cx - 8, cz - 6],
        [cx + 8, cz - 6],
        [cx + 8, cz + 6],
        [cx - 8, cz + 6],
      ],
    },
  })
$('road').onclick = () =>
  write({
    layer: 'roads',
    entity: {
      id: id(),
      n: '新增道路',
      k: 'residential',
      w: 7,
      walk: false,
      one: false,
      p: [
        [cx - 20, cz],
        [cx + 20, cz],
      ],
    },
  })
$('place').onclick = () =>
  write({ layer: 'facilities', entity: { id: id(), k: 'bus', n: '新增设施', p: [[cx, cz]] } })
const names = ['X 东', 'Y 高度', 'Z 南', '航向 °', '仰角 °', '垂直视野 °']
Object.entries(pose).forEach(([k, v], i) => field('pose', 'cam' + k, names[i], v))
$('locate').onclick = () => {
  $('camx').value = cx.toFixed(2)
  $('camz').value = cz.toFixed(2)
}
const urls: string[] = []
async function gallery() {
  const list: Photo[] = await photos((s) => s.getAll())
  $('gallery').replaceChildren()
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u))
  for (const p of list) {
    const a = document.createElement('a'),
      img = document.createElement('img')
    a.href = './?preview&compare=' + p.id
    a.textContent = p.name + ' · ' + p.credit + ' ↗'
    img.src = URL.createObjectURL(p.file)
    urls.push(img.src)
    a.append(img)
    const del = document.createElement('button')
    del.textContent = '移除本机副本'
    del.onclick = async () => {
      await photos((s) => s.delete(p.id))
      await gallery()
    }
    $('gallery').append(a, del)
  }
}
$('photo').onchange = async () => {
  try {
    const file = $('photo').files?.[0],
      credit = $('credit').value.trim()
    if (!file || !credit || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
      throw Error('请填写授权说明并选择 PNG、JPEG 或 WebP')
    const camera = Object.fromEntries(Object.keys(pose).map((k) => [k, num('cam' + k)])) as typeof pose
    if (camera.fov < 10 || camera.fov > 140 || Math.abs(camera.pitch) > 90) throw Error('机位参数超出范围')
    await photos((s) => s.add({ camera, credit, file, id: crypto.randomUUID(), name: file.name }))
    await gallery()
  } catch (e) {
    hint(e)
  }
}
void gallery().catch(hint)
try {
  const raw = localStorage.getItem(draftKey)
  if (raw) draft = validate(JSON.parse(raw))
} catch (e) {
  hint(e)
}
function resize() {
  w = canvas.clientWidth
  h = canvas.clientHeight
  canvas.width = w * devicePixelRatio
  canvas.height = h * devicePixelRatio
  draw()
}
new ResizeObserver(resize).observe(canvas)
resize()
refresh()
