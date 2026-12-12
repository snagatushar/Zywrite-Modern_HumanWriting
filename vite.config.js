import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const isNativeApp = mode === 'native' || process.env.VITE_APP_TARGET === 'native';

  return {
    base: isNativeApp ? './' : '/',
    plugins: [
      react(),
      VitePWA({
        disable: isNativeApp,
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'Zywrite — Modern Human Notes Maker',
          short_name: 'Zywrite',
          description:
            'Turn pasted text into authentic handwritten notes with inline diagrams, subject folders, and offline local PC storage.',
          theme_color: '#1e3a8a',
          background_color: '#fdfbf7',
          display: 'standalone',
          start_url: '/',
          icons: [
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        },
      }),
    ],
  };
});
