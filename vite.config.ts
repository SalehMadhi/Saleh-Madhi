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
        target: 'http://localhost',
        changeOrigin: true,
        router: (req: any) => {
          // URL format: /iptv-api/{base64_host}/actual/path
          const match = req.url?.match(/^\/iptv-api\/([A-Za-z0-9_-]+={0,2})\//);
          if (match) {
            try {
              return atob(match[1]);
            } catch {}
          }
          return 'http://localhost';
        },
        rewrite: (p: string) => {
          // Remove /iptv-api/{base64_host} prefix, keep the rest
          return p.replace(/^\/iptv-api\/[A-Za-z0-9_-]+={0,2}/, '');
        },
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
