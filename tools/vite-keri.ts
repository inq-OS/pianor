import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { build } from 'esbuild';
import type { Plugin } from 'vite';
import { paintedFrom } from './art/paintSources.ts';
import { closedPictures, KERI_PICTURES, paintOne, partsOf, PICTURE_ENTRIES, PRIVATE_PORTRAIT_FILE, privatePortraitFile, shippedWorld, WORLD_FILE } from './keri-painters.ts';

/** A string as a JavaScript literal for generated source: JSON plus the characters that could end a script or a line. */
export const jsLiteral = (text: string): string =>
  JSON.stringify(text).replace(/[<>/\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const VIRTUAL_ID = 'virtual:keri-pictures';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
/** What the painters and the worker are (not the plugin: its cache logic is no part of the art). */
const PAINTERS_FILE = 'tools/keri-painters.ts';
/** The worker that paints one picture at one hour (`vite-keri-worker.ts`), run through tsx as the tools are. */
const WORKER = 'tools/vite-keri-worker.ts';
/** The cache: one folder for each picture and key (`room-<key>/`), in it one file for each hour of the sky (`night.json`). */
const CACHE = 'node_modules/.cache/pianor-keri';
/**
 * How many paintings of one picture the cache keeps: every change to its art leaves one more, and a start stopped halfway
 * leaves a part of one, so a few are kept.
 */
const CACHE_KEEP = 3;

/** One part of a picture, for most of them an hour of the sky (`partsOf`): the unit that is painted, kept and counted. */
interface Job {
  name: string;
  part: string;
}

/**
 * A hash of what a picture is painted from: the code of its `entries` bundled with esbuild, what its painting never reaches
 * shaken out, so an edit to a file that other pictures (or the toolbar) share counts only where the picture's own painting
 * uses it: a comment, a name, or the toolbar's layout beside the art changes nothing. The `whole` files (the painters' table,
 * the worker, the world file) and the Node version (its `Math` may round) are in it whole. Code that does not bundle
 * (a typo, mid-edit) is hashed file by file instead.
 */
export async function sourceKey(entries: readonly string[], whole: readonly string[]): Promise<string> {
  const hash = createHash('sha256').update(process.version);
  try {
    const bundle = await build({ entryPoints: entries.map((entry) => resolve(entry)), bundle: true, write: false, outdir: resolve('keri-bundle'), format: 'esm', platform: 'node', minify: true, treeShaking: true, packages: 'external', logLevel: 'silent' });
    for (const file of [...bundle.outputFiles].sort((a, b) => a.path.localeCompare(b.path))) hash.update(basename(file.path)).update('\0').update(file.contents);
  } catch {
    for (const file of paintedFrom(entries)) hash.update(file).update('\0').update(readFileSync(file));
  }
  for (const file of whole) hash.update(file).update('\0').update(readFileSync(file));
  return hash.digest('hex').slice(0, 24);
}

/** The key of one picture's paintings: its code (`sourceKey`) and the files and data it is painted with, whole. */
function pictureKey(name: string, portrait: unknown): Promise<string> {
  const code = sourceKey(PICTURE_ENTRIES[name] ?? [], [WORLD_FILE, PAINTERS_FILE, WORKER]);
  // the room hangs the private portrait, when this machine has one
  return name === 'room' ? code.then((key) => createHash('sha256').update(key).update(JSON.stringify(portrait)).digest('hex').slice(0, 24)) : code;
}

/** The files one picture is painted from, to watch: its code (and what that imports), the world, the painters, the worker. */
function pictureFiles(name: string): string[] {
  return [...paintedFrom(PICTURE_ENTRIES[name] ?? []).map((file) => resolve(file)), resolve(WORLD_FILE), resolve(PAINTERS_FILE), resolve(WORKER)];
}

/** When these files last changed, as one string: the same string means no key can have changed. */
function stampOf(files: readonly string[]): string {
  return files.map((file) => {
    try {
      const { mtimeMs, size } = statSync(file);
      return `${file}:${mtimeMs}:${size}`;
    } catch {
      return `${file}:gone`;
    }
  }).join('|');
}

const folderOf = (name: string, key: string): string => join(CACHE, `${name}-${key}`);

/** A kept painting of one picture at one hour, or undefined (none, or a file cut short). */
export function readKept(folder: string, part: string): unknown {
  try {
    return JSON.parse(readFileSync(join(folder, `${part}.json`), 'utf8')) as unknown;
  } catch {
    return undefined;
  }
}

/** Keeps a painting at once, written beside and renamed so that a start stopped in the middle of it leaves no half file. */
export function keep(folder: string, part: string, text: string): void {
  mkdirSync(folder, { recursive: true });
  const half = join(folder, `${part}.${process.pid}.part`);
  writeFileSync(half, text);
  renameSync(half, join(folder, `${part}.json`));
}

/** How much memory a painting worker may fill before it cleans up: left alone, one that paints many pictures in a row takes three times as much. */
const WORKER_MB = 1500;

/** The newest few paintings of each picture stay in the cache; older ones, and the files of an older cache layout, go. */
export function pruneCache(cache = CACHE): void {
  try {
    const kept = new Map<string, number>();
    const newestFirst = readdirSync(cache).map((name) => ({ name, at: statSync(join(cache, name)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const { name } of newestFirst) {
      const picture = /^([a-z-]+)-[0-9a-f]{24}$/.exec(name)?.[1];
      const count = picture === undefined ? CACHE_KEEP : (kept.get(picture) ?? 0);
      if (count >= CACHE_KEEP) rmSync(join(cache, name), { recursive: true, force: true });
      else if (picture !== undefined) kept.set(picture, count + 1);
    }
  } catch {
    // another server pruned at the same time: what is left is pruned next time
  }
}

/**
 * The pictures at the hours given, painted here one after the other; each is handed to `done` as it is painted. The same
 * pixels as the workers paint.
 */
function paintHere(jobs: readonly Job[], portrait: unknown, done: (job: Job, picture: unknown) => void): void {
  const sources = { portrait, world: shippedWorld() };
  for (const job of jobs) done(job, paintOne(job.name, job.part, sources));
}

/**
 * The pictures at the hours given, painted by worker threads, one for each core but one, and each handed to `done` the moment
 * it is painted (not when all are): a cold start paints in a quarter of the time on a four-core laptop, and a start stopped
 * halfway keeps what was painted. Every worker is stopped when the painting ends, fails or is called off (`stop`, when the
 * art changed meanwhile).
 */
async function paintAtOnce(jobs: readonly Job[], portrait: unknown, stop: AbortSignal, done: (job: Job, picture: unknown) => void): Promise<void> {
  // the walk round the pier's platform and the room take longest: started first, they do not leave one worker painting alone at the end
  const LONG = ['room', 'pier-walk'], queue = [...jobs].sort((a, b) => LONG.indexOf(b.name) - LONG.indexOf(a.name));
  const count = Math.max(1, Math.min(queue.length, availableParallelism() - 1));
  const workers: Worker[] = [];
  let next = 0;
  const run = (): Promise<void> => new Promise((resolveRun, reject) => {
    const worker = new Worker(resolve(WORKER), { workerData: { portrait }, execArgv: ['--import', 'tsx'], resourceLimits: { maxOldGenerationSizeMb: WORKER_MB } });
    workers.push(worker);
    let finished = false;
    const give = (): void => {
      const job = queue[next++];
      if (job) worker.postMessage(job);
      else {
        finished = true;
        void worker.terminate().then(() => resolveRun());
      }
    };
    worker.on('message', ({ name, part, picture }: Job & { picture: unknown }) => {
      done({ name, part }, picture);
      give();
    });
    worker.on('error', reject);
    // a worker that ends without an error (out of memory, say) would otherwise leave its pictures unpainted for ever
    worker.on('exit', (code) => {
      if (!finished) reject(new Error(`a painting worker stopped with exit code ${code}`));
    });
    worker.on('online', give);
  });
  const calledOff = new Promise<never>((_, reject) => stop.addEventListener('abort', () => reject(new Error('called off')), { once: true }));
  try {
    await Promise.race([Promise.all(Array.from({ length: count }, run)), calledOff]);
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}

/** `virtual:keri-pictures/<picture>-<hour>`: one picture at one hour, its own module and so its own file in the build (`room-night-<hash>.js`). */
export function pictureHour(id: string): Job | null {
  if (!id.startsWith(`${RESOLVED_ID}/`)) return null;
  // a picture's own name may hold a hyphen (`docks-hut`): the part is what follows the last one
  const asked = id.slice(RESOLVED_ID.length + 1), at = asked.lastIndexOf('-'), name = asked.slice(0, Math.max(0, at)), part = asked.slice(at + 1);
  if (!KERI_PICTURES.includes(name) || !partsOf(name).includes(part)) return null;
  return { name, part };
}

type Painted = Record<string, Record<string, unknown>>;

/**
 * Makes `import pictures from "virtual:keri-pictures"` give the game the painted pictures of Keri (d111): the warden's
 * room (ft_1_18.AC3), the map of the island (ft_1_18.AC2) and the scenes (the knoll, ft_1_19.AC9), each for every hour of
 * the sky. Painting takes some seconds for each, so it happens here, when the dev server starts or the game is built, and
 * the result is kept in `node_modules/.cache` until the art that picture is painted from changes (`pictureKey`).
 *
 * Each picture at each hour is kept the moment it is painted, so a start stopped with Ctrl+C keeps its work, and a
 * start that paints says how far it is.
 *
 * The game's own file carries none of them (d143, ft_1_24.AC7): `virtual:keri-pictures` is a table of loaders, and each
 * picture at each hour is its own module, `virtual:keri-pictures/<picture>-<hour>`, which the build puts in its own file
 * and the game loads when a scene shows it.
 */
export function keriPlugin(): Plugin {
  let files: string[] = [];
  let painted: { key: string; stamp: string; all: Promise<Painted>; stop: AbortController } | null = null;
  const decide = async (): Promise<{ all: Promise<Painted> }> => {
    const left = closedPictures();
    const open = KERI_PICTURES.filter((name) => !left.includes(name));
    const portrait = privatePortraitFile();
    // nothing the keys are made of changed since they were made: the same painting
    const watched = [...files, resolve(PRIVATE_PORTRAIT_FILE)];
    if (painted && painted.stamp === `${stampOf(watched)}${left.join()}`) return painted;
    // each picture is kept on its own, keyed on what it is painted from: the art of one scene changes, the others are read
    const own = new Map(open.map((name) => [name, pictureFiles(name)] as const));
    const keys = new Map(await Promise.all(open.map(async (name) => [name, await pictureKey(name, portrait)] as const)));
    files = [...new Set([...own.values()].flat())];
    const stamp = `${stampOf([...files, resolve(PRIVATE_PORTRAIT_FILE)])}${left.join()}`;
    const key = open.map((name) => `${name}${keys.get(name)}`).join('');
    if (painted?.key === key) {
      painted.stamp = stamp;
      return painted;
    }
    // the art changed while it was painted: the old painting is called off, and whoever waits for it gets the new one
    painted?.stop.abort();
    const stop = new AbortController();
    const all: Promise<Painted> = (async () => {
      const result: Painted = Object.fromEntries(open.map((name) => [name, {}]));
      const missing: Job[] = [];
      for (const name of open) {
        const folder = folderOf(name, keys.get(name)!);
        for (const part of partsOf(name)) {
          const kept = readKept(folder, part);
          if (kept === undefined) missing.push({ name, part });
          else result[name]![part] = kept;
        }
        // a painting in use is the newest to the cache's pruning
        if (existsSync(folder)) utimesSync(folder, new Date(), new Date());
      }
      if (missing.length === 0) return result;
      const total = open.reduce((sum, name) => sum + partsOf(name).length, 0);
      console.log(`pianor-keri: painting ${missing.length} of ${total} pictures of Keri (the rest are kept from earlier starts); each is kept as it is painted, so Ctrl+C loses none of them`);
      let count = 0;
      let warned = false;
      const done = ({ name, part }: Job, picture: unknown): void => {
        const text = JSON.stringify(picture);
        try {
          keep(folderOf(name, keys.get(name)!), part, text);
        } catch (error) {
          // a full or read-only disk: the painting is used, only not kept
          if (!warned) console.warn(`pianor-keri: the cache cannot be written (${String(error)})`);
          warned = true;
        }
        result[name]![part] = JSON.parse(text) as unknown;
        console.log(`pianor-keri: painted ${++count} of ${missing.length} (${name}, ${part})`);
      };
      try {
        await paintAtOnce(missing, portrait, stop.signal, done);
      } catch (error) {
        if (stop.signal.aborted) return (await pictures());
        // a worker could not start (tsx missing, say), stopped, or threw (a painter's bug): the rest painted again in
        // this process, where a painter's bug throws once more, now with its own stack
        console.warn(`pianor-keri: the painting workers failed, painting in this process instead (${String(error)})`);
        paintHere(missing.filter(({ name, part }) => result[name]![part] === undefined), portrait, done);
      }
      pruneCache();
      return result;
    })();
    painted = { key, stamp, all, stop };
    // a painting that failed is not kept: the next load paints again (what was painted stays in the cache)
    all.catch(() => {
      if (painted?.all === all) painted = null;
    });
    return painted;
  };
  // one decision at a time: the loads of a build's many modules arrive together and all ask
  let turn: Promise<unknown> = Promise.resolve();
  const pictures = async (): Promise<Painted> => {
    const mine = turn.then(decide);
    turn = mine.catch(() => undefined);
    return (await mine).all;
  };
  return {
    name: 'pianor-keri',
    resolveId(id) {
      return id === VIRTUAL_ID || id.startsWith(`${VIRTUAL_ID}/`) ? `\0${id}` : null;
    },
    // painted ahead of the first page, so the first visitor (an end-to-end test, say) does not wait for it; unit tests never ask for it
    async buildStart() {
      if (!process.env.VITEST) await pictures();
    },
    async load(id) {
      if (id === RESOLVED_ID) {
        // the table of loaders: a dynamic import for every picture and hour, so the build splits each into its own file
        const left = closedPictures();
        const table = KERI_PICTURES.map((name) => `${jsLiteral(name)}: {${partsOf(name).map((part) => left.includes(name) ? `${part}: () => Promise.reject(new Error('a closed scene is not in this build'))` : `${part}: () => import(${jsLiteral(`${VIRTUAL_ID}/${name}-${part}`)})`).join(', ')}}`);
        return `export default {\n  ${table.join(',\n  ')}\n};`;
      }
      const one = pictureHour(id);
      if (!one) return null;
      const all = await pictures();
      for (const file of files) this.addWatchFile(file);
      return `export default ${JSON.stringify(all[one.name]![one.part])};`;
    },
  };
}
