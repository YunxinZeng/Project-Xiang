// Consume only the opt-in device log copied out of this game's own container.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [file, output] = process.argv.slice(2)
assert.ok(file, 'node tools/ios-report.mjs samples.jsonl [summary.json]')
const samples = fs
  .readFileSync(file, 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((s) => JSON.parse(s))
assert.ok(samples.length > 1)
const frames = (rows) => rows.flatMap((r) => r.frames).filter((n) => Number.isFinite(n) && n > 0)
const sum = (a) => a.reduce((n, x) => n + x, 0)
const bounds = (a) => [Math.min(...a), Math.max(...a)]
function summarize(rows) {
  const sorted = frames(rows).sort((a, b) => b - a)
  if (!sorted.length) return null
  const worst = sorted.slice(0, Math.ceil(sorted.length / 100))
  const seconds = sum(sorted) / 1000
  return {
    samples: rows.length,
    seconds,
    frameCount: sorted.length,
    fps: sorted.length / seconds,
    low1: (1000 * worst.length) / sum(worst),
    p95ms: sorted[Math.floor(sorted.length * 0.05)],
    cpuMedian: rows.map((r) => r.stats.cpuMs).sort((a, b) => a - b)[Math.floor(rows.length / 2)],
    resolutions: [...new Set(rows.map((r) => r.texture.buffer.join('x')))],
    speedRange: bounds(rows.map((r) => r.speed)),
    zRange: bounds(rows.map((r) => r.z)),
    thermalStates: [...new Set(rows.map((r) => r.thermal))],
    audioRunning: rows.filter((r) => r.audio === 'running').length,
    mixRange: bounds(rows.map((r) => r.mix || 0)),
    routes: [...new Set(rows.flatMap((r) => r.outputs))],
  }
}
const play = samples.filter((r) => r.page === 'play' && r.stats)
const continuous = play.filter((r) => samples[samples.indexOf(r) - 1]?.page === 'play')
const moving = continuous.filter((r) => Math.abs(r.speed) > 1 && r.mode === '驾驶')
const stopped = continuous.filter((r) => Math.abs(r.speed) < 0.02 && r.mode === '驾驶')
const result = {
  elapsedMs: samples.at(-1).ms,
  samples: samples.length,
  trustedTouchDown: samples.at(-1).touches,
  backends: [...new Set(play.map((r) => r.stats.backend))],
  texture: play[0]?.texture,
  errors: [...new Set(samples.flatMap((r) => r.errors ?? []))],
  // Exclude intervals spanning the transition into gameplay. Speed is sampled once per interval.
  play: summarize(continuous),
  driving: summarize(moving),
  stationary: summarize(stopped),
}
const json = JSON.stringify(result, null, 2)
if (output) fs.writeFileSync(output, json + '\n')
console.log(json)
assert.ok(
  result.trustedTouchDown > 0 && result.driving?.frameCount > 0,
  'Need actual touch and movement evidence',
)
assert.deepEqual(result.errors, [])
