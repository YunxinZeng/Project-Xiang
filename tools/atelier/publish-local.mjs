// Stage only local game assets, never contact a release service.
import fs from 'node:fs'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const base = 'artifacts/atelier/'
const catalog = JSON.parse(fs.readFileSync('public/content/avatars.json'))
const dest = 'public/people/'
fs.mkdirSync(dest + 'lod', { recursive: true })
const output = base + 'generated/base1024.ktx2'
if (
  !fs.existsSync(output) ||
  fs.statSync(output).mtimeMs < fs.statSync(base + 'generated/base1024.png').mtimeMs
) {
  for (const [ext, hash] of [
    ['cjs', '9244d4b6b277ab4f2b4a411e6b19e9e6fdf15a1df0b0da171c4b4b542019d888'],
    ['wasm', '360b23bb28f9fe08e7078dfaaed7a3eaef3966e659942bab7137d99fa5291cc5'],
  ]) {
    assert.equal(
      createHash('sha256')
        .update(fs.readFileSync('artifacts/basis_encoder.' + ext))
        .digest('hex'),
      hash,
    )
  }
  const basis = await (await import('../../artifacts/basis_encoder.cjs')).default()
  basis.initializeBasis()
  const e = new basis.BasisEncoder()
  const { data, info } = await sharp(base + 'generated/base1024.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  e.setCreateKTX2File(true)
  e.setUASTC(true)
  e.setKTX2UASTCSupercompression(true)
  e.setMipGen(true)
  e.setMipSRGB(true)
  e.setKTX2AndBasisSRGBTransferFunc(true)
  e.setSliceSourceImage(0, data, info.width, info.height, false)
  const o = new Uint8Array(data.length * 2)
  const n = e.encode(o)
  e.delete()
  assert(n > 0)
  fs.writeFileSync(output, o.subarray(0, n))
}
const ktx = fs.readFileSync(output)
function optimize(buf) {
  const end = 20 + buf.readUInt32LE(12),
    g = JSON.parse(buf.toString('utf8', 20, end))
  const img = g.images[0],
    blocks = []
  let offset = 0
  for (const [i, b] of g.bufferViews.entries()) {
    const start = end + 8 + (b.byteOffset || 0)
    const bytes = img.bufferView === i ? ktx : buf.subarray(start, start + b.byteLength)
    b.byteOffset = offset
    b.byteLength = bytes.length
    const pad = (4 - (bytes.length % 4)) % 4
    blocks.push(bytes, Buffer.alloc(pad))
    offset += bytes.length + pad
  }
  img.mimeType = 'image/ktx2'
  g.textures[0] = { extensions: { KHR_texture_basisu: { source: 0 } } }
  g.extensionsUsed = ['KHR_texture_basisu']
  g.extensionsRequired = ['KHR_texture_basisu']
  g.buffers[0].byteLength = offset
  const j = Buffer.from(JSON.stringify(g))
  const header = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)])
  return Buffer.concat([
    Buffer.from(
      new Uint32Array([0x46546c67, 2, 28 + header.length + offset, header.length, 0x4e4f534a]).buffer,
    ),
    header,
    Buffer.from(new Uint32Array([offset, 0x004e4942]).buffer),
    ...blocks,
  ])
}
for (const { id } of catalog) {
  if (process.argv.length > 2 && !process.argv.includes(id)) continue
  const file = id + '.glb'
  const data = fs.readFileSync(base + 'mobile/' + file)
  const packed = optimize(data)
  assert.equal(packed.length, packed.readUInt32LE(8))
  fs.writeFileSync(dest + 'lod/' + file, packed)
  fs.copyFileSync(base + 'pc/' + file, dest + file)
  const preview = base + 'studio/' + id + '/pc-face.png'
  if (fs.existsSync(preview))
    await sharp(preview)
      .resize(288, 288)
      .webp({ quality: 92 })
      .toFile(dest + id + '.webp')
  console.log(id, packed.length)
}
