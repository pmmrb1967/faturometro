/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { headersFile } from './security-headers.ts';
import { PROJECT_SYNC_URL } from './src/sync/default-server.ts';

/** dist/_headers: CSP and other security headers for Cloudflare (security-headers.ts). */
function securityHeaders(syncUrl: string): Plugin {
  return {
    name: 'faturometro-security-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile(syncUrl) });
    },
  };
}

/** Short commit of the build, shown in Settings so it is clear which version is running. */
function buildCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig(({ mode }) => ({
  define: {
    __APP_COMMIT__: JSON.stringify(buildCommit()),
    __APP_BUILT__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    react(),
    securityHeaders(loadEnv(mode, process.cwd(), 'VITE_').VITE_SYNC_URL || PROJECT_SYNC_URL),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Faturómetro',
        short_name: 'Faturómetro',
        description: 'As despesas e as faturas da casa, sem os teus dados saírem do dispositivo.',
        lang: 'pt-PT',
        // The app's identity: without it, it was start_url ('/app' when installed first), and
        // changing start_url would make browsers see another app and keep the old one.
        id: '/app',
        // The landing page picks the right next step: open the app, sign in or continue.
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f6f7f4',
        theme_color: '#1f5c4a',
        // Lets the app ask the browser whether it is already installed here (src/app/install.ts).
        related_applications: [{ platform: 'webapp', url: '/manifest.webmanifest' }],
        // "Share → Faturómetro" from email or file apps (handled in public/share-target.js).
        share_target: {
          action: '/app/partilhar',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            files: [
              {
                name: 'file',
                accept: ['application/pdf', '.pdf', 'image/jpeg', 'image/png', 'image/webp'],
              },
            ],
          },
        },
        // "Open with → Faturómetro" on a computer (installed app in Chrome or Edge; src/app/opened-files.ts).
        file_handlers: [
          {
            action: '/app/faturas',
            accept: {
              'application/pdf': ['.pdf'],
              'image/jpeg': ['.jpg', '.jpeg'],
              'image/png': ['.png'],
              'image/webp': ['.webp'],
            },
          },
        ],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,wasm,woff2}'],
        // The QR writer (about 650 kB) is only for invites to the family share, made online:
        // not downloaded by every install.
        globIgnores: ['**/zxing_writer*.wasm'],
        importScripts: ['share-target.js'],
        // The Microsoft sign-in return page must load itself, never the app (src/cloud/auth-redirect.ts).
        navigateFallbackDenylist: [/^\/auth-redirect\.html/],
        // ERSE offers (about 4 MB, refreshed weekly): fetched when the comparator opens, then
        // cached. The URL carries the format version (OFFERS_URL), so an update never reads an
        // older cached file.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'erse-data' },
          },
        ],
      },
    }),
  ],
  build: {
    // Pages load in their own files (src/app/lazy-page.ts), but the CSS stays in one file:
    // classes are shared across features, and a page must never show before its styles.
    cssCodeSplit: false,
    rollupOptions: {
      input: { main: 'index.html', 'auth-redirect': 'auth-redirect.html' },
    },
  },
  // HTTPS tunnel for testing on a phone (pnpm tunnel); see README.
  server: { allowedHosts: ['.trycloudflare.com'] },
  preview: { allowedHosts: ['.trycloudflare.com'] },
  test: {
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'scripts/**/*.test.ts',
      'server/**/*.test.ts',
      'worker/**/*.test.ts',
    ],
  },
}));
