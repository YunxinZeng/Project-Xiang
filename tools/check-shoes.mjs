import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'
import { gait } from '../src/physics/gait.ts'
import { sole, shoes } from '../src/audio/sole.ts'
const dir = 'artifacts/shoes'
fs.mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  for (const old of [true, false]) {
    const path = 'src/audio/mixer.ts',
      src = old
        ? execFileSync('git', ['show', 'f083d9d:' + path], { encoding: 'utf8' })
        : fs.readFileSync(path, 'utf8')
    const code = stripTypeScriptTypes(
      src
        .replace(/^import .*$/gm, '')
        .replace('export function', 'function')
        .replace('export type', 'type'),
    )
    const result = await page.evaluate(
      async ([code, old]) => {
        window.out = undefined
        const rate = 24000
        const ctx = new OfflineAudioContext(1, rate * 8, rate)
        const run = Function(
          'AudioContext',
          'settings',
          'buses',
          'clamp',
          code + ';return [createMixer(),gait()]',
        )
        const settings = {
          master: 0.82,
          vehicle: 0,
          ambient: 0,
          music: 0,
          effects: 0.64,
          ...(old ? {} : { steps: 0.55 }),
        }
        const [m, s] = run(
          function () {
            return ctx
          },
          settings,
          Object.keys(settings),
          (x) => x,
        )
        const times = []
        for (let i = 0; i < 8 * 60; i++) {
          if (i > 0)
            await new Promise((resolve) => {
              ctx.suspend(i / 60).then(resolve)
              if (i === 1)
                ctx.startRendering().then((buf) => {
                  window.out = buf
                })
              else ctx.resume()
            })
          const speed = i < 198 ? 2.32 : i >= 240 && i < 450 ? 5.9 : 0
          const n = s.serial
          s.advance(1 / 60, speed / 60, false, false)
          if (n !== s.serial) times.push(i / 60)
          m.update(old ? 1 / 60 : s, speed, 0, 0, false, false, true, false, 0, 0, [0, 0], 0, [])
        }
        await ctx.resume()
        while (!window.out) await new Promise((r) => setTimeout(r, 1))
        const data = window.out.getChannelData(0)
        return { times, data: Array.from(data, (x) => Math.round(x * 32767)) }
      },
      [shoes.toString() + ';' + sole.toString() + ';' + gait.toString() + ';' + code, old],
    )
    const arr = Int16Array.from(result.data)
    const wav = Buffer.alloc(44 + arr.byteLength)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(24000, 24)
    wav.writeUInt32LE(48000, 28)
    wav.writeUInt16LE(2, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(arr.byteLength, 40)
    Buffer.from(arr.buffer).copy(wav, 44)
    fs.writeFileSync(dir + '/' + (old ? 'old' : 'new') + '.wav', wav)
    console.log({
      old,
      events: old ? undefined : result.times.length,
      peak: Math.max(...arr.slice(96000).map(Math.abs)) / 32767,
    })
  }
} finally {
  await browser.close()
}
