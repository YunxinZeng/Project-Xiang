import { partition, stops } from '../src/geo/geo.ts'
import { route, lengthOf } from '../src/geo/navigation.ts'
import { apply } from '../src/geo/contributions.ts'
import fs from 'node:fs'
const read = (file) => JSON.parse(fs.readFileSync('public/' + file))
const { lines } = partition(apply(read('xiang.json'), read('content/district.json')))
const durations = [],
  lengths = []
for (let i = 0; i < 260; i++) {
  const start = performance.now()
  const path = route([-125.9 - (i % 100) * 0.024, -129 + (i % 100)], stops[i % 6].p, lines, i % 5 === 0)
  durations.push(performance.now() - start)
  lengths.push(Number(lengthOf(path).toFixed(5)))
}
durations.sort((a, b) => a - b)
console.log(
  JSON.stringify({
    count: durations.length,
    segments: lines.length,
    p50: durations[130],
    p95: durations[247],
    max: durations[259],
    lengths,
  }),
)
