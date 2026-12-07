/**
 * Errands from home on the game's own Vite servers (ft_Y_17): the dev server and the `start:local` preview server get the
 * game's home calls (`/home-api/`), and the home port (4174 for `start:local`'s 4173, as in the release; the game's port
 * plus 1000 for the dev and test servers, clear of the ports Vite falls back to) opens while the helper is on. The state file is `PIANOR_HOME_FILE` (`start:local` names the one in Pianor's own folder), else a
 * development copy under `node_modules/.cache`, so the dev server and the end-to-end tests never touch a family's file.
 * The release zip does the same in `tools/release/windows/pianor.ps1`.
 * The parent's page (`src/home/`) is built on its own into the build's `home/` folder, one script and one stylesheet, so the
 * home port can serve that folder and nothing of the game; the dev server builds it into the cache once as it starts.
 */
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Server } from 'node:http';
import { build, type Plugin } from 'vite';
import { note } from '../start-local/serverLog.ts';
import { HomeServer, type PhotoInbox } from './server.ts';

/** Builds the parent's page into `outDir`: `index.html`, `page.js`, `page.css`. */
export async function buildHomePage(outDir: string): Promise<void> {
  await build({
    configFile: false, root: resolve('src/home'), base: './', logLevel: 'warn',
    build: {
      outDir, emptyOutDir: true, assetsDir: '', modulePreload: false, copyPublicDir: false,
      rolldownOptions: { output: { entryFileNames: 'page.js', assetFileNames: 'page[extname]', codeSplitting: false } },
    },
  });
}

/** `photos`: where a phone's sheet photo goes (the photo plugin's queue); without it the home port takes no photos. */
export function homePlugin(photos?: { target: PhotoInbox | null }): Plugin {
  let outDir = 'dist';
  let command: 'build' | 'serve' = 'serve';
  let dev = false;
  let home: HomeServer | null = null;
  const dataFile = process.env['PIANOR_HOME_FILE'] ?? resolve('node_modules/.cache/pianor-home/home.json');
  /** Once the game's server listens: its real port names the home port. */
  const begin = async (http: Server, quit?: () => void) => {
    const port = (http.address() as { port: number }).port;
    const homePort = port === 4173 ? 4174 : port + 1000;
    http.once('close', () => void home?.close());
    let pageDir = join(resolve(outDir), 'home');
    if (dev) {
      pageDir = resolve('node_modules/.cache/pianor-home/page');
      try {
        await buildHomePage(pageDir);
        devPage = pageDir;
      } catch (e) {
        console.warn(`errands from home: the parent's page did not build (${(e as Error).message})`);
      }
    }
    home = new HomeServer({
      dataFile, pageDir, localPort: port, homePort, ...(quit ? { quit } : {}),
      ...(photos ? { photos: { add: (name: string, title: string, bytes: Uint8Array) => photos.target?.add(name, title, bytes) ?? false, waiting: () => photos.target?.waiting() ?? 0 } } : {}),
    });
    try {
      await home.start();
    } catch (e) {
      console.warn(`errands from home: the home port ${homePort} did not open (${(e as Error).message})`);
    }
  };
  /** The dev server's copy of the parent's page, for the power user's desk (ft_Y_17.AC27); the preview and the release serve `home/` from the build. */
  let devPage = '';
  const handler = (req: Parameters<HomeServer['local']>[0], res: Parameters<HomeServer['local']>[1], next: () => void) => {
    if (devPage && req.method === 'GET') {
      const file = /^\/home\/(index\.html|page\.js|page\.css)(?:\?|$)/u.exec(req.url ?? '')?.[1];
      if (file) {
        res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'no-referrer');
        // as the home port serves it (SEC-13)
        if (file === 'index.html') res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'self'");
        void readFile(join(devPage, file)).then((bytes) => res.end(bytes)).catch(() => next());
        return;
      }
    }
    if (!home) return next();
    // `local` answers its own errors; a failure of that answer (a connection gone) must not become an unhandled rejection
    home.local(req, res, next).catch(() => res.destroy());
  };
  return {
    name: 'pianor-home',
    configResolved(config) {
      outDir = config.build.outDir;
      command = config.command;
    },
    async closeBundle() {
      // the game's production build (not the dev server, not the tests): the parent's page beside it
      if (command === 'build' && !process.env['VITEST']) await buildHomePage(join(resolve(outDir), 'home'));
    },
    configureServer(server) {
      dev = true;
      server.middlewares.use(handler);
      const http = server.httpServer as Server | null;
      http?.once('listening', () => void begin(http).catch((e: unknown) => note('home-error', e instanceof Error ? e.message : String(e))));
    },
    configurePreviewServer(preview) {
      preview.middlewares.use(handler);
      const http = preview.httpServer as Server;
      // `start:local` is the whole program: the main menu's door ends it (the dev server never does)
      http.once('listening', () => void begin(http, () => {
        note('quit', 'the main menu door asked the server to stop');
        process.exit(0);
      }).catch((e: unknown) => note('home-error', e instanceof Error ? e.message : String(e))));
    },
  };
}
