import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const capacitor = mode === 'capacitor'
  const base = capacitor ? './' : (process.env.VITE_BASE ?? './')

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        disable: capacitor,
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
        manifest: {
          name: 'Вдвоём',
          short_name: 'Вдвоём',
          description: 'Места, совпадения и общее расписание для двоих',
          lang: 'ru',
          start_url: './',
          scope: './',
          display: 'standalone',
          background_color: '#f6f1e7',
          theme_color: '#c2410c',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(root, 'src'),
      },
    },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  }
})
