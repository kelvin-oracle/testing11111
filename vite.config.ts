
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import Sitemap from 'vite-plugin-sitemap';

// Fix: Manually define __dirname for ESM environments
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    // We load env to check other vars if needed, but we do NOT expose secrets anymore
    const env = loadEnv(mode, '.', '');
    return {
      // Use '/' to support nested routes with BrowserRouter
      base: '/', 
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        tailwindcss(),
        react(),
        Sitemap({
          hostname: 'https://civil.kelvinsunday.site',
          dynamicRoutes: ['/policies', '/download-app'],
          outDir: 'dist',
          generateRobotsTxt: false
        })
      ],
      define: {
        // Removed process.env.API_KEY injection for security
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
          external: ['electron', /^electron\/.*/],
          output: {
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('katex') || id.includes('rehype-katex') || id.includes('remark-math') || id.includes('remark-gfm')) {
                  return 'vendor-katex';
                }
                if (id.includes('xlsx')) {
                  return 'vendor-xlsx';
                }
                if (id.includes('recharts') || id.includes('d3-')) {
                  return 'vendor-charts';
                }
                if (id.includes('docx') || id.includes('jspdf') || id.includes('html2canvas') || id.includes('jszip')) {
                  return 'vendor-docs';
                }
                if (id.includes('@supabase')) {
                  return 'vendor-supabase';
                }
                if (id.includes('lucide-react')) {
                  return 'vendor-icons';
                }
                if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
                  return 'vendor-react';
                }
              }
            }
          }
        }
      },
      optimizeDeps: {
        exclude: ['electron']
      }
    };
});
