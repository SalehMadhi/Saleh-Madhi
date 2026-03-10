import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: {
      '/iptv-api': {
        target: 'http://localhost', // fallback, overridden by router
        changeOrigin: true,
        router: (req: any) => {
          // Extract target host from X-Target-Host header
          const targetHost = req.headers?.['x-target-host'];
          if (targetHost) {
            return targetHost;
          }
          return 'http://localhost';
        },
        rewrite: (p: string) => p.replace(/^\/iptv-api/, ''),
        configure: (proxy) => {
          proxy.on('error', (err) => {
            console.log('proxy error', err);
          });
        },
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
