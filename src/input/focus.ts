import { legend, padGlyph } from './actions'
type Menu = ReturnType<typeof import('../ui/shell').shell>
export function focusManager(menu: Menu, action: (key: string) => void) {
  const root = () =>
    document.querySelector<HTMLElement>(
      (
        { M: '#routes', P: '#panel', graphics: '#panel', phone: '#phone', layout: '#arrange' } as Record<
          string,
          string
        >
      )[menu.page] || '#shell',
    )!
  const items = () =>
    Array.from(
      root().querySelectorAll<HTMLElement>(
        'button:not(:disabled),a,input:not(:disabled),select:not(:disabled)',
      ),
    ).filter((e) => e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility !== 'hidden')
  function focus(el?: HTMLElement) {
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  let lastHint = ''
  function ensure() {
    if (menu.active) return
    if (!root()) return
    if (!root().contains(document.activeElement) || !(document.activeElement as HTMLElement).offsetWidth)
      focus(root().querySelector<HTMLElement>('[data-tab][aria-current]') ?? items()[0])
    const note = document.getElementById('padHint')!
    const id = legend() + '-' + menu.page + '-' + (menu.started ? 'playing' : 'new')
    if (id === lastHint && note.firstElementChild) return
    lastHint = id
    const tabs = !!root().querySelector('[data-tab]')
    note.innerHTML =
      padGlyph(0) +
      ' 确认　' +
      (menu.page === 'home'
        ? menu.started
          ? padGlyph(1) + ' / ' + padGlyph(9) + ' 继续　'
          : ''
        : padGlyph(1) + ' 返回　') +
      padGlyph(4) +
      ' ' +
      padGlyph(5) +
      (tabs ? ' 切页' : ' 快速选择') +
      (menu.page === 'M' ? '　右摇杆平移　' + padGlyph(6) + ' ' + padGlyph(7) + ' 缩放' : '')
  }
  function back() {
    const page = menu.page
    if (page === 'home' && !menu.started) return
    if (page === 'custom' && document.querySelector('[data-quick="continueDrive"]')) {
      menu.resume()
      return
    }
    if (page === 'layout') {
      document.querySelector<HTMLElement>('#cancelLayout')?.click()
      return
    }
    if (page === 'phone' && !document.querySelector('#phone .apps')) {
      document.querySelector<HTMLElement>('#phone [data-app="home"]')?.click()
      return
    }
    if ((page === 'M' || page === 'P') && menu.fromWorld) {
      menu.resume()
      return
    }
    if (['M', 'phone', 'home', 'P'].includes(page)) {
      action('Pause')
      return
    }
    if (['keyboard', 'gamepad', 'touch', 'bindings'].includes(page)) {
      menu.open('controls')
      return
    }
    menu.open('home')
  }
  function move(dir: string) {
    const list = items(),
      el = document.activeElement as HTMLElement,
      i = list.indexOf(el)
    if (!list.length) return
    if (i === -1) {
      focus(list[0])
      return
    }
    const step = dir === 'right' || dir === 'down' || dir === 'next' ? 1 : -1
    if (dir === 'ok') {
      el.click()
      return
    }
    if (dir === 'next' || dir === 'prev') {
      const tabs = list.filter((x) => x.hasAttribute('data-tab'))
      const current = tabs.findIndex((x) => x.hasAttribute('aria-current'))
      if (tabs.length) {
        tabs[(current + step + tabs.length) % tabs.length].click()
        return
      }
      focus(list[(i + step * 4 + list.length * 4) % list.length])
      return
    }
    const horiz = dir === 'left' || dir === 'right'
    if (!horiz && !el.closest('.apps,.dock')) {
      focus(list[(i + step + list.length) % list.length])
      return
    }
    if (horiz && (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'range'))) {
      if (el instanceof HTMLSelectElement)
        el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + step))
      else if (step > 0) el.stepUp()
      else el.stepDown()
      for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }))
      return
    }
    // Coordinates in the scroll container, including items below the fold.
    const r = el.getBoundingClientRect()
    let best: HTMLElement | undefined,
      score = Infinity
    for (const target of list) {
      const b = target.getBoundingClientRect()
      const dx = b.x + b.width / 2 - r.x - r.width / 2,
        dy = b.y + b.height / 2 - r.y - r.height / 2
      const along = step * (horiz ? dx : dy),
        side = Math.abs(horiz ? dy : dx)
      if (along < 3 || side > along * 2 + 25) continue
      const cost = along + side * 2.75
      if (cost < score) {
        score = cost
        best = target
      }
    }
    focus(best || list[(i + step + list.length) % list.length])
  }
  function scrollPage(direction: number) {
    const el = document.activeElement as HTMLElement
    const target = el.closest<HTMLElement>('.settings,.phoneBody,.rail,#places') ?? root()
    if (target.scrollHeight <= target.clientHeight) {
      focus(items()[Math.max(0, Math.min(items().length - 1, items().indexOf(el) + direction * 5))])
      return
    }
    target.scrollTop += direction * target.clientHeight * 0.8
    const box = target.getBoundingClientRect()
    const next = items().filter(
      (child) =>
        target.contains(child) &&
        child.getBoundingClientRect().top >= box.top &&
        child.getBoundingClientRect().bottom <= box.bottom,
    )
    focus(direction > 0 ? next[0] : next.at(-1))
  }
  return { back, move, ensure, root, scrollPage }
}
