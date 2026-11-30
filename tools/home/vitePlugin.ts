/**
 * Errands from home on the game's own Vite servers (ft_Y_17): the dev server and the `start:local` preview server get the
 * game's home calls (`/home-api/`), and the home port (4174 for `start:local`'s 4173, as in the release; the game's port
 * plus 1000 for the dev and test servers, clear of the ports Vite falls back to) opens while the helper is on. The state file is `PIANOR_HOME_FILE` (`start:local` names the one in Pianor's own folder), else a
 * development copy under `node_modules/.cache`, so the dev server and the end-to-end tests never touch a family's file.
 * The release zip does the same in `tools/release/windows/pianor.ps1`.
 */
import { join, resolve } from 'node:path';
import type { Server } from 'node:http';
import type { Plugin } from 'vite';
import { HomeServer } from './server.ts';

export function homePlugin(): Plugin {
  let outDir = 'dist';
  let home: HomeServer | null = null;
  const dataFile = process.env['PIANOR_HOME_FILE'] ?? resolve('node_modules/.cache/pianor-home/home.json');
  /** Once the game's server listens: its real port names the home port. */
  const begin = async (http: Server) => {
    const port = (http.address() as { port: number }).port;
    const homePort = port === 4173 ? 4174 : port + 1000;
    http.once('close', () => void home?.close());
    home = new HomeServer({ dataFile, pageDir: join(resolve(outDir), 'home'), localPort: port, homePort });
    try {
      await home.start();
    } catch (e) {
      console.warn(`errands from home: the home port ${homePort} did not open (${(e as Error).message})`);
    }
  };
  const handler = (req: Parameters<HomeServer['local']>[0], res: Parameters<HomeServer['local']>[1], next: () => void) => {
    if (!home) return next();
    void home.local(req, res, next);
  };
  return {
    name: 'pianor-home',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configureServer(dev) {
      dev.middlewares.use(handler);
      const http = dev.httpServer as Server | null;
      http?.once('listening', () => void begin(http));
    },
    configurePreviewServer(preview) {
      preview.middlewares.use(handler);
      const http = preview.httpServer as Server;
      http.once('listening', () => void begin(http));
    },
  };
}
