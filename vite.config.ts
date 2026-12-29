import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import app from './package.json' with { type: 'json' }

// `vite build --mode android` makes the copy that goes inside the Android app. It needs no service worker.
export default defineConfig(({ mode }) => ({
  base: mode === 'android' ? '/' : '/chatukcha/',
  build: { outDir: mode === 'android' ? 'dist-android' : 'dist', target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 1800 },
  define: { __APP_VERSION__: JSON.stringify(app.version) },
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
        background_color: '#28404e',
        theme_color: '#28404e',
        categories: ['games'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        // Only a name with a fingerprint in it can be trusted never to change. Everything else is compared by contents.
        dontCacheBustURLsMatching: /^assets\/.+-[\w-]{8}\.\w+$/,
        globPatterns: ['**/*.{js,css,html,png,xml,json,m4a,woff}'],
        // The tunes are most of the weight. They are saved right after the game itself, so that it opens offline much sooner.
        globIgnores: ['**/assets/{music,heat}-*.m4a', 'android/**'],
        // The download page for the Android app is a page of its own.
        navigateFallbackDenylist: [/\/android\//],
        runtimeCaching: [{
          urlPattern: /\/assets\/(music|heat)-.+\.m4a$/,
          handler: 'CacheFirst',
          options: { cacheName: 'tunes', expiration: { maxEntries: 14 }, cacheableResponse: { statuses: [200] } },
        }],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
}))
