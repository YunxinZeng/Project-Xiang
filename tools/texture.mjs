import sharp from 'sharp'
const size = 1024,
  buf = Buffer.alloc(size * size * 3)
let seed = 732
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
const grids = [4, 8, 16, 32, 64, 128, 256, 512].map((n) => {
  const samples = Array.from({ length: n * n }, random)
  return (u, v) => {
    const x = u * n,
      y = v * n,
      i = Math.floor(x),
      j = Math.floor(y),
      p = x - i,
      q = y - j
    const get = (a, b) => samples[(a % n) + (b % n) * n]
    return (
      (get(i, j) * (1 - p) + get(i + 1, j) * p) * (1 - q) +
      (get(i, j + 1) * (1 - p) + get(i + 1, j + 1) * p) * q
    )
  }
})
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const vals = grids.map((f) => f(x / size, y / size)),
      i = (y * size + x) * 3
    buf[i] = Math.max(
      0,
      Math.min(255, 140 + 90 * (random() - 0.5) + 40 * (vals[2] + vals[6] - 1) + 65 * (vals[7] - 0.5)),
    )
    buf[i + 1] = 255 * vals.reduce((v, s, i) => v + s * [0.35, 0.24, 0.14, 0.1, 0.07, 0.05, 0.03, 0.02][i], 0)
    buf[i + 2] = 255 * (vals[3] * 0.5 + vals[5] * 0.3 + vals[7] * 0.2)
  }
await sharp(buf, { raw: { width: size, height: size, channels: 3 } })
  .webp({ quality: 95, smartSubsample: true })
  .toFile('public/grain.webp')
