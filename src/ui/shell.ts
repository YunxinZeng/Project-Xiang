import { controllerPanel } from './controller'
import arrival from './arrival.mp4'
import { live } from '../render/live'
import { visualPacks } from './visualPacks'
import { desktop } from '../packs/runtime'
import { padTester } from './padTest'
import { preferences, syncLayout, sidebar } from './preferences'
import { settings, defaults, settingsKey, platform, pc } from '../platform/runtime'
import { createMixer, type Mixer } from '../audio/mixer'
import { opt, renderer, resize } from '../render/render'
import './shell.css'
export function shell(
  ui: { toast: (s: string) => void; toggle: (k: string) => void },
  act: (s: string) => void,
  release: () => void,
) {
  const canvas = renderer.domElement,
    wrapper = document.createElement('div')
  const $ = (s: string) => document.getElementById(s)!
  let page = 'home',
    started = false,
    fromWorld = false,
    audio: Mixer | undefined,
    locked = false,
    ignoreExit = false
  wrapper.id = 'shell'
  document.body.append(wrapper)
  wrapper.innerHTML = `<div class="rail">
 <div class="word"><svg width="50" height="40" viewBox="0 0 51 42" fill="currentColor"><path d="M0 36 20 4h8L8 36zm14 0L34 4h8L22 36zm15-1 9-15 11 16H39l-1-3-1 3z"/></svg>PROJECT <b>XIANG</b></div>
 <div class="folio">CHANGSHA　 /　 28°11′ N　112°58′ E</div>
 <h1 id="title">数字长沙</h1>
 <div id="menuBody"></div>
 <div id="meta">黄兴中路　 ·　 五一商圈　 <i>v0.6.6</i></div></div>
 <div class="corner"><button id="fullbtn">⛶　全屏</button></div>`
  const main = $('menuBody')
  const lab = padTester(release, persist)
  const pcPanel = controllerPanel(open, persist, () => lab.open())
  let intro: HTMLDivElement | undefined
  function skipIntro() {
    if (!intro) return
    intro.querySelector('video')?.pause()
    intro.remove()
    intro = undefined
  }
  function playIntro() {
    skipIntro()
    const wrap = (intro = document.createElement('div'))
    wrap.id = 'arrival'
    wrap.innerHTML =
      '<video autoplay muted playsinline></video><div><small>PROJECT XIANG　 /　 01</small><strong>黄兴中路</strong>28°11′ N　112°58′ E</div><button>跳过　Esc</button>'
    document.body.append(wrap)
    const film = wrap.querySelector('video')!
    wrap.querySelector('button')!.onclick = skipIntro
    const done = () => {
      if (intro === wrap) skipIntro()
    }
    film.onended = film.onerror = done
    film.muted = true
    film.src = arrival
    void film.play().catch(done)
  }
  const settingsView = preferences(main, open, persist, ui.toast)
  const mix: [keyof typeof settings, string][] = [
    ['master', '主音量'],
    ['vehicle', '车辆'],
    ['ambient', '城市环境'],
    ['music', '音乐'],
    ['effects', '交互音效'],
    ['steps', '脚步声'],
  ]
  function syncTouch() {
    syncLayout()
    const s = document.documentElement.style
    s.setProperty('--size', String(settings.padSize))
    s.setProperty('--touchAlpha', String(settings.padAlpha))
    s.setProperty('--inset', settings.inset + 'vw')
    s.setProperty('--bottom', settings.bottom + 'vh')
    document.body.dataset.steer = String(settings.steering)
    document.body.classList.toggle('lefty', settings.handed)
  }
  syncTouch()
  function persist() {
    syncTouch()
    void platform.save(settingsKey, { controlVersion: 3, controls: settings, graphics: opt })
  }
  function volume() {
    if (typeof AudioContext === 'undefined') return
    try {
      if (!audio || audio.ctx.state === 'closed') audio = createMixer()
      audio.resume()
    } catch (err) {
      ui.toast('声音初始化失败，请在声音设置中重试')
      console.warn(err)
    }
  }
  const recover = () => {
    if (page === 'play' && (!audio || audio.ctx.state !== 'running')) volume()
  }
  for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'pageshow', 'focus'])
    document.addEventListener(event, recover, true)
  function lock() {
    if (live) {
      live.capture(page === 'play' && document.body.dataset.device === 'keyboard' && settings.capture)
      return
    }
    if (
      document.body.dataset.device !== 'keyboard' ||
      !settings.capture ||
      !platform.lock ||
      document.pointerLockElement === canvas
    )
      return
    ignoreExit = false
    try {
      const result = canvas.requestPointerLock()
      result?.catch(() => ui.toast('点击画面捕获鼠标'))
    } catch {
      ui.toast('移动鼠标环顾')
    }
  }
  function unlock() {
    live?.capture(false)
    if (document.pointerLockElement) {
      ignoreExit = true
      document.exitPointerLock()
    }
  }
  function open(key: string) {
    if (key === 'intro') {
      playIntro()
      return
    }
    skipIntro()
    pcPanel.hide()
    if (key === 'padtest') {
      if (page !== 'play' && !lab.active) lab.open()
      return
    }
    if (lab.active) lab.close()
    if (document.body.dataset.studio) window.dispatchEvent(new Event('studio-leave'))
    release()
    if (page !== key) $('message').textContent = ''
    if (key === 'M' || key === 'P') fromWorld = page === 'play'
    page = key
    document.body.dataset.page = page
    const playing = key === 'play',
      panel = key === 'M' || key === 'P' || key === 'graphics'
    $('panel').classList.toggle('player-settings', key === 'graphics')
    ui.toggle(key === 'graphics' ? 'P' : panel ? key : '')
    wrapper.hidden = playing || panel || key === 'phone' || key === 'layout'
    wrapper.classList.remove('prefOpen')
    if (key === 'layout') {
      unlock()
      return
    }
    document.body.classList.toggle('overlay', !playing && !panel)
    document.body.classList.toggle('panel-open', panel)
    if (playing) {
      started = true
      volume()
      if (document.body.dataset.movement === 'drive' && !document.body.classList.contains('rental'))
        audio?.startEngine()
      audio?.click()
      lock()
      ;(document.activeElement as HTMLElement)?.blur()
      return
    }
    unlock()
    audio?.pause()
    if (panel || key === 'phone') return
    if (pc && (key === 'gamepad' || key === 'camera')) {
      wrapper.hidden = true
      pcPanel.show(key === 'camera')
      return
    }
    if (key === 'end') {
      $('title').textContent = '本次游玩已结束'
      main.innerHTML = '<button data-shell="home">返回主菜单</button>'
      started = false
      return
    }
    if (desktop && (key === 'packs' || key === 'rtx')) {
      wrapper.classList.add('prefOpen')
      $('title').textContent = key === 'packs' ? '视觉资源' : 'RTX 图形'
      visualPacks(main, key)
      return
    }
    if (settingsView(key === 'padAdvanced' ? 'gamepad' : key) || key === 'audio') {
      wrapper.classList.add('prefOpen')
      $('title').textContent = '设置　/　' + '个人偏好'
      if (key === 'audio')
        main.innerHTML =
          sidebar(key) +
          '<div class="pref"><div class="settings">' +
          mix
            .map(
              ([k, n]) =>
                '<label class="row">' +
                n +
                '<input data-key="' +
                k +
                '" type="range" min="0" max="1" step=".01" value="' +
                settings[k] +
                '"><output>' +
                settings[k] +
                '</output></label>',
            )
            .join('') +
          '<button data-restore-audio>恢复游戏默认音量</button><button data-test-tone>试听三音</button><p id="soundState">使用设备媒体音量</p></div><button data-shell="home">返回</button></div>'
      return
    }
    $('title').textContent = started ? '已暂停' : '数字长沙'
    if (pc) {
      const row = (id: string, name: string, tag: string) =>
        '<button ' +
        (id === 'play' ? 'id="play"' : '') +
        ' data-shell="' +
        id +
        '"><span>' +
        name +
        '</span><em>' +
        tag +
        '</em></button>'
      const extras = [
        ['creator', '角色'],
        ['garage', '展厅'],
        ['careers', '职业'],
        ['scooter', '共享电动车'],
        ['M', '地图'],
        ['saves', '存档'],
        ['graphics', '画面'],
        ['audio', '声音'],
        ...(desktop
          ? [
              ['packs', '资源'],
              ['rtx', 'RTX 图形'],
            ]
          : []),
        ['clock', '中山亭'],
        ['monument', '黄兴铜像'],
        ['padtest', '输入测试'],
        ['exitGame', '保存退出'],
      ]
      main.innerHTML =
        '<div class="primaryMenu">' +
        row('play', started ? '继续游戏' : '进入长沙', 'PLAY') +
        row('missions', '城市任务', 'JOBS') +
        row('gamepad', '手柄布局', 'GAMEPAD') +
        row('controls', '游戏设置', 'SETTINGS') +
        row('intro', '重播入场', 'INTRO') +
        '</div><div class="pcLinks">' +
        extras.map(([id, n]) => '<button data-shell="' + id + '">' + n + '</button>').join('') +
        '</div>'
      return
    }
    main.innerHTML = `<button id="play" aria-label="${started ? '继续游戏' : '进入长沙'}" data-shell="play"><span>${started ? '继续游戏' : '进入长沙'}</span><b>↗</b></button>
   <p class="intro">逛街拍照，挑战精准停车，或上岗接单赚取报酬。</p>
   <div class="choices life"><button data-shell="creator">选择形象 · 男 / 女</button><button data-shell="garage">跑车展厅</button><button data-shell="careers">职业中心 · 6 项</button><button data-shell="scooter">共享电动车</button></div>
   <div class="choices"><button data-shell="missions">城市任务</button><button data-shell="M">地图导航</button><button data-shell="graphics">画面设置</button><button data-shell="audio">声音设置</button><button data-shell="controls">操控设置</button><button data-shell="saves">本地存档</button>${desktop ? '<button data-shell="packs">视觉资源</button><button data-shell="rtx">RTX 图形</button>' : ''}</div>
   <div class="choices sites"><button data-shell="monument">黄兴铜像</button><button data-shell="clock">中山亭钟楼</button></div>
   <div class="choices"><a href="./editor.html">城市编辑器　↗</a><button data-shell="P">开发面板</button><button data-shell="padtest">手柄测试</button><button data-shell="exitGame">保存并退出</button></div>
    <p>操控设置中可调整按键与触控布局</p>`
  }
  function resume() {
    open('play')
  }
  function pause() {
    if (page === 'play' || page === 'phone') open('home')
    else audio?.pause()
  }
  async function fullscreen() {
    if (live) {
      live.fullscreen()
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (platform.fullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      else ui.toast('当前内核不支持网页全屏')
    } catch {
      ui.toast('浏览器拒绝了本次全屏请求')
    }
  }
  $('fullbtn').onclick = fullscreen
  document.addEventListener('fullscreenchange', () => {
    resize()
    $('fullbtn').textContent = document.fullscreenElement ? '退出全屏' : '⛶　全屏'
  })
  window.visualViewport?.addEventListener('resize', resize)
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (page !== 'play') {
        unlock()
        return
      }
      locked = true
    } else {
      if (locked && !ignoreExit) pause()
      locked = false
      ignoreExit = false
    }
  })
  document.addEventListener('pointerlockerror', () => {
    if (page === 'play') ui.toast('请重新点击画面捕获鼠标')
  })
  main.oninput = (e) => {
    const el = e.target as HTMLInputElement,
      k = el.dataset.key
    if (!k) return
    Reflect.set(settings, k, +el.value)
    if (el.nextElementSibling) el.nextElementSibling.textContent = el.value
    if (page === 'audio') {
      volume()
      audio?.apply()
      audio?.click()
    }
    persist()
  }
  main.onclick = (e) => {
    if ((e.target as Element).closest('[data-restore-audio]')) {
      for (const [k] of mix) Reflect.set(settings, k, defaults[k])
      persist()
      open('audio')
      volume()
      audio?.apply()
      audio?.test()
      return
    }
    if ((e.target as Element).closest('[data-test-tone]')) {
      volume()
      audio?.test()
      setTimeout(() => {
        if (page === 'audio')
          $('soundState').textContent =
            !settings.master || !settings.effects
              ? '游戏主音量或交互音效已静音'
              : audio
                ? audio.ctx.state +
                  ' · 混音峰段 RMS ' +
                  audio.read().toFixed(4) +
                  ' · 若无声请检查媒体输出和设备音量'
                : '当前浏览器不支持 Web Audio'
      }, 300)
      return
    }
    const k = (e.target as Element).closest('button')?.dataset.shell
    if (!k) return
    if (
      ['creator', 'garage', 'careers', 'scooter'].includes(k) ||
      k === 'missions' ||
      k === 'saves' ||
      k === 'exitGame' ||
      k === 'clock' ||
      k === 'monument'
    ) {
      act(k)
      return
    }
    open(k)
  }
  $('panel').addEventListener('input', () => setTimeout(persist, 0))
  $('panel').addEventListener('change', () => setTimeout(persist, 0))
  function content(title: string, html: string) {
    open('custom')
    $('title').textContent = title
    main.innerHTML = html + '<button data-shell="home">←　返回</button>'
  }
  open('home')
  if (
    pc &&
    settings.intro &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !new URLSearchParams(location.search).has('compare')
  )
    playIntro()
  return {
    lab,
    pcPanel,
    skipIntro,
    introActive: () => !!intro,
    get fromWorld() {
      return fromWorld
    },
    get started() {
      return started
    },
    get page() {
      return page
    },
    get active() {
      return page === 'play'
    },
    get audio() {
      return audio
    },
    open,
    resume,
    pause,
    fullscreen,
    lock,
    persist,
    content,
    main,
    unlock,
  }
}
