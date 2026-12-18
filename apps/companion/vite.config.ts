import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { cloudflare } from '@cloudflare/vite-plugin';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    VitePWA({
      registerType: 'prompt',
      injectRegister: null,

      manifest: {
        id: '/',
        name: 'Last Arc: Tactics Analogue — Character Companion',
        short_name: 'Last Arc',

        description:
          'Your digital companion for Last Arc: Tactics Analogue',

        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',

        theme_color: '#090d16',
        background_color: '#090d16',

        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },

      workbox: {
        cleanupOutdatedCaches: true,

        skipWaiting: false,
        clientsClaim: false,

        navigateFallback: 'index.html',

        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,webp,jpg,jpeg,avif,woff2}',
        ],
      },
    }),

    cloudflare(),
  ],

  define: {
    __APP_VERSION__: JSON.stringify(
      `v${packageJson.version}`,
    ),
  },
});