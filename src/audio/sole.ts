// Original soft-soled shoe foley. Bake once at mixer creation, no per-frame DSP.
// Damped heel pressure, sole compression, trailing fabric or thin surface water.
export function sole(rate: number, variant: number, wet: boolean) {
  let seed = (variant + 14) * 173123
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const size = Math.round(0.224 * rate),
    pcm = new Float32Array(size)
  const smooth = (hz: number) => {
    let a = 0,
      b = 0
    const mix = 1 - Math.exp((-2 * Math.PI * hz) / rate)
    return (n: number) => {
      a += (n - a) * mix
      b += (a - b) * mix
      return b
    }
  }
  const pressure = smooth(175 + sample() * 30),
    sole = smooth(510 + sample() * 67),
    cloth = smooth(wet ? 1390 : 990),
    hipass = smooth(70)
  const delay = 0.033 + 0.007 * sample(),
    release = 0.042 + 0.006 * sample()
  let peak = 0
  function shape(t: number, r: number, d: number) {
    if (t <= 0) return 0
    return (1 - Math.exp(-t / r)) ** 2 * Math.exp(-t / d)
  }
  for (let i = 0; i < size; i++) {
    const t = i / rate,
      n = sample()
    const low = pressure(n),
      mid = sole(n),
      high = cloth(n)
    const impact = low * shape(t, 0.006, release) * 2.1
    const roll = (mid - low) * (0.27 * shape(t, 0.003, 0.016) + 0.52 * shape(t - delay, 0.009, 0.029))
    const brush = (high - mid) * (wet ? 0.15 : 0.068) * shape(t - delay - 0.012, 0.014, 0.04)
    const s = impact + roll + brush
    pcm[i] = (s - hipass(s)) * Math.min(1, (size - i - 1) / (0.034 * rate))
    peak = Math.max(peak, Math.abs(pcm[i]))
  }
  for (let i = 0; i < size; i++) pcm[i] /= peak
  return pcm
}
export function shoes(ctx: AudioContext, out: AudioNode) {
  const samples = Array.from({ length: 16 }, (_, i) => {
    const pcm = sole(ctx.sampleRate, i % 8, i >= 8),
      buf = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
    buf.copyToChannel(pcm, 0)
    return buf
  })
  let last = 0,
    when = -1,
    index = 0
  return (stride: import('../physics/gait').Gait, active: boolean, wet: number) => {
    if (stride.serial === last) return
    last = stride.serial
    if (!active || ctx.currentTime - when < 0.17) return
    when = ctx.currentTime
    const strength = stride.intensity,
      step = ctx.createBufferSource(),
      gain = ctx.createGain()
    index = (index + 1 + 2 * Math.floor(Math.random() * 3)) % 8
    step.buffer = samples[index + (wet > 0.4 ? 8 : 0)]
    step.playbackRate.value = (stride.landing ? 0.84 : 1) + Math.random() * 0.084 - 0.042
    gain.gain.value = (stride.landing ? 0.09 : 0.025 + 0.037 * strength) * (0.91 + 0.09 * Math.random())
    step.connect(gain).connect(out)
    step.onended = () => {
      step.disconnect()
      gain.disconnect()
    }
    step.start(when)
  }
}
