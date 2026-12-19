import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1100,
    rolldownOptions: { input: { game: 'index.html', editor: 'editor.html' } },
  },
})
