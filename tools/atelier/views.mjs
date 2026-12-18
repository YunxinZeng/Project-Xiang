// Prepare square, scale-matched model inputs. These windows are specific to the supplied turnaround.
import sharp from 'sharp'
import fs from 'node:fs'
const dir = 'artifacts/atelier/ref/'
const path = process.argv[2] || dir + 'sheet.png'
const views = process.argv[3]
  ? JSON.parse(fs.readFileSync(process.argv[3]))
  : {
      front: [16, 566, 290, 1004],
      left: [586, 880, 724, 999],
      back: [890, 1448, 1161, 1000],
    }
for (const [label, [left, right, center, bottom]] of Object.entries(views)) {
  const width = right - left,
    height = bottom + 7
  const pix = await sharp(path).extract({ left, top: 0, width, height }).removeAlpha().raw().toBuffer()
  const count = width * height,
    bg = new Uint8Array(count),
    q = new Int32Array(count)
  let n = 0
  const accept = (i) => {
    if (i < 0 || i >= count || bg[i]) return
    const j = i * 3
    if (Math.max(Math.abs(pix[j] - 232), Math.abs(pix[j + 1] - 230), Math.abs(pix[j + 2] - 233)) > 8) return
    bg[i] = 1
    q[n++] = i
  }
  for (let i = 0; i < width; i++) {
    accept(i)
    accept(count - 1 - i)
  }
  for (let i = 0; i < n; i++) {
    const p = q[i]
    accept(p - 1)
    accept(p + 1)
    accept(p - width)
    accept(p + width)
  }
  const mask = await sharp(Buffer.from(bg.map((x) => (x ? 0 : 255))), { raw: { width, height, channels: 1 } })
    .blur(0.54)
    .greyscale()
    .raw()
    .toBuffer()
  const rgba = await sharp(pix, { raw: { width, height, channels: 3 } })
    .joinChannel(mask, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer()
  const file = dir + label + '.png'
  await sharp({ create: { width: 1120, height: 1120, channels: 4, background: '#00000000' } })
    .composite([{ input: rgba, left: 560 - center + left, top: 1050 - bottom }])
    .png()
    .toFile(file)
  await sharp(file)
    .flatten({ background: '#808080' })
    .resize(512)
    .toFile(dir + label + '-input.png')
}
