import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import http from "http";
import https from "https";
import { URL } from "url";

function iptvProxyPlugin(): Plugin {
  return {
    name: 'iptv-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/iptv-api/')) return next();

        // URL format: /iptv-api/{base64_host}/actual/path?query
        const afterPrefix = req.url.slice('/iptv-api/'.length);
        const slashIndex = afterPrefix.indexOf('/');
        if (slashIndex === -1) {
          res.writeHead(400);
          res.end('Invalid proxy URL format');
          return;
        }

        const encodedHost = afterPrefix.slice(0, slashIndex);
        const restPath = afterPrefix.slice(slashIndex); // includes leading /

        let targetHost: string;
        try {
          targetHost = Buffer.from(encodedHost, 'base64').toString('utf-8');
        } catch {
          res.writeHead(400);
          res.end('Invalid base64 host');
          return;
        }

        let targetUrl: URL;
        try {
          targetUrl = new URL(restPath, targetHost);
        } catch {
          res.writeHead(400);
          res.end('Invalid target URL');
          return;
        }

        const isHttps = targetUrl.protocol === 'https:';
        const transport = isHttps ? https : http;

        const proxyReq = transport.request(
          targetUrl.href,
          {
            method: req.method || 'GET',
            headers: {
              ...req.headers,
              host: targetUrl.host,
            },
          },
          (proxyRes) => {
            // Forward status and headers
            const headers = { ...proxyRes.headers };
            // Remove security headers that block cross-origin
            delete headers['x-frame-options'];
            delete headers['content-security-policy'];
            res.writeHead(proxyRes.statusCode || 200, headers);
            proxyRes.pipe(res);
          }
        );

        proxyReq.on('error', (err) => {
          console.error('Proxy error:', err.message);
          if (!res.headersSent) {
            res.writeHead(502);
            res.end(`Proxy error: ${err.message}`);
          }
        });

        // Pipe request body for POST requests
        req.pipe(proxyReq);
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    iptvProxyPlugin(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
