import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  // Relative paths work on any GitHub Pages address, whatever the repository is called.
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 900 },
  plugins: [
    react(),
    // "single" builds one self-contained page, used for shareable previews.
    mode === 'single'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['icon.svg'],
          workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
          manifest: {
            name: 'Knitting Project',
            short_name: 'Knitting',
            description: 'Disegna schemi di maglia ai ferri e guarda subito il tessuto.',
            lang: 'it',
            display: 'standalone',
            start_url: '.',
            scope: '.',
            theme_color: '#4a1531',
            background_color: '#4a1531',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
  ],
}))
