import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { scanLocalAiUsage } from './scripts/localScannerCore.ts';

function localAiScannerPlugin(): Plugin {
  const handler = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const reqUrl = req.url ?? '';
    if (!reqUrl.startsWith('/api/local-scan')) {
      next();
      return;
    }
    void (async () => {
      try {
        const url = new URL(reqUrl, 'http://127.0.0.1');
        const yearParam = Number(url.searchParams.get('year') ?? 2026);
        const includeRecent = url.searchParams.get('includeRecent') !== '0';
        const payload = await scanLocalAiUsage(
          Number.isFinite(yearParam) ? yearParam : 2026,
          includeRecent
        );
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(payload));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            error: error instanceof Error ? error.message : 'Local scan failed',
          })
        );
      }
    })();
  };

  return {
    name: 'recapai-local-scanner-api',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), localAiScannerPlugin()],
  server: {
    port: 5173,
  },
});
