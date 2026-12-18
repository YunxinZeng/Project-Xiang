import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Preferences } from '@capacitor/preferences'

// The native UI test uses separate storage so automation never writes over a player's slots.
const deviceCheck = Capacitor.isNativePlatform() && Reflect.get(window, 'xiangDeviceCheck') === true
export const storageKey = (key: string) => (deviceCheck ? 'check.' + key : key)
export const platform = {
  isolated: deviceCheck,
  name: Capacitor.isNativePlatform()
    ? Capacitor.getPlatform()
    : navigator.userAgent.includes('Windows')
      ? 'Windows Web'
      : 'Web',
  native: Capacitor.isNativePlatform(),
  coarse: matchMedia('(pointer:coarse)').matches,
  gl: new URLSearchParams(location.search).get('backend') === 'webgl2',
  lock: typeof HTMLElement.prototype.requestPointerLock === 'function',
  fullscreen: !!document.fullscreenEnabled,
  async load<T>(key: string, fallback: T): Promise<T> {
    try {
      const value = this.native
        ? (await Preferences.get({ key: storageKey(key) })).value
        : localStorage.getItem(key)
      if (value) return JSON.parse(value) as T
    } catch (e) {
      window.xiangErrors?.push(String(e))
    }
    return fallback
  },
  async save(key: string, data: unknown) {
    try {
      const value = JSON.stringify(data)
      if (this.native) await Preferences.set({ key: storageKey(key), value })
      else localStorage.setItem(key, value)
      return true
    } catch (e) {
      window.xiangErrors?.push(String(e))
      return false
    }
  },
  async content<T>(file: string): Promise<T> {
    const r = await fetch(new URL(import.meta.env.BASE_URL + file, location.href))
    if (!r.ok) throw Error(file + ' ' + r.status)
    return r.json()
  },
  lifecycle(pause: () => void, release: () => void) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause()
    })
    window.addEventListener('blur', pause)
    window.addEventListener('pagehide', pause)
    if (this.native) {
      void App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) pause()
      })
      void App.addListener('backButton', pause)
    }
    window.addEventListener('memorypressure', release)
    window.addEventListener('xiang-memory', release)
  },
  async exit() {
    if (this.name === 'android') await App.exitApp()
  },
  export(name: string, data: unknown) {
    const href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = href
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 2000)
  },
}
export const pc = !platform.native && (!platform.coarse || matchMedia('(any-pointer:fine)').matches)
export const tablet = platform.coarse && Math.min(screen.width, screen.height) >= 600
export const defaults = {
  binds: {} as Record<string, string>,
  deviceMode: 'auto',
  padLayout: 'auto',
  padIndex: -1,
  repeatDelay: 380,
  repeatMs: 115,
  triggerDead: 0.08,
  axisCurve: 1.3,
  touchCurve: 1,
  joySize: 1,
  sprintAuto: false,
  hints: true,
  padBinds: {} as Record<string, number>,
  padAxes: [0, 1, 2, 3],
  padSensitivity: 1,
  touchLayout: 'auto',
  stickFixed: false,
  hotX: 0,
  hotY: 0,
  hotWidth: 44,
  hotHeight: 56,
  touchDead: 0.075,
  sprintToggle: false,
  keySprintToggle: true,
  buttonPos: {} as Record<string, [number, number]>,
  steering: 1,
  handed: false,
  padSize: 1,
  padAlpha: 0.88,
  inset: 3,
  bottom: 4,
  station: 1,
  avatar: 0,
  jacket: 0,
  cameraCar: 1,
  cameraBike: 1,
  recenter: 'moving',
  recenterDelay: 2.5,
  intro: true,
  classic: true,
  classicBinds: {} as Record<string, number>,
  protectInput: pc,
  rumble: true,
  strength: 75,
  road: 35,
  braking: 55,
  impact: 80,
  shift: 45,
  interact: 45,
  bikeScale: 65,
  cameraWalk: 0,
  frameLimit: platform.coarse ? 60 : 0,
  sensitivity: 1,
  touchSensitivity: 1,
  invertY: false,
  invertX: false,
  zoom: 1,
  smoothing: 0.12,
  capture: true,
  dynamic: platform.coarse,
  master: 0.82,
  vehicle: 0.64,
  ambient: 0.55,
  music: 0.16,
  effects: 0.64,
  steps: 0.55,
  padA: 0,
  padB: 1,
  padY: 3,
  padHorn: 10,
  deadzone: 0.14,
}
export const settings = structuredClone(defaults)
export const buses = ['master', 'vehicle', 'ambient', 'music', 'effects', 'steps'] as const
export const settingsKey = 'xiang.settings.2'
export const stored = await platform.load(settingsKey, { controls: {}, graphics: {} })
for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
  const value = Reflect.get(stored?.controls || {}, k)
  if (
    value != null &&
    typeof value === typeof defaults[k] &&
    (typeof value !== 'number' || Number.isFinite(value))
  )
    Reflect.set(settings, k, value)
}
// Preserve pre-Classic custom mappings (including untouched buttons that used old defaults).
if (
  !Reflect.has(stored?.controls || {}, 'classic') &&
  (Object.keys(settings.padBinds).length ||
    settings.padA !== 0 ||
    settings.padB !== 1 ||
    settings.padHorn !== 10)
)
  settings.classic = false
if (pc) document.body.classList.add('pc')
