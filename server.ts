import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {createApiApp} from './server/apiApp.ts';

const currentModulePath =
  typeof import.meta !== 'undefined' && typeof import.meta.url === 'string'
    ? path.resolve(fileURLToPath(import.meta.url))
    : '';
const serverDir = currentModulePath ? path.dirname(currentModulePath) : process.cwd();
const rawPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
const PORT =
  defaultAppPort || (rawPort && rawPort !== nginxPort ? rawPort : 3000);
const IS_VERCEL = Boolean(process.env.VERCEL);

export async function createApp(options: {attachFrontend?: boolean} = {attachFrontend: true}) {
  const app = createApiApp({
    dataDir: IS_VERCEL ? undefined : path.resolve(serverDir, '.data'),
  });

  if (options.attachFrontend !== false && !IS_VERCEL) {
    if (process.env.NODE_ENV !== 'production') {
      const vitePkg = 'vite';
      const {createServer: createViteServer} = (await import(
        /* @vite-ignore */ vitePkg
      )) as typeof import('vite');
      const vite = await createViteServer({
        server: {middlewareMode: true},
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(serverDir, 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.sendFile(indexFile);
        } else {
          res.status(404).send('Build output not found.');
        }
      });
    }
  }

  return app;
}

async function startServer() {
  const app = await createApp({attachFrontend: true});
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

const isDirectEntry =
  !IS_VERCEL &&
  Boolean(process.argv[1]) &&
  Boolean(currentModulePath) &&
  path.resolve(process.argv[1]) === currentModulePath;

if (isDirectEntry) {
  startServer();
}
