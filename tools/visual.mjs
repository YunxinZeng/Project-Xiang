import sharp from 'sharp'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const report = {}
for (const shot of ['street', 'rain', 'towers', 'pozi', 'touch', 'gpu-home']) {
  const pixels = async (file) => sharp(file).resize(80, 45, { fit: 'fill' }).removeAlpha().raw().toBuffer()
  const [a, b] = await Promise.all([
    pixels('docs/phase2/' + shot + '.jpg'),
    pixels('artifacts/' + shot + '.png'),
  ])
  const error = b.reduce((s, n, i) => s + Math.abs(n - a[i]), 0) / b.length
  report[shot] = +error.toFixed(3)
}
console.log(report)
fs.writeFileSync('artifacts/visual.json', JSON.stringify(report, null, 2))
assert.ok(Math.max(...Object.values(report)) < 25, 'visual regression · inspect captures')
