import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { resolve, validate, profile } from '../../src/packs/schema.ts'
const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)))
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))
export function digest(b) {
  return createHash('sha256').update(b).digest('hex')
}
function guard(ok, message) {
  if (!ok) throw Error(message)
}
function inspect(a, b) {
  guard(b.length === a.bytes && digest(b) === a.sha256, '校验不匹配 ' + a.file)
  if (a.file.endsWith('.json')) profile(a.slot, JSON.parse(b.toString()))
  if (a.file.endsWith('.webp')) {
    guard(
      b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 16) === 'WEBPVP8 ',
      '仅接受静态 VP8 WebP',
    )
    const side = b.readUInt16LE(26) & 16383
    guard([2048, 4096].includes(side) && (b.readUInt16LE(28) & 16383) === side, '材质必须为 2K 或 4K 方图')
  }
  if (a.file.endsWith('.glb')) {
    guard(
      b.toString('ascii', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length,
      '需要 GLB2',
    )
    const g = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    guard(
      !g.buffers.some((x) => x.uri != null) &&
        !g.images.some((x) => x.uri != null) &&
        g.buffers.length === 1 &&
        g.images.length <= 12,
      '禁止外部资源',
    )
    guard(
      !g.extensionsUsed?.some((x) => x !== 'KHR_texture_basisu') &&
        g.nodes.length <= 300 &&
        g.meshes.length <= 24 &&
        g.materials.length <= 24,
      '模型超出契约',
    )
    const names = new Set(g.nodes.map((o) => o.name))
    const need = [
      'root',
      'head',
      'spine03',
      ...['L', 'R'].flatMap((s) =>
        [
          'upperarm01',
          'lowerarm01',
          'wrist',
          'upperleg01',
          'lowerleg01',
          'foot',
          'flap',
          'tail0',
          'tail1',
          'tail2',
          'tail3',
        ].map((k) => k + '_' + s),
      ),
    ]
    const jointNames = new Set(g.skins[0].joints.map((i) => g.nodes[i].name))
    guard(
      names.has('Resident') &&
        g.nodes.some((n) => n.name === 'Resident' && n.skin === 0 && n.mesh != null) &&
        need.every((k) => jointNames.has(k)) &&
        jointNames.size === 173,
      '需要 Xiang Humanoid 1',
    )
    guard(
      g.accessors.every((a) => Number.isSafeInteger(a.count) && a.count >= 0 && a.count <= 750000 && !a.sparse),
      '访问器无效',
    )
    guard(
      g.images.every(
        (i) => Number.isInteger(i.bufferView) && ['image/png', 'image/ktx2'].includes(i.mimeType),
      ) &&
        g.materials.every(
          (m) => m.pbrMetallicRoughness?.baseColorTexture && m.pbrMetallicRoughness?.metallicRoughnessTexture,
        ),
      '缺少人物材质',
    )
    guard(
      g.meshes.every((m) =>
        m.primitives.every((p) =>
          ['TEXCOORD_0', 'POSITION', 'NORMAL', 'COLOR_0', 'WEIGHTS_0', 'JOINTS_0'].every(
            (k) => k in p.attributes,
          ),
        ),
      ),
      '缺少网格属性',
    )
  }
}
export function manage(base, cmd, arg, staging = false) {
  const library = path.resolve(base, 'pack-library'),
    state = path.join(library, 'installed.json')
  const saved = fs.existsSync(state) ? read(state) : {}
  function remember(id, version) {
    if (staging) return
    fs.mkdirSync(library, { recursive: true })
    const temp = state + '.' + randomUUID() + '.pending'
    fs.writeFileSync(temp, JSON.stringify({ ...saved, [id]: version }, null, 2))
    fs.renameSync(temp, state)
  }
  const dir = path.resolve(base, 'dist/packs'),
    index = path.join(dir, 'index.json')
  fs.mkdirSync(dir, { recursive: true })
  const packs = fs.existsSync(index) ? (read(index) ?? []) : []
  guard(!fs.lstatSync(dir).isSymbolicLink(), '不支持链接目录')
  for (const p of packs) validate(p)
  function publish(next) {
    for (const p of next) resolve(next, [p.id])
    const temp = index + '.' + randomUUID() + '.tmp'
    fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' })
    fs.renameSync(temp, index)
  }
  function verify(folder, p) {
    for (const a of p.assets) {
      const file = path.join(folder, a.file)
      const st = fs.lstatSync(file)
      guard(st.isFile() && st.size === a.bytes, '文件或长度错误 ' + a.file)
      inspect(a, fs.readFileSync(file))
    }
  }
  if (cmd === 'list' || cmd === 'check') {
    for (const p of packs) {
      if (cmd === 'check') {
        resolve(packs, [p.id])
        const folder = path.join(dir, p.id, p.version)
        guard(
          JSON.stringify(read(path.join(folder, 'manifest.json'))) === JSON.stringify(p),
          '索引与清单不一致',
        )
        verify(folder, p)
      }
      console.log(p.id, p.version, p.title)
    }
    return
  }
  if (cmd === 'remove') {
    const old = packs.find((x) => x.id === arg)
    guard(old, '未安装')
    const dest = path.resolve(base, 'pack-archive', old.id + '-' + old.version + '-' + randomUUID())
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    publish(packs.filter((p) => p !== old))
    try {
      fs.renameSync(path.join(dir, old.id, old.version), dest)
    } catch (e) {
      publish(packs)
      throw e
    }
    remember(old.id, null)
    console.log('已卸载，可从此目录恢复', dest)
    return dest
  }
  guard(cmd === 'install' && arg, 'list | check | install <folder> | remove <id>')
  const src = path.resolve(arg)
  const p = validate(read(path.join(src, 'manifest.json')))
  verify(src, p)
  const next = [...packs.filter((v) => v.id !== p.id), p]
  for (const v of next) resolve(next, [v.id])
  const target = path.join(dir, p.id, p.version)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  guard(!fs.lstatSync(path.dirname(target)).isSymbolicLink(), '拒绝重定向')
  if (!fs.existsSync(target)) {
    const tmp = target + '.' + randomUUID() + '.pending'
    fs.mkdirSync(tmp)
    for (const a of p.assets)
      fs.copyFileSync(path.join(src, a.file), path.join(tmp, a.file), fs.constants.COPYFILE_EXCL)
    fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify(p, null, 2))
    verify(tmp, p)
    fs.renameSync(tmp, target)
  } else {
    guard(
      JSON.stringify(read(path.join(target, 'manifest.json'))) === JSON.stringify(p),
      '同版本禁止覆盖，请提升版本',
    )
    verify(target, p)
  }
  function retain(entry, folder) {
    const store = path.join(library, entry.id, entry.version)
    if (!fs.existsSync(store)) fs.cpSync(folder, store, { recursive: true, force: false, errorOnExist: true })
    guard(
      JSON.stringify(read(path.join(store, 'manifest.json'))) === JSON.stringify(entry),
      '离线库已有该版本的其他清单',
    )
    verify(store, entry)
  }
  if (!staging) {
    const prev = packs.find((v) => v.id === p.id && v.version !== p.version)
    if (prev) retain(prev, path.join(dir, prev.id, prev.version))
    retain(p, target)
    remember(p.id, p.version)
  }
  publish(next)
  console.log('已安装', p.id, p.version)
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  manage(root, ...process.argv.slice(2))
