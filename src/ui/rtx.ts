import { live } from '../render/live'
import './rtx.css'
export function graphicsRTX(main: HTMLElement) {
  const list = main.querySelector<HTMLElement>('.packList')!
  const sub = main.querySelector<HTMLElement>('.sub')!
  const status = main.querySelector<HTMLElement>('.feedback')!
  list.classList.add('ngx')
  if (!live) {
    sub.textContent = '当前窗口   /   标准网页渲染'
    list.innerHTML = `<div class="engine"><small>PROJECT XIANG　 /　 DIRECT3D 12</small><h2>RTX 桌面版</h2>
    <p>在独立窗口运行游戏，启用 DLSS 超分辨率、DLAA 和本机神经渲染。HUD 与菜单保持屏幕分辨率。</p>
    <button id="startRTX" hidden>启动 RTX 桌面版　↗</button></div>
    <p>请先保存当前进度。桌面版使用单独的本地存档与设置，浏览器进度不会自动转入。</p>
    <div class="ngxLine"><b>超分辨率 / DLAA</b><span>需要原生窗口</span></div>
    <div class="ngxLine"><b>DLSS 5 神经渲染</b><span>由原生程序检测本机模型</span></div>
    <div class="ngxLine"><b>光追 / 间接光路径追踪 / 光线重建</b><span>需要原生 DXR 窗口</span></div><div class="ngxLine"><b>Reflex / 帧生成 ×2</b><span>桌面版游玩时可用</span></div>`
    status.textContent = '也可以从 Windows 分包目录运行「启动 RTX 桌面版.bat」。'
    const btn = list.querySelector('button')!
    if (location.hostname === '127.0.0.1')
      void fetch('/index.html', { method: 'HEAD', cache: 'no-store' })
        .then((r) => {
          if (!r.ok || r.headers.get('X-Xiang-Desktop') !== '1') return
          btn.hidden = false
          btn.onclick = async () => {
            btn.disabled = true
            try {
              const result = await fetch('/__xiang/desktop', {
                method: 'POST',
                headers: { 'X-Xiang-Launch': 'desktop' },
              })
              status.textContent = result.ok
                ? '已请求启动。请在数字长沙桌面窗口查看运行状态。'
                : '无法启动，请检查桌面组件和验证日志。'
            } catch {
              status.textContent = '本机启动服务没有响应。'
            } finally {
              setTimeout(() => {
                btn.disabled = false
              }, 3000)
            }
          }
        })
        .catch(() => {})
    return
  }
  const { state, options, save, size } = live
  sub.textContent = '原生桌面窗口   /   DIRECT3D 12  ·  NGX'
  list.innerHTML = `<div class="engine"><small>PROJECT XIANG　 /　 LIVE</small>
    <div class="meter"><strong></strong><output></output></div>
    <div class="frameCost"></div></div>
    <h3>场景重建</h3>
    <div class="ngxModes"><button data-tech="0">原生分辨率</button><button data-tech="1">DLSS 质量</button><button data-tech="2">DLAA</button></div>
    <button id="neural" role="switch"><span>DLSS 5 神经渲染 <small>实验</small></span><strong></strong></button>
    <div class="tuning"></div>
    <div class="ngxLine"><b>神经渲染模型</b><span class="model"></span></div>
    <h3>光照与反射</h3>
    <div class="ngxModes"><button data-ray="0">光栅化</button><button data-ray="1">光线追踪</button><button data-ray="2">路径追踪 · 间接光</button></div>
    <button id="rr" role="switch"><span>DLSS 光线重建</span><strong></strong></button>
    <p id="rtInfo"></p>
    <h3>响应与流畅度</h3>
    <div class="ngxSpeed"><button id="reflex" role="switch"><span>Reflex 低延迟</span><strong></strong></button>
    <button id="fg" role="switch"><span>帧生成 ×2</span><strong></strong></button></div>
    <p id="fgInfo"></p>
    <div class="ngxLine"><b>本次运行</b><span class="ngxCounts"></span></div>
    <p>帧生成会同时开启 Reflex，菜单与切换镜头时暂停。当前支持每帧生成一帧，暂不支持动态多帧。结构与色调直接传入模型，融合比例控制模型结果占比。</p>`
  const modes = Array.from(list.querySelectorAll<HTMLButtonElement>('[data-tech]'))
  const toggle = list.querySelector<HTMLButtonElement>('#neural')!
  const inputs: HTMLInputElement[] = []
  const tuning = list.querySelector<HTMLElement>('.tuning')!
  for (const [id, name] of [
    ['structure', '结构强度'],
    ['tone', '色调强度'],
    ['blend', '融合比例'],
  ] as const) {
    const row = document.createElement('label')
    row.innerHTML = '<span>' + name + '</span><input type="range" min="0" max="100" step="1"><output></output>'
    const field = row.querySelector('input')!,
      out = row.querySelector('output')!
    field.dataset.tuning = id
    field.value = String(Math.round(options[id] * 100))
    out.textContent = field.value + '%'
    field.oninput = () => {
      options[id] = field.valueAsNumber / 100
      out.textContent = field.value + '%'
      save()
    }
    tuning.append(row)
    inputs.push(field)
  }
  const rays = Array.from(list.querySelectorAll<HTMLButtonElement>('[data-ray]'))
  const rr = list.querySelector<HTMLButtonElement>('#rr')!
  const fg = list.querySelector<HTMLButtonElement>('#fg')!
  const reflex = list.querySelector<HTMLButtonElement>('#reflex')!
  function display(button: HTMLButtonElement, on: boolean, reason: string, text: string) {
    button.disabled = !!reason && !on
    button.setAttribute('aria-checked', String(on))
    button.querySelector('strong')!.textContent = reason || (on ? text : '已关闭')
  }
  for (const r of rays)
    r.onclick = () => {
      options.rays = Number(r.dataset.ray)
      if (options.rays) options.mode = 1
      else options.rr = false
      save()
      refresh()
    }
  rr.onclick = () => {
    options.rr = !options.rr
    save()
    refresh()
  }
  fg.onclick = () => {
    options.fg = !options.fg
    if (options.fg) options.reflex = true
    save()
    refresh()
  }
  reflex.onclick = () => {
    options.reflex = !options.reflex
    if (!options.reflex) options.fg = false
    save()
    refresh()
  }
  function refresh() {
    if (!list.isConnected) return
    const [w, h] = size()
    list.querySelector('.meter strong')!.textContent =
      w + ' × ' + h + '  →  ' + innerWidth + ' × ' + innerHeight
    list.querySelector('.meter output')!.textContent =
      state.fps > 0 ? state.fps.toFixed(1) + ' 原始帧/秒' : '测量中'
    for (const r of rays) {
      r.disabled = Number(r.dataset.ray) !== 0 && !state.canTrace
      r.setAttribute('aria-pressed', String(Number(r.dataset.ray) === options.rays))
    }
    display(
      rr,
      options.rr,
      !state.rrCap
        ? 'NGX 不支持光线重建'
        : !state.canTrace
          ? '需要 DXR 1.1'
          : !options.rays
            ? '请先开启光追'
            : state.rrFailed
              ? '初始化或求值失败，回退至 SR'
              : '',
      state.rrActive ? '运行中' : '等待首帧',
    )
    display(
      reflex,
      options.reflex,
      !state.reflexCap ? '设备不可用' : state.errors ? '标记异常' : '',
      state.reflex ? '运行中' : '游玩时启用',
    )
    display(
      fg,
      options.fg,
      !state.fgCap
        ? 'NGX 不支持或需更新驱动'
        : !state.reflexCap
          ? '需要 Reflex'
          : state.fgError
            ? '运行失败'
            : '',
      state.interpolating ? '运行中' : '游玩时启用',
    )
    list.querySelector('#rtInfo')!.textContent = !state.canTrace
      ? '当前设备不支持 DXR 1.1。'
      : (options.rays === 2
          ? '三次反弹间接光，主视图保持光栅化。'
          : options.rays === 1
            ? '开启实时阴影与反射。'
            : '') + '选择光追将切换至 DLSS 质量。切回原生或 DLAA 将关闭光追与重建。'
    list.querySelector('#fgInfo')!.textContent = state.fgError
      ? 'NGX 帧生成调用失败，已回退到原始帧。'
      : state.errors
        ? 'Reflex 标记错误 ' + state.errors + ' 次。'
        : 'Reflex 已同步 ' + (state.sleeps || 0) + ' 次，已提交 ' + (state.markers || 0) + ' 组标记。'
    list.querySelector('.ngxCounts')!.textContent =
      '追踪 ' +
      (state.traced || 0) +
      '　重建 ' +
      (state.rebuilt || 0) +
      '　生成 ' +
      (state.generated || 0) +
      ' 帧'
    const ready = state.frame > 0 && state.available
    const label = state.rrActive ? 'DLSS RR' : (['原生', 'DLSS SR', 'DLAA'][state.mode] ?? '等待首帧')
    list.querySelector('.frameCost')!.textContent = [
      label + (state.mode > 0 ? '  ' + state.sr.toFixed(2) + ' ms' : ''),
      state.active ? '神经渲染  ' + state.nr.toFixed(2) + ' ms' : '神经渲染未运行',
      state.rays ? 'DXR ' + state.rayMs.toFixed(2) + ' ms' : '光栅化',
    ].join('     /     ')
    for (const m of modes) m.setAttribute('aria-pressed', String(Number(m.dataset.tech) === options.mode))
    toggle.disabled = !ready
    toggle.setAttribute('aria-checked', String(ready && options.neural))
    toggle.querySelector('strong')!.textContent = !ready
      ? '不可用'
      : state.active === options.neural
        ? state.active
          ? '已开启'
          : '已关闭'
        : '切换中'
    for (const input of inputs) input.disabled = !options.neural || !ready
    list.querySelector('.model')!.textContent = ready
      ? 'NVIDIA 310.9.16 · 本机唯一版本'
      : state.frame
        ? '未检测到可用模型'
        : '加载中'
    status.textContent =
      state.error ||
      (!state.frame
        ? '等待 D3D12 首帧'
        : state.available
          ? '自动保存 · 上方为最近一帧的 GPU 求值耗时'
          : '模型缺失或初始化失败。超分辨率和 DLAA 可单独使用。')
  }
  for (const m of modes)
    m.onclick = () => {
      options.mode = Number(m.dataset.tech)
      if (options.mode !== 1) {
        options.rays = 0
        options.rr = false
      }
      save()
      refresh()
    }
  toggle.onclick = () => {
    options.neural = !options.neural
    save()
    refresh()
  }
  refresh()
  const id = window.setInterval(() => {
    if (!list.isConnected) clearInterval(id)
    else refresh()
  }, 400)
}
