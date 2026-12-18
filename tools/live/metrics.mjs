// Read raw logs only. Stats are for distinct incoming game frames, not every Present call.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const root = process.argv[2] || 'artifacts/rtx/live'
const lines = (name) => readFileSync(join(root, name), 'utf8').trim().split(/\r?\n/)
function csv(name) {
  const [header, ...data] = lines(name)
  const cols = header.split(',')
  return data.map((line) => {
    const vals = line.split(',').map(Number)
    if (vals.length !== cols.length || !vals.every(Number.isFinite)) throw Error(name + ' invalid row')
    return Object.fromEntries(cols.map((col, i) => [col, vals[i]]))
  })
}
const frames = csv('timing.csv')
const display = existsSync(join(root, 'display.csv')) ? csv('display.csv') : []
// A driver report can occur in several 64-entry windows. Match by Streamline token.
const latency = new Map((existsSync(join(root, 'latency.csv')) ? csv('latency.csv') : []).map((r) => [r.id, r]))
const log = lines('acceptance.log')
const q = (list, p) => {
  const a = [...list].sort((a, b) => a - b)
  const at = (a.length - 1) * p,
    k = Math.floor(at)
  return a[k] + (a[Math.ceil(at)] - a[k]) * (at - k)
}
function measure(label, from, to) {
  const rows = frames.filter((f) => f.frame > from && f.frame <= to)
  if (!rows.length || rows.length !== to - from) throw Error('Noncontiguous frame log')
  const dt = rows.map((f) => f.intervalMs)
  const seconds = dt.reduce((a, b) => a + b, 0) / 1000
  const result = {
    label,
    first: from + 1,
    last: to,
    frames: rows.length,
    seconds,
    processedFps: rows.length / seconds,
    mode: [...new Set(rows.map((f) => f.mode))],
    traceModes: [...new Set(rows.map((f) => f.rays ?? null))],
    rebuiltFrames: rows.filter((f) => f.rr).length,
    generatedFrames: rows.filter((f) => f.generated).length,
    reflexFrames: rows.filter((f) => f.reflex).length,
    neuralFrames: rows.filter((f) => f.neural).length,
    resets: rows.filter((f) => f.reset).length,
    skips: rows.filter((f, i) => i > 0 && (rows[i - 1].id + 1) % 256 !== f.id).length,
    intervalMs: {
      median: q(dt, 0.5),
      p95: q(dt, 0.95),
      p99: q(dt, 0.99),
      max: Math.max(...dt),
      over50: dt.filter((t) => t > 50).length,
    },
    nativeGpuMedianMs: {
      ray: rows.some((f) => f.rays)
        ? q(
            rows.filter((f) => f.rays).map((f) => f.rayMs),
            0.5,
          )
        : null,
      fgWithHud: rows.some((f) => f.generated)
        ? q(
            rows.filter((f) => f.generated).map((f) => f.fgMs),
            0.5,
          )
        : null,
      [rows.every((f) => f.rr) ? 'rayReconstruction' : 'sceneReconstruction']: q(
        rows.map((f) => f.srMs),
        0.5,
      ),
      nr: rows.every((f) => f.neural)
        ? q(
            rows.map((f) => f.nrMs),
            0.5,
          )
        : null,
      passes: q(
        rows.map((f) => f.passesMs),
        0.5,
      ),
    },
    nativeLocalMiBMax: Math.max(...rows.map((f) => f.processMiB)),
  }
  const reports = rows
    .map((r) => latency.get(r.reflexId))
    .filter((r) => r && r.gpuEnd >= r.simStart && r.simStart > 0)
  if (reports.length) {
    const sampled = reports.filter((r) => r.input > 0 && r.gpuEnd >= r.input)
    result.reflexReport = {
      matched: reports.length,
      simulationToGpuEndMs: q(
        reports.map((r) => (r.gpuEnd - r.simStart) / 1000),
        0.5,
      ),
      simulationToGpuEndP95Ms: q(
        reports.map((r) => (r.gpuEnd - r.simStart) / 1000),
        0.95,
      ),
      inputSamples: sampled.length,
      inputToGpuEndMs: sampled.length
        ? q(
            sampled.map((r) => (r.gpuEnd - r.input) / 1000),
            0.5,
          )
        : null,
    }
  }
  const samples = display.filter((f) => f.frame > from && f.frame <= to)
  if (samples.length) {
    const a = samples[0],
      b = samples.at(-1)
    const valid =
      samples.every(
        (f, i) =>
          f.statsResult === 0 &&
          f.submitResult === 0 &&
          f.syncQpc > 0 &&
          (!i || (samples[i - 1].presented <= f.presented && samples[i - 1].syncQpc <= f.syncQpc)),
      ) &&
      b.syncQpc > a.syncQpc &&
      b.presented > a.presented
    result.dxgi = { valid, samples: samples.length, repeat: samples.filter((r) => r.repeat).length }
    // Keep the strict full-trace verdict even if the driver returned two IDs for
    // one QPC sample. Also expose the submission rate and valid continuous spans.
    const submitted = b.lastSubmit - a.lastSubmit
    if (samples.every((s, i) => s.submitResult === 0 && (!i || s.lastSubmit >= samples[i - 1].lastSubmit))) {
      result.dxgi.submitted = submitted
      result.dxgi.submitHz = submitted / ((dt.reduce((sum, t) => sum + t, 0) - dt[0]) / 1000)
    }
    if (!valid) {
      const spans = []
      let first = null,
        prev = null
      const end = () => {
        if (first && prev && prev.syncQpc - first.syncQpc > first.qpcHz && prev.presented > first.presented) {
          const duration = (prev.syncQpc - first.syncQpc) / first.qpcHz
          spans.push({
            from: first.frame,
            to: prev.frame,
            seconds: duration,
            presentCountHz: (prev.presented - first.presented) / duration,
          })
        }
        first = prev = null
      }
      const discontinuities = []
      for (const r of samples) {
        const broken = r.statsResult !== 0 || r.submitResult !== 0 || r.syncQpc <= 0
        if (broken || (prev && (r.presented < prev.presented || r.syncQpc < prev.syncQpc))) {
          discontinuities.push(r.frame)
          end()
          continue
        }
        first ??= r
        prev = r
      }
      end()
      Object.assign(result.dxgi, { discontinuities, spans })
    }
    if (valid) {
      const duration = (b.syncQpc - a.syncQpc) / a.qpcHz
      Object.assign(result.dxgi, {
        seconds: duration,
        submitted: b.lastSubmit - a.lastSubmit,
        presentCountDelta: b.presented - a.presented,
        presentCountHz: (b.presented - a.presented) / duration,
        refreshHz: (b.refresh - a.refresh) / duration,
        observedDistinctPresentIds: new Set(samples.map((f) => f.presented)).size,
      })
    }
  }
  return result
}
const results = []
for (const tag of ['bench', 'sample']) {
  let start = null
  for (const line of log) {
    if (line.startsWith(tag + 'Start ')) start = JSON.parse(line.slice(tag.length + 6))
    if (line.startsWith(tag + 'End ') && start !== null) {
      results.push(measure(start.name ?? tag, start.frame, JSON.parse(line.slice(tag.length + 4)).frame))
      start = null
    }
  }
}
if (!log.some((s) => s.startsWith('PASS ')) || !results.length) throw Error('No completed benchmark')
console.log(JSON.stringify({ results }, null, 2))
