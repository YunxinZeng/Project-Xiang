import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { extname, resolve, sep } from 'node:path'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const desktop =
  process.platform === 'win32' ? await import('./live/launch.mjs').catch(() => undefined) : undefined
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.html': 'text/html; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.md': 'text/plain; charset=utf-8',
}
const server = createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/__xiang/desktop') {
      // No arguments, filenames or commands come from the page. Only this loopback origin can start the fixed executable.
      const own = '127.0.0.1:' + server.address().port
      if (
        req.headers.host !== own ||
        req.headers.origin !== 'http://' + own ||
        req.headers['sec-fetch-site'] !== 'same-origin' ||
        req.headers['x-xiang-launch'] !== 'desktop' ||
        !desktop?.installed()
      )
        throw Error()
      await desktop.launch(['--wide'])
      res.writeHead(202, { 'Cache-Control': 'no-store' })
      res.end()
      return
    }
    if (!['GET', 'HEAD'].includes(req.method)) throw Error()
    const url = new URL(req.url, 'http://127.0.0.1')
    const file = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
    if (!file.startsWith(resolve(root) + sep) || !types[extname(file)]) throw Error()
    const data = await readFile(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)],
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...(file === resolve(root, 'index.html') && desktop?.installed() ? { 'X-Xiang-Desktop': '1' } : {}),
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
})
server.once('error', async (e) => {
  if (e.code === 'EADDRINUSE') {
    const url = 'http://127.0.0.1:' + (process.env.XIANG_PORT || 5198) + '/'
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2200), redirect: 'error' })
      if (
        res.ok &&
        (await res.text()).trim() === (await readFile(resolve(root, 'index.html'), 'utf8')).trim()
      ) {
        console.log('Project Xiang · already running ' + url)
        if (process.argv.includes('--open') && process.platform === 'win32')
          spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' }).unref()
        return
      }
    } catch {
      /* never redirect a player to an unverified service */
    }
    console.error(
      '端口已占用。如已启动，可在浏览器访问 http://127.0.0.1:' + (process.env.XIANG_PORT || 5198) + '/',
    )
    process.exitCode = 1
  } else throw e
})
server.listen(Number(process.env.XIANG_PORT || 5198), '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  console.log('Project Xiang    ' + url + '    Ctrl+C 停止')
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' }).on('error', () =>
      console.log('请在浏览器中打开上方网址'),
    )
  }
})
