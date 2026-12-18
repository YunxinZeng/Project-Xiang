import { spawn } from 'node:child_process'
import { existsSync, createReadStream, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url)),
  home = join(root, 'artifacts/rtx/live')
const manifest = join(home, 'installed.json')
const exe = join(home, 'runtime/electron.exe')
let running = false
export function installed() {
  return (
    process.platform === 'win32' &&
    existsSync(manifest) &&
    existsSync(exe) &&
    existsSync(join(home, 'bin/XiangLive.exe'))
  )
}
export async function launch(options = []) {
  if (running) return
  running = true
  try {
    const index = JSON.parse(readFileSync(manifest, 'utf8'))
    const required = [
      'bin/mesh.dxil',
      'bin/shade.dxil',
      'bin/city.tri',
      'bin/XiangLive.exe',
      'bin/XiangNGX.dll',
      ...[
        'sl.interposer.dll',
        'sl.common.dll',
        'sl.pcl.dll',
        'sl.reflex.dll',
        'nvngx_dlssg.dll',
        'nvngx_dlssd.dll',
      ].map((f) => 'bin/' + f),
      'bin/nvngx_dlss.dll',
      'runtime/electron.exe',
      'runtime/resources/default_app.asar',
    ]
    if (existsSync(join(home, 'bin/nvngx_dlssnr.dll'))) required.push('bin/nvngx_dlssnr.dll')
    for (const file of required) {
      const hash = createHash('sha256')
      for await (const chunk of createReadStream(join(home, file))) hash.update(chunk)
      if (hash.digest('hex') !== index[file]) throw Error('RTX 文件校验失败 ' + file)
    }
    const child = spawn(exe, ['tools/live/main.cjs', ...options], {
      cwd: root,
      stdio: 'ignore',
      windowsHide: true,
    })
    child.once('exit', () => {
      running = false
    })
    await new Promise((ok, reject) => {
      child.once('spawn', ok)
      child.once('error', reject)
    })
    return child
  } catch (e) {
    running = false
    throw e
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = process.argv
    .slice(2)
    .filter((a) =>
      [
        '--wide',
        '--small',
        '--test',
        '--visible',
        '--flow',
        '--bench',
        '--pad',
        '--world',
        '--rays',
        '--atelier',
        '--compare',
        '--matrix',
      ].includes(a),
    )
  const child = await launch(opts)
  child?.once('exit', (code) => {
    process.exitCode = code ?? 1
  })
}
