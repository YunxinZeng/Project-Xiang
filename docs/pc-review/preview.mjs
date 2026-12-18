// Read-only loopback server for the review UI and the already-built game.
import { createServer } from 'node:http'
import { createReadStream, realpathSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { extname, resolve, sep } from 'node:path'
import { spawn } from 'node:child_process'
const dir = fileURLToPath(new URL('./', import.meta.url))
const game = realpathSync(resolve(dir, '../../dist'))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
}
if (!statSync(resolve(game, 'index.html')).isFile()) throw Error('缺少游戏 dist 目录')
const server = createServer((req, res) => {
  const deny = () => {
    res.writeHead(404)
    res.end()
  }
  try {
    if (!['GET', 'HEAD'].includes(req.method) || req.headers.host !== serverUrl.host) return deny()
    const name = decodeURIComponent(new URL(req.url, serverUrl).pathname)
    const path = name === '/' ? '评审.html' : name.slice(1)
    const root = path.startsWith('game/')
      ? game
      : path.startsWith('ui/')
        ? realpathSync(resolve(dir, 'ui'))
        : null
    if (!root && path !== '评审.html') return deny()
    const file = root ? realpathSync(resolve(root, path.slice(path.indexOf('/') + 1))) : resolve(dir, path)
    if (root && !file.startsWith(root + sep)) return deny()
    const stat = statSync(file)
    if (!stat.isFile()) return deny()
    const headers = {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "frame-ancestors 'self'",
    }
    const m = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    const start = m ? Number(m[1]) : 0,
      end = m && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1
    if (end < start || start >= stat.size) {
      res.writeHead(416)
      res.end()
      return
    }
    if (m) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size
    headers['Content-Length'] = end - start + 1
    res.writeHead(m ? 206 : 200, headers)
    if (req.method === 'HEAD') return res.end()
    const fileStream = createReadStream(file, { start, end })
    res.on('close', () => fileStream.destroy())
    fileStream.on('error', () => res.destroy()).pipe(res)
  } catch {
    deny()
  }
})
let serverUrl
if (process.argv.includes('--session')) {
  // A temporary review link expires after one hour without a local page or asset request.
  const expiry = setTimeout(() => server.close(), 3600000)
  server.on('request', (req) => {
    if (req.headers.host === serverUrl.host) expiry.refresh()
  })
}
server.listen(0, '127.0.0.1', () => {
  serverUrl = new URL('http://127.0.0.1:' + server.address().port + '/?drive')
  console.log(serverUrl.href)
  console.log('数字长沙 PC 评审 · 在手柄页按 L3 进入震动反馈，按 Y 试驾。关闭此窗口停止服务。')
  if (process.platform === 'win32' && !process.argv.includes('--test') && !process.argv.includes('--session'))
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', serverUrl.href], {
      windowsHide: true,
      stdio: 'ignore',
    })
})
