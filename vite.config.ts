import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    rollupOptions: { input: { index: 'index.html', editor: 'editor.html' } },
    target: 'es2022',
    chunkSizeWarningLimit: 4400,
  },
  worker: { format: 'es' },
})
