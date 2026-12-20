import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const root = dirname(fileURLToPath(import.meta.url));

function readVersion(): string {
  try {
    const text = readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8');
    return text.match(/^Aktualna wersja:\s*(\d+\.\d+\.\d+)\s*$/m)?.[1] ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/** Wstrzykuje numer wersji (z CHANGELOG.md) do index.html — splash screen. */
function htmlVersionPlugin() {
  const version = readVersion();
  return {
    name: 'salva-html-version',
    transformIndexHtml(html: string) {
      return html.replaceAll('%APP_VERSION%', version);
    },
  };
}

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(root, 'src'),
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(readVersion()),
  },
  build: {
    // MapLibre GL to większość pojedynczego chunka aplikacji.
    chunkSizeWarningLimit: 1600,
  },
  plugins: [
    htmlVersionPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'maplibre-gl-worker.mjs'],
      manifest: {
        name: 'Salva — komputer balistyczny',
        short_name: 'Salva',
        description:
          'Mobilny symulator komputera balistycznego: mapa, siatki MGRS/UTM/WGS84, GPS i losowy ostrzał obszarowy.',
        lang: 'pl',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0a0a0a',
        theme_color: '#0a0a0a',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'salva-osm-tiles',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/s3\.amazonaws\.com\/elevation-tiles-prod\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'salva-dem-tiles',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 3050,
  },
});
