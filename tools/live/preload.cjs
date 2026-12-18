const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('host', {
  action: (key) => {
    if (['fullscreen', 'quit', 'capture', 'release'].includes(key)) ipcRenderer.send('xiang-action', key)
  },
  begin: (n, on) => ipcRenderer.sendSync('xiang-begin', n, on),
  pose: (values) => ipcRenderer.send('xiang-pose', values),
  rumble: (slot, low, high, ms) => ipcRenderer.send('xiang-rumble', slot, low, high, ms),
  pads: (fn) => {
    ipcRenderer.on('xiang-pads', (_, packet) => fn(packet))
    ipcRenderer.send('xiang-action', 'pads')
  },
  look: (fn) => ipcRenderer.on('xiang-look', (_, x, y) => fn(x, y)),
  status: (fn) => ipcRenderer.on('xiang-result', (_, detail) => fn(detail)),
})
