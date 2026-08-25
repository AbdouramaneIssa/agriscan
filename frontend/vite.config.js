import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['leaf.svg', 'apple-touch-icon.png', 'hero.jpg'],
      manifest: {
        name: 'AgriScan — Diagnostic des cultures',
        short_name: 'AgriScan',
        description: "Détection des maladies du maïs et du manioc par IA : diagnostic instantané, conseils agronomiques et assistant IA.",
        lang: 'fr',
        theme_color: '#16a34a',
        background_color: '#f8faf7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['agriculture', 'productivity', 'utilities'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Ne pas mettre en cache les appels API/Firebase/Gemini (contenu dynamique)
        navigateFallbackDenylist: [/^\/api/, /^\/predict/, /^\/chat/, /^\/rapport/],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            // Cache des polices Google
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false, // le SW ne tourne pas en dev pour éviter les soucis de cache
      },
    }),
  ],
})
