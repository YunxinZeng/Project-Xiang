import fs from 'node:fs'
import sharp from 'sharp'
const a = 'artifacts/atelier/',
  dark = '#131a29',
  pad = 18
const ids = JSON.parse(fs.readFileSync('public/content/avatars.json')).map((x) => x.id)
const text = (title, w, h, size = 26) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="9" y="${Math.round(h * 0.68)}" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="600" fill="#dbebff">${title}</text></svg>`,
  )
async function sheet(file, title, frames, w, h, n) {
  const width = pad + (w + pad) * n,
    height = 85 + Math.ceil(frames.length / n) * (h + 64)
  const items = [{ left: pad, top: 0, input: text(title, width - pad, 78, 31) }]
  for (const [i, [path, label]] of frames.entries()) {
    const ref = path.startsWith('ref/'),
      left = pad + (i % n) * (w + pad),
      top = 76 + Math.floor(i / n) * (h + 64)
    let src = sharp(a + path)
    if (ref)
      src = src.extract({ left: 241, top: 28, width: 638, height: 1064 }).flatten({ background: '#e8e6eb' })
    items.push(
      { left, top, input: await src.resize(w, h, { fit: 'contain', background: dark }).png().toBuffer() },
      { left, top: top + h, input: text(label, w, 46, 21) },
    )
  }
  await sharp({ create: { width, height, channels: 3, background: dark } })
    .composite(items)
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toFile(a + file + '.jpg')
}
const pc = (x) => 'studio/cs10/pc-' + x + '.png'
await sheet(
  'turnaround',
  'PROJECT XIANG    /    CS10     +     TURNAROUND     /     BLENDER CYCLES',
  ['front', 'side', 'back'].flatMap((x) => [
    ['ref/' + (x === 'side' ? 'left' : x) + '.png', 'Design    /    ' + x],
    [pc(x), 'Model    /    ' + x],
  ]),
  385,
  646,
  6,
)
await sheet(
  'residents',
  'PROJECT XIANG    /    RESIDENTS     +     PC     /     BLENDER CYCLES',
  ids.map((id) => ['studio/' + id + '/pc-front.png', id.toUpperCase()]),
  366,
  615,
  5,
)
await sheet(
  'close',
  'CS10     /     MODEL DETAIL     +     BLENDER CYCLES',
  ['angle', 'face', 'hair', 'costume', 'hand', 'boots'].map((x) => [pc(x), x.toUpperCase()]),
  586,
  620,
  3,
)
await sheet(
  'lights',
  'PROJECT XIANG    /    WINDOWS    +    WEBGPU     /     GAME CAPTURES',
  ['selfie', 'sunset', 'rain', 'night', 'enter', 'npc'].map((x) => ['gpu-pc/' + x + '.jpg', x.toUpperCase()]),
  840,
  473,
  2,
)
await sheet(
  'compare',
  'WINDOWS    /    SAME MACHINE     +     TWO LODs     /     NOT A MOBILE DEVICE TEST',
  ['portrait', 'selfie', 'day'].flatMap((x) => [
    ['gpu-pc/' + x + '.jpg', 'PC    /    WebGPU    +    4K atlas'],
    ['gl-mobile/' + x + '.jpg', 'Compact    /    WebGL 2    +    1K atlas'],
  ]),
  864,
  486,
  2,
)
