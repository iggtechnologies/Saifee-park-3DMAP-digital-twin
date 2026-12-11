import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Saifee Park 3D Digital Twin',
        short_name: 'Saifee Park 3D',
        description: 'Explore the complete Saifee Park 3D neighbourhood digital twin.',
        theme_color: '#0f172a',
        background_color: '#020617',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        orientation: 'any',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024, // 15MB limit for 3D models
        globPatterns: ['**/*.{js,css,html,ico,png,svg,glb,geojson}'],
        // The 7 MB Madresa interior scan is lazy-loaded when Interior View opens. Keep it out of the install-time
        // precache (it would be downloaded for every visitor); it is cached at runtime after the first open instead.
        globIgnores: ['models/madresa_scan.glb'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === '/models/madresa_scan.glb',
            handler: 'CacheFirst',
            options: {
              cacheName: 'saifee-interior-scan',
              expiration: { maxEntries: 1 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\//i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'saifee-satellite-tiles',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },

    }),
  ],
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
