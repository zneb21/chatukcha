import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// `vite build --mode android` makes the copy that goes inside the Android app. It needs no service worker.
export default defineConfig(({ mode }) => ({
  base: mode === 'android' ? '/' : '/chatukcha/',
  build: { outDir: mode === 'android' ? 'dist-android' : 'dist', target: 'es2023', chunkSizeWarningLimit: 1800 },
  plugins: [
    VitePWA({
      disable: mode === 'android',
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        id: '/chatukcha/',
        name: 'Cha Tuk Chak',
        short_name: 'CTC',
        description: 'A cozy pixel-art Thai tea shop. Unofficial fan project.',
        display: 'standalone',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#2e1f2f',
        theme_color: '#2e1f2f',
        categories: ['games'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,png,xml,json,m4a,woff}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
}))
