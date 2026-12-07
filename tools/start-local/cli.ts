import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { preview } from 'vite';
import { appWindowArgs, browserCandidates, isPath, profileDir } from './browser.ts';
import { ServerLog, useLog, watchProcess } from './serverLog.ts';

// `npm run start:local` (ft_0_14, d068, d105): after `vite build`, serve the build on 127.0.0.1:4173 and open it as Pianor's own
// window: Edge (or Chrome) in app mode, full screen, with a browser profile of its own. Stop it with Ctrl+C.
const HOST = '127.0.0.1';
const PORT = 4173;
const url = `http://${HOST}:${PORT}/`;

const profile = profileDir(process.platform, process.env, homedir());
// errands from home (ft_Y_17): the home state file in Pianor's own folder, beside the browser profile; the home port is 4174
process.env['PIANOR_HOME_FILE'] ??= join(dirname(profile), 'home.json');

// the server log beside the home file: what the last run ended with, then this run's start (what to look for: docs/commands.md)
const log = new ServerLog(join(dirname(profile), 'server.log'));
const before = log.lastRun();
if (before && !before.clean) console.log(`The last run did not end the usual way: its last sign of life was ${before.lastSign}. The log: ${log.file}`);
log.rotate();
log.write('start', { pid: process.pid, node: process.version, platform: process.platform, url });
useLog(log);
watchProcess(log, process);

let server: Awaited<ReturnType<typeof preview>>;
try {
  server = await preview({ preview: { host: HOST, port: PORT, strictPort: true, open: false } });
} catch (e) {
  // most often the port: another Pianor (or something else) is already on 4173
  log.write('start-failed', { message: e instanceof Error ? e.message : String(e) });
  console.error(`Pianor's server did not start: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
server.httpServer.on('close', () => log.write('http-closed'));
server.httpServer.on('error', (e: Error) => log.write('http-error', { message: e.message }));
server.printUrls();
console.log(`Server log: ${log.file}`);

/** Start the first candidate that runs. */
function openBrowser(candidates: string[]): void {
  const [next, ...rest] = candidates;
  if (next === undefined) {
    console.log(`No Edge or Chrome found: open ${url} in one and press F11.`);
    return;
  }
  if (isPath(next) && !existsSync(next)) return openBrowser(rest);
  const child = spawn(next, appWindowArgs(url, profile), { detached: true, stdio: 'ignore' });
  child.on('error', () => openBrowser(rest));
  child.on('spawn', () => {
    console.log(`Opened ${url} as its own window (browser profile: ${profile}).`);
    child.unref();
  });
}

openBrowser(browserCandidates(process.platform, process.env));
