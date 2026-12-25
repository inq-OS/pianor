import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

// `tsx tools/e2e/serve-cli.ts <folder> <port> <servers>`: builds the game for the browser tests into <folder> and serves it on
// <port> and the next ones, a server for each browser (playwright.config.ts starts this). Each keeps its home book (ft_Y_17) in
// a file of its own, new for every run, so two tests side by side never write one book; so with the folder of its bug reports (ft_1_16).
const [folder = 'build/e2e', port = '5180', servers = '1'] = process.argv.slice(2);
const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');

const built = spawnSync(process.execPath, [vite, 'build', '--mode', 'development', '--outDir', folder, '--emptyOutDir', '--logLevel', 'warn'], { stdio: 'inherit' });
if (built.status !== 0) process.exit(built.status ?? 1);

const books = resolve('node_modules/.cache/pianor-e2e');
mkdirSync(books, { recursive: true });

const children = new Set<ReturnType<typeof spawn>>();
const stop = (code: number): never => {
  for (const c of children) c.kill();
  process.exit(code);
};

/** Resolves once the server on `at` answers. Vite's lock is for two servers by mistake; these only read the folder. */
async function serve(at: number): Promise<void> {
  const book = join(books, `home-${at}.json`), reports = join(books, `reports-${at}`);
  rmSync(book, { force: true });
  rmSync(reports, { force: true, recursive: true });
  const child = spawn(process.execPath, [vite, 'preview', '--mode', 'development', '--outDir', folder, '--port', String(at), '--strictPort', '--bypass-lock'], { stdio: 'inherit', env: { ...process.env, PIANOR_HOME_FILE: book, PIANOR_REPORTS: reports } });
  children.add(child);
  // a port somebody holds ends that server, and with it the run
  child.once('exit', (code) => stop(code || 1));
  while (!(await fetch(`http://localhost:${at}/`).then((r) => r.ok).catch(() => false))) await new Promise((done) => setTimeout(done, 100));
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stop(0));
// Playwright waits for the first port only: it opens last
await Promise.all(Array.from({ length: Number(servers) - 1 }, (_, i) => serve(Number(port) + 1 + i)));
await serve(Number(port));
