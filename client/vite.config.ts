import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function previewCacheHeaders(): Plugin {
  return {
    name: 'preview-cache-headers',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '/').split('?')[0];
        if (url.startsWith('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (url === '/' || url === '/index.html') {
          res.setHeader('Cache-Control', 'public, no-cache');
        } else if (
          /\.(pdf|png|svg|ico|webmanifest)$/i.test(url)
        ) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), previewCacheHeaders()],
  // Written as React, shipped as Preact: the page needs nothing that only React has, and it is a seventh of the size.
  resolve: {
    alias: {
      'react-dom/server': 'preact-render-to-string',
      'react-dom/client': 'preact/compat/client',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
      'react/jsx-dev-runtime': 'preact/jsx-runtime',
      react: 'preact/compat',
    },
  },
  assetsInclude: ['**/*.bin'],
  ssr: { noExternal: ['react', 'react-dom', 'preact', 'preact-render-to-string'] },
  build: {
    cssMinify: true,
    target: 'es2022',
  },
});
