import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `npm run dev:full` runs the interior API on :4173 next to Vite; plain `npm run dev` just shows the offline notice.
  server: { proxy: { '/api': { target: 'http://127.0.0.1:4173', changeOrigin: false } } },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/') || id.includes('node_modules/@react-three/')) {
            return 'vendor-three';
          }
        },
      },
    },
  },
})
