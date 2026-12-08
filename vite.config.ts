import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const isPrerender = process.env.PRERENDER === 'true';
  
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
    build: {
      // Navegadores objetivo: ES2022 permite a esbuild emitir menos transpilación
      // (menos bytes) y coincide con lo que ya asumen React 19 y Vite 6 (N-05/F-16).
      target: 'es2022',
      // Configuración para SSR/SSG
      ssr: isPrerender,
      rollupOptions: {
        input: isPrerender ? {
          main: path.resolve(__dirname, 'index.html'),
        } : undefined,
        // Chunks de vendor explícitos: sin esto todo el código de node_modules
        // cae en el bundle de entrada (1,4 MB). Separarlos permite cachear los
        // vendors entre despliegues y bajar el JS crítico de la primera carga.
        output: isPrerender ? undefined : {
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) {
              return 'vendor-react';
            }
            if (/[\\/]node_modules[\\/](motion|framer-motion|lucide-react)[\\/]/.test(id)) {
              return 'vendor-ui';
            }
            if (/[\\/]node_modules[\\/](react-markdown|rehype-[^\\/]+|remark-[^\\/]+|unified|micromark[^\\/]*|mdast[^\\/]*|hast[^\\/]*)[\\/]/.test(id)) {
              return 'vendor-markdown';
            }
            return 'vendor';
          },
        },
      },
      // Prerender routes para SEO
      ...(isPrerender && {
        ssrManifest: true,
      }),
    },
    // Configuración de prerender
    ssr: {
      noExternal: ['react', 'react-dom', 'react-router-dom'],
    },
  };
});
