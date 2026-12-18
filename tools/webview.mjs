import fs from 'node:fs'
import assert from 'node:assert/strict'
const [tab] = await (await fetch('http://127.0.0.1:' + Number(process.argv[2]) + '/json/list')).json()
assert.match(tab.url, /^https:\/\/localhost/)
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r, j) => {
  ws.onopen = r
  ws.onerror = j
})
let id = 0
const run = (
  expression,
  method = 'Runtime.evaluate',
  params = { expression, returnByValue: true, userGesture: true },
) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('WebView timeout')), 18000)
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.id !== id) return
      clearTimeout(timer)
      resolve(msg.result?.result?.value)
    }
    ws.send(JSON.stringify({ id: ++id, method, params }))
  })
const snapshot = () =>
  run(
    '({ua:navigator.userAgent,gpu:!!navigator.gpu,ready:!!window.ready,stats:window.stats,text:document.body.innerText.slice(0,150),errors:window.xiangErrors,viewport:[innerWidth,innerHeight],buffer:[window.world?.width,window.world?.height],z:window.xiang?.state.z,mode:window.xiang?.mode(),audio:window.xiang?.menu.audio?.ctx.state})',
  )
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
try {
  for (let i = 0; i < 9; i++) {
    const s = await snapshot()
    if (s?.ready || s?.errors?.length) break
    await pause(3000)
  }
  results.push(await snapshot())
  console.log(results[0])
  assert.ok(results[0].ready)
  const touch = async (type, selector) => {
    const point =
      selector &&
      (await run(
        '(()=>{const r=document.querySelector(' +
          JSON.stringify(selector) +
          ').getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.5}})()',
      ))
    await run('', 'Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  }
  await touch('touchStart', '#play')
  await touch('touchEnd')
  await pause(5000)
  await run(
    'window.driveSamples=[];window.addEventListener("xiang-frame",e=>driveSamples.push(e.detail.delta))',
  )
  await touch('touchStart', '[data-hold="KeyW"]')
  await pause(4500)
  await touch('touchEnd')
  results.push(await snapshot())
  results[1].driving = await run(
    '(()=>{const v=driveSamples.filter(t=>t>0).sort((a,b)=>a-b);return {n:v.length,ms:v.reduce((a,b)=>a+b,0)/v.length,p95:v[Math.floor(v.length*.95)],max:v.at(-1)}})()',
  )
  console.log(results[1])
  assert.ok(results[1].z > results[0].z + 0.1)
  assert.deepEqual(results[1].errors, [])
} finally {
  fs.writeFileSync('artifacts/webview.json', JSON.stringify(results, null, 2))
  ws.close()
}
