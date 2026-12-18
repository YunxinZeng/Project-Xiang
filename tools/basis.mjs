// Optional offline build step. Use only the pinned Apache-2 Basis encoder.
import fs from 'node:fs'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const version = 'c9891ef68870d5e9e46b4ba73a9d7be960e2a019'
fs.mkdirSync('artifacts', { recursive: true })
for (const [ext, hash] of [
  ['js', '9244d4b6b277ab4f2b4a411e6b19e9e6fdf15a1df0b0da171c4b4b542019d888'],
  ['wasm', '360b23bb28f9fe08e7078dfaaed7a3eaef3966e659942bab7137d99fa5291cc5'],
]) {
  const path = 'artifacts/basis_encoder.' + (ext === 'js' ? 'cjs' : ext)
  const data = fs.existsSync(path)
    ? fs.readFileSync(path)
    : new Uint8Array(
        await (
          await fetch(
            'https://raw.githubusercontent.com/BinomialLLC/basis_universal/' +
              version +
              '/webgl/encoder/build/basis_encoder.' +
              ext,
          )
        ).arrayBuffer(),
      )
  assert.equal(createHash('sha256').update(data).digest('hex'), hash)
  fs.writeFileSync(path, data)
}
const env = await (await import('../artifacts/basis_encoder.cjs')).default()
env.initializeBasis()
const enc = new env.BasisEncoder()
const { data, info } = await sharp('public/grain.webp')
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
enc.setCreateKTX2File(true)
enc.setUASTC(true)
enc.setKTX2UASTCSupercompression(true)
enc.setMipGen(true)
enc.setMipSRGB(false)
enc.setKTX2AndBasisSRGBTransferFunc(false)
enc.setSliceSourceImage(0, data, info.width, info.height, false)
const output = new Uint8Array(data.length * 2)
const n = enc.encode(output)
enc.delete()
assert.ok(n > 0)
fs.writeFileSync('public/grain.ktx2', output.subarray(0, n))
console.log(n)
