// A lost WebView is a session boundary. Don't replay inputs on a replacement process.
export function link(ws, timeout = 45000) {
  let seq = 0,
    failure
  const pending = new Map()
  function stop(reason) {
    failure ??= Error(reason)
    for (const done of pending.values()) done(null, failure)
  }
  ws.addEventListener('close', () => stop('WebView disconnected'))
  ws.addEventListener('error', () => stop('WebView connection error'))
  ws.addEventListener('message', ({ data }) => {
    const result = JSON.parse(data)
    pending.get(result.id)?.(result)
  })
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (failure || ws.readyState !== 1) return reject(failure ?? Error('WebView unavailable'))
      const id = ++seq
      const timer = setTimeout(() => stop('Timeout ' + method), timeout)
      pending.set(id, (msg, error) => {
        pending.delete(id)
        clearTimeout(timer)
        if (error || msg.error) reject(error ?? Error(msg.error.message))
        else resolve(msg.result)
      })
      try {
        ws.send(JSON.stringify({ id, method, params }))
      } catch (e) {
        stop(e.message)
      }
    })
}
export function releaseForward(device, serial, forward, pid) {
  if (!forward || !pid) return
  const local = 'tcp:' + forward
  const route = 'localabstract:webview_devtools_remote_' + pid
  const owned = device('forward', '--list')
    .split(/\r?\n/)
    .some((row) => {
      const [s, l, r] = row.trim().split(/\s+/)
      return s === serial && local === l && route === r
    })
  if (owned) device('forward', '--remove', local)
}

// USB and TLS can be two transports of the same tablet. Never collapse different tablets by model.
export function selectTablet(list, identify, requested = '') {
  const ids = list
    .split(/\r?\n/)
    .filter((row) => /^\S+\s+device\s/.test(row) && /\bmodel:TB324ZC\b/.test(row))
    .map((row) => row.split(/\s+/)[0])
  if (requested) {
    if (!ids.includes(requested)) throw Error('ANDROID_SERIAL does not select an authorized TB324ZC')
    return requested
  }
  if (ids.length === 1) return ids[0]
  if (!ids.length) throw Error('No authorized TB324ZC found')
  const hardware = ids.map((id) => identify(id).trim())
  if (
    hardware.some((id) => !id || /^(unknown|null|0123456789ABCDEF)$/i.test(id)) ||
    new Set(hardware).size !== 1
  )
    throw Error('Ambiguous tablet identity. Select the target with ANDROID_SERIAL')
  return ids.find((id) => /:\d+$|\._adb-tls-connect\./.test(id)) ?? ids[0]
}
