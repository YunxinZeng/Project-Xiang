import { live } from '../render/live'
import { graphicsRTX } from './rtx'
import { installed, managed, registry, change, select, notice } from '../packs/runtime'
import { sidebar } from './preferences'
import './visualPacks.css'
export function visualPacks(main: HTMLElement, page: string) {
  const packs = page === 'packs'
  main.innerHTML =
    sidebar(page) +
    '<div class="pref visualPrefs"><p class="sub"></p><div class="packList"></div><div class="packBottom"><button data-shell="home">返回</button></div><p class="feedback" aria-live="polite"></p></div>'
  const message = main.querySelector('.feedback')!
  const list = main.querySelector('.packList')!
  const sub = main.querySelector('.sub')!
  if (!packs) return graphicsRTX(main)
  sub.textContent = managed
    ? '标准包始终保留。选择极高会同时启用依赖，切换贴图时自动解除冲突。'
    : '此版本内置角色与基础材质。可扩展包请使用 Windows 分包版。'
  let draft = registry.active.slice()
  const update = (focus?: string) => {
    list.replaceChildren()
    for (const p of installed) {
      const button = document.createElement('button')
      button.dataset.pack = p.id
      button.setAttribute('aria-pressed', String(draft.includes(p.id)))
      button.innerHTML = '<span><b></b><small></small></span><strong></strong>'
      button.querySelector('b')!.textContent = p.title
      button.querySelector('small')!.textContent =
        p.version +
        '    /    ' +
        (p.assets[0].file.endsWith('.json')
          ? '材质与几何参数'
          : (p.assets.reduce((s, a) => s + a.bytes, 0) / 1048576).toFixed(2) + ' MiB') +
        '    /    ' +
        p.credit
      button.querySelector('strong')!.textContent = draft.includes(p.id) ? '已选' : '关闭'
      button.onclick = () => {
        try {
          draft = change(draft, p.id)
          update(p.id)
          message.textContent = '保存选择后，下次启动生效。'
        } catch (e) {
          message.textContent = String(e)
        }
      }
      list.append(button)
      if (focus === p.id) button.focus()
    }
  }
  update()
  if (managed) {
    const bar = main.querySelector('.packBottom')!
    for (const [title, run] of [
      [
        '标准包',
        () => {
          draft = []
          update()
          message.textContent = '保存后只加载标准资源。'
        },
      ],
      [
        '保存选择',
        () => {
          try {
            select(draft)
            message.textContent = live
              ? '已保存。请先保存游戏，重启桌面窗口加载资源。'
              : '已保存。请先保存游戏，再刷新页面加载资源。'
          } catch (e) {
            message.textContent = String(e)
          }
        },
      ],
    ] as const) {
      const b = document.createElement('button')
      b.textContent = title
      b.onclick = run
      bar.append(b)
    }
  }
  message.textContent = notice || '修改资源独立于游戏存档。'
}
