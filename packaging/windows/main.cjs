const { app, BrowserWindow, session, net } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const origin = 'https://xiang.invalid'
const root = path.join(__dirname, 'dist')
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(async () => {
  session.defaultSession.protocol.handle('https', request => {
    const u = new URL(request.url)
    const file = path.resolve(root, '.' + decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))
    if (u.origin !== origin || !file.startsWith(root + path.sep)) return new Response(null, {status: 403})
    return net.fetch(pathToFileURL(file).href, {headers: request.headers})
  })
  const win = new BrowserWindow({width: 1440, height: 900, autoHideMenuBar: true,
    backgroundColor: '#111726', webPreferences: {sandbox: true, contextIsolation: true, nodeIntegration: false}})
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}))
  win.webContents.on('will-navigate', (e,url) => {if (new URL(url).origin !== origin) e.preventDefault()})
  app.on('second-instance', () => {if (win.isMinimized()) win.restore(); win.focus()})
  await win.loadURL(origin + '/')
})
app.on('window-all-closed', () => app.quit())
