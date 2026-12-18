import { shoes } from './sole'
import { buses, settings } from '../platform/runtime'
import { clamp, type Pt } from '../geo/geo'
type Bus = (typeof buses)[number]
export function createMixer() {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const limiter = ctx.createDynamicsCompressor()
  const meter = ctx.createAnalyser()
  // Bring quiet layers above mobile speaker roll-off before limiting.
  const presence = ctx.createBiquadFilter()
  presence.type = 'peaking'
  presence.frequency.value = 640
  presence.Q.value = 0.6
  presence.gain.value = 4
  const trim = ctx.createGain()
  trim.gain.value = 2.45
  trim.connect(presence).connect(limiter)
  limiter.threshold.value = -12
  limiter.knee.value = 12
  limiter.ratio.value = 6
  meter.fftSize = 512
  const sample = new Float32Array(new ArrayBuffer(512 * 4))
  const out = {} as Record<Bus, GainNode>

  limiter.connect(meter)
  meter.connect(ctx.destination)
  for (const k of buses) {
    out[k] = ctx.createGain()
    out[k].connect(k === 'master' ? trim : out.master)
    out[k].gain.value = settings[k]
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  function voice(bus: Bus, wave: OscillatorType | 'noise', hz: number, destination: AudioNode = out[bus]) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(destination)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = wave === 'noise' ? hz : 900
    filter.connect(gain)
    const osc = ctx.createOscillator()
    if (wave === 'noise') {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.connect(filter)
      source.start(0, Math.random() * 2)
    } else {
      osc.type = wave
      osc.frequency.value = hz
      osc.connect(filter)
      osc.start()
    }
    return (level: number, f = hz, cut = 1000) => {
      const t = ctx.currentTime
      gain.gain.setTargetAtTime(level, t, 0.058)
      if (wave !== 'noise') osc.frequency.setTargetAtTime(f, t, 0.037)
      filter.frequency.setTargetAtTime(wave === 'noise' ? f : cut, t, 0.035)
    }
  }
  function burst(
    bus: Bus,
    wave: OscillatorType | 'noise',
    hz: number,
    level: number,
    duration: number,
    end = hz,
    delay = 0,
  ) {
    const g = ctx.createGain(),
      now = ctx.currentTime + delay
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(level, now + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    g.connect(out[bus])
    let node: AudioScheduledSourceNode
    if (wave === 'noise') {
      const n = ctx.createBufferSource()
      n.buffer = noise
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = hz
      f.Q.value = 0.63
      n.connect(f)
      f.connect(g)
      node = n
    } else {
      const o = ctx.createOscillator()
      o.type = wave
      o.frequency.setValueAtTime(hz, now)
      o.frequency.exponentialRampToValueAtTime(end, now + duration)
      o.connect(g)
      node = o
    }
    node.start(now)
    node.stop(now + duration + 0.03)
    node.onended = () => {
      node.disconnect()
      g.disconnect()
    }
  }
  const motor = voice('vehicle', 'sawtooth', 58),
    bass = voice('vehicle', 'sine', 30),
    valve = voice('vehicle', 'triangle', 100),
    intake = voice('vehicle', 'triangle', 340),
    wheels = voice('vehicle', 'noise', 900),
    skid = voice('vehicle', 'noise', 3000),
    brake = voice('vehicle', 'sine', 790),
    horn = voice('vehicle', 'square', 375),
    horn2 = voice('vehicle', 'triangle', 470),
    rain = voice('ambient', 'noise', 6200),
    wind = voice('ambient', 'noise', 460),
    city = voice('ambient', 'noise', 185)
  const nearby = Array.from({ length: 4 }, () => {
    const pan = ctx.createPanner()
    pan.distanceModel = 'inverse'
    pan.refDistance = 5
    pan.maxDistance = 110
    pan.rolloffFactor = 1.25
    pan.connect(out.ambient)
    return { pan, drive: voice('ambient', 'triangle', 75, pan), air: voice('ambient', 'noise', 350, pan) }
  })
  const contacts = shoes(ctx, out.steps)
  let gear = 0,
    note = 0,
    lastTone = 0,
    lastThunder = -30,
    lastCrash = -1
  function apply() {
    for (const k of buses) out[k].gain.setTargetAtTime(clamp(settings[k]), ctx.currentTime, 0.025)
  }
  function update(
    stride: import('../physics/gait').Gait,
    speed: number,
    turn: number,
    load: number,
    braking: boolean,
    honk: boolean,
    walking: boolean,
    fly: boolean,
    rainfall: number,
    impact: number,
    focus: Pt,
    angle: number,
    cars: { p: Pt; v: number; live: boolean }[],
    bike = false,
  ) {
    const t = ctx.currentTime,
      v = Math.abs(speed),
      on = walking || fly || bike ? 0 : 1,
      ratio = Math.min(5, Math.floor((v * 3.6) / 26))
    const rpm = 850 + (v * 3.6 - ratio * 26) * 146 + Math.abs(load) * 480
    const f = rpm / 30
    if (gear !== ratio && on) {
      burst('vehicle', 'noise', 490, 0.18, 0.145)
      burst('vehicle', 'sine', 116, 0.11, 0.17, 42)
    }
    gear = ratio
    const amp = on * (0.044 + 0.044 * Math.abs(load) + (0.015 * v) / 30)
    motor(amp, f, 250 + rpm * 0.15)
    bass(amp * 1.7, f * 0.51)
    valve(amp * 0.8, f * 4.02)
    intake(amp * (0.48 + Math.abs(load) * 0.16), Math.min(1200, f * 10.1), 1400)
    wheels((bike ? 0.44 : on) * 0.1 * clamp(v / 17), 360 + rainfall * 1200)
    skid(on * clamp(v / 15) * (0.14 * Math.abs(turn) + (braking ? 0.23 : 0)), 2300)
    brake(braking && v > 2 ? 0.012 * on : 0, 580 + v * 15)
    horn(honk ? 0.095 * on : 0)
    horn2(honk ? (bike ? 0.032 : 0.13 * on) : 0, bike ? 640 : 470)
    if (impact > 1 && t - lastCrash > 0.21) {
      lastCrash = t
      burst('vehicle', 'noise', 860, 0.45, 0.29)
      burst('vehicle', 'sine', 92, 0.33, 0.4, 23)
    }
    rain(rainfall * 0.166, 5600)
    wind(0.025 + clamp(v / 31) * 0.12, 410 + v * 10)
    city(0.14, 217)
    if (rainfall > 0.68 && t - lastThunder > 18) {
      lastThunder = t
      burst('ambient', 'noise', 88, 1.28, 2.8)
      burst('ambient', 'noise', 135, 0.69, 1.89, 135, 0.32)
    }
    contacts(stride, walking && !fly, rainfall)
    if (settings.station && t - lastTone > (settings.station === 2 ? 0.76 : 1.48)) {
      lastTone = t
      const root = (
        settings.station === 2
          ? [261.63, 329.63, 392, 493.88, 440, 392, 293.66, 329.63]
          : [146.83, 220, 293.66, 329.63, 246.94, 220, 196, 164.81]
      )[note++ % 8]
      burst('music', 'sine', root, 0.18, 3)
      burst('music', 'sine', root * 1.5, 0.09, 2.45, root * 1.5, 0.24)
    }
    const close = cars
      .filter((c) => c.live)
      .map((c) => ({ car: c, x: c.p[0] - focus[0], z: c.p[1] - focus[1] }))
      .sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z)
    for (const [i, p] of nearby.entries()) {
      const a = close[i]
      if (!a) {
        p.drive(0)
        p.air(0)
        continue
      }
      const s = Math.sin(angle),
        c = Math.cos(angle)
      p.pan.positionX.setTargetAtTime(a.x * c + a.z * s, t, 0.065)
      p.pan.positionZ.setTargetAtTime(a.z * c - a.x * s, t, 0.065)
      p.drive(0.06, 63 + a.car.v * 4)
      p.air(0.06 + a.car.v * 0.004, 590)
    }
  }
  let requested = false
  const resume = () => {
    if (!requested) {
      // Prime the output in the gesture, even when the first shader compilation blocks the frame loop.
      const pulse = ctx.createBufferSource()
      pulse.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      pulse.connect(trim)
      pulse.onended = () => pulse.disconnect()
      pulse.start()
    }
    requested = true
    if (ctx.state !== 'running') void ctx.resume().catch((e) => window.xiangErrors.push(String(e)))
  }
  ctx.onstatechange = () => {
    if (requested && !document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') resume()
  }
  return {
    ctx,
    startEngine() {
      motor(0.044, 850 / 30, 380)
      valve(0.035, 114)
      intake(0.021, 286, 1400)
    },
    test() {
      resume()
      for (const [i, hz] of [440, 660, 880].entries()) burst('effects', 'sine', hz, 0.22, 0.42, hz, i * 0.24)
    },
    update,
    apply,
    click: () => burst('effects', 'sine', 530, 0.103, 0.111, 940),
    read() {
      meter.getFloatTimeDomainData(sample)
      return Math.sqrt(sample.reduce((n, x) => n + x * x, 0) / sample.length)
    },
    pause() {
      requested = false
      void ctx.suspend().catch((e) => window.xiangErrors.push(String(e)))
    },
    resume,
  }
}
export type Mixer = ReturnType<typeof createMixer>
