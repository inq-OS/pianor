import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Plugin } from 'vite';
import { paintedFrom } from './art/paintSources.ts';
import { keriMapPlan } from '../src/core/layout/keriMap.ts';
import { crossroadsPlan } from '../src/core/layout/crossroads.ts';
import { docksPlan } from '../src/core/layout/docks.ts';
import { lanternPlan } from '../src/core/layout/lantern.ts';
import { knollPlan } from '../src/core/layout/knoll.ts';
import { roomPlan } from '../src/core/layout/room.ts';
import { SKY_PHASES, type SkyPhase } from '../src/core/sky/skyPhase.ts';
import { loadWorld, type World } from '../src/core/world/world.ts';
import { privatePortrait } from '../src/game/room/privatePortrait.ts';
import { packCrossroads } from '../src/game/ui/pixel/keri/crossroadsPack.ts';
import { paintCrossroads } from '../src/game/ui/pixel/keri/crossroadsPicture.ts';
import { packDocks } from '../src/game/ui/pixel/keri/docksPack.ts';
import { paintDocks } from '../src/game/ui/pixel/keri/docksPicture.ts';
import { packLantern } from '../src/game/ui/pixel/keri/lanternPack.ts';
import { paintLantern } from '../src/game/ui/pixel/keri/lanternPicture.ts';
import { packKnoll } from '../src/game/ui/pixel/keri/knollPack.ts';
import { paintKnoll } from '../src/game/ui/pixel/keri/knollPicture.ts';
import { packMap } from '../src/game/ui/pixel/keri/mapPack.ts';
import { paintMap } from '../src/game/ui/pixel/keri/mapPicture.ts';
import { roomArt } from '../src/game/ui/pixel/keri/roomLife.ts';
import { packRoom } from '../src/game/ui/pixel/keri/roomPack.ts';
import { paintRoom } from '../src/game/ui/pixel/keri/roomPicture.ts';

/** A string as a JavaScript literal for generated source: JSON plus the characters that could end a script or a line. */
export const jsLiteral = (text: string): string =>
  JSON.stringify(text).replace(/[<>/\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const VIRTUAL_ID = 'virtual:keri-pictures';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const THIS_FILE = 'tools/vite-keri.ts';
const WORLD = 'content/world/keri.json';
const PRIVATE_PORTRAIT = 'private/room/portrait.json';
const CACHE = 'node_modules/.cache/pianor-keri';
/** How many paintings of one picture the cache keeps: every change to its art leaves one more. */
const CACHE_KEEP = 2;

/**
 * The files each picture is painted from, by their entry points (a change in any file they import, however deep, paints that
 * picture again and no other). `tools/vite-keri.test.ts` fails for a painted file that no picture lists.
 */
export const PICTURE_ENTRIES: Record<string, readonly string[]> = {
  room: ['src/game/ui/pixel/keri/roomPicture.ts', 'src/game/ui/pixel/keri/roomPack.ts', 'src/game/ui/pixel/keri/roomLife.ts', 'src/core/layout/room.ts', 'src/game/room/privatePortrait.ts'],
  map: ['src/game/ui/pixel/keri/mapPicture.ts', 'src/game/ui/pixel/keri/mapPack.ts', 'src/core/layout/keriMap.ts'],
  knoll: ['src/game/ui/pixel/keri/knollPicture.ts', 'src/game/ui/pixel/keri/knollPack.ts', 'src/core/layout/knoll.ts'],
  docks: ['src/game/ui/pixel/keri/docksPicture.ts', 'src/game/ui/pixel/keri/docksPack.ts', 'src/core/layout/docks.ts'],
  crossroads: ['src/game/ui/pixel/keri/crossroadsPicture.ts', 'src/game/ui/pixel/keri/crossroadsPack.ts', 'src/core/layout/crossroads.ts'],
  lantern: ['src/game/ui/pixel/keri/lanternPicture.ts', 'src/game/ui/pixel/keri/lanternPack.ts', 'src/core/layout/lantern.ts'],
};

/** The private portrait where this machine has it (d107, ft_1_08.AC10), else null: the room then shows the drawn one. */
function privatePortraitFile(): unknown {
  if (!existsSync(PRIVATE_PORTRAIT)) return null;
  try {
    return JSON.parse(readFileSync(PRIVATE_PORTRAIT, 'utf8')) as unknown;
  } catch {
    return null;
  }
}

/** What the pictures are painted from: the private portrait (or null) and the island as shipped. */
interface Sources {
  portrait: unknown;
  world: World;
}

/**
 * Every picture the build paints, by its name in `virtual:keri-pictures`: from the sources, a painter of it at an hour of
 * the sky, packed. Each is also in `tools/art/pictures.ts`, where the art rules are held: `tools/art/pictureRules.test.ts`
 * fails for a picture that is here and not there.
 */
const PAINTERS = {
  room: ({ portrait }: Sources) => {
    const art = roomArt(privatePortrait(portrait));
    const plan = roomPlan({ w: art.portrait.width, h: art.portrait.height });
    return (phase: SkyPhase) => packRoom(paintRoom(plan.fine, plan.camera, phase, plan, art));
  },
  map: ({ world }: Sources) => {
    const plan = keriMapPlan(world);
    return (phase: SkyPhase) => packMap(paintMap(plan, phase));
  },
  // the grassy knoll, ft_1_19.AC9
  knoll: ({ world }: Sources) => {
    const plan = knollPlan();
    return (phase: SkyPhase) => packKnoll(paintKnoll(world, plan, phase));
  },  // the docks, ft_1_19
  docks: ({ world }: Sources) => {
    const plan = docksPlan();
    return (phase: SkyPhase) => packDocks(paintDocks(world, plan, phase));
  },
  // the crossroads, the path's fork by the green hut (d113)
  crossroads: ({ world }: Sources) => {
    const plan = crossroadsPlan();
    return (phase: SkyPhase) => packCrossroads(paintCrossroads(world, plan, phase));
  },
  // the lantern over Keri, the main menu's picture (ft_1_07)
  lantern: ({ world }: Sources) => {
    const plan = lanternPlan();
    return (phase: SkyPhase) => packLantern(paintLantern(world, plan, phase));
  },
} as const;
export const KERI_PICTURES = Object.keys(PAINTERS);

/** One picture at one hour, packed. */
export function paintOne(name: string, phase: SkyPhase, sources: Sources): unknown {
  const painter = (PAINTERS as Record<string, (sources: Sources) => (phase: SkyPhase) => unknown>)[name];
  if (!painter) throw new Error(`no picture "${name}"`);
  return painter(sources)(phase);
}

/** The world as shipped, as the painters read it. */
export function shippedWorld(): World {
  return loadWorld(JSON.parse(readFileSync(WORLD, 'utf8')) as unknown);
}

/**
 * The pictures of the scenes still `closed` (d113: nobody can enter them), left out of a release build (`VITE_PIANOR_RELEASE`,
 * `tools/release/pack.sh`): not painted and not shipped, which is about 4.5 MB of the game's files. Every build for development
 * and the tests keeps them. A scene that opens loses its `closed` mark and is in the next release.
 */
export function closedPictures(release = process.env.VITE_PIANOR_RELEASE === '1'): string[] {
  if (!release) return [];
  const closed = new Set((shippedWorld().scenes ?? []).filter((scene) => scene.closed).map((scene) => scene.id));
  return KERI_PICTURES.filter((name) => closed.has(name));
}

/** Each picture painted for every hour of the sky, here, one after the other. */
function paintAll(sources: Sources, left: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(KERI_PICTURES.filter((name) => !left.includes(name)).map((name) => [name, Object.fromEntries(SKY_PHASES.map((phase) => [phase, paintOne(name, phase, sources)]))]));
}

/** The worker that paints one picture at one hour (`vite-keri-worker.ts`), run through tsx as the tools are. */
const WORKER = 'tools/vite-keri-worker.ts';

/**
 * Each picture painted for every hour of the sky, the pictures and hours shared out among worker threads, one for
 * each core but one: a cold start paints in a quarter of the time on a four-core laptop. Packed the same and kept in
 * the same order as `paintAll`, so the cache file is the same either way. Where a worker cannot start or stops, here
 * instead. Every worker is stopped when the painting ends, fails or is called off (`stop`, when the art changed meanwhile).
 */
async function paintAllAtOnce(portrait: unknown, stop: AbortSignal, left: readonly string[]): Promise<Record<string, unknown>> {
  const jobs = KERI_PICTURES.filter((name) => !left.includes(name)).flatMap((name) => SKY_PHASES.map((phase) => ({ name, phase })));
  // the room takes longest: started first, it does not leave one worker painting it alone at the end
  jobs.sort((a, b) => Number(b.name === 'room') - Number(a.name === 'room'));
  const count = Math.max(1, Math.min(jobs.length, availableParallelism() - 1));
  const done = new Map<string, unknown>();
  const workers: Worker[] = [];
  let next = 0;
  const run = (): Promise<void> => new Promise((resolveRun, reject) => {
    const worker = new Worker(resolve(WORKER), { workerData: { portrait }, execArgv: ['--import', 'tsx'] });
    workers.push(worker);
    let finished = false;
    const give = (): void => {
      const job = jobs[next++];
      if (job) worker.postMessage(job);
      else {
        finished = true;
        void worker.terminate().then(() => resolveRun());
      }
    };
    worker.on('message', ({ name, phase, picture }: { name: string; phase: SkyPhase; picture: unknown }) => {
      done.set(`${name}-${phase}`, picture);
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
  return Object.fromEntries(KERI_PICTURES.filter((name) => !left.includes(name)).map((name) => [name, Object.fromEntries(SKY_PHASES.map((phase) => [phase, done.get(`${name}-${phase}`)]))]));
}

/** Keeps the newest few paintings of each picture in the cache (and drops the files of an older cache format). */
function pruneCache(): void {
  try {
    const kept = new Map<string, number>();
    const newestFirst = readdirSync(CACHE).map((name) => ({ name, at: statSync(join(CACHE, name)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const { name } of newestFirst) {
      const picture = /^([a-z]+)-[0-9a-f]+\.json$/.exec(name)?.[1];
      const count = picture === undefined ? CACHE_KEEP : (kept.get(picture) ?? 0);
      if (count >= CACHE_KEEP) rmSync(join(CACHE, name), { force: true });
      else if (picture !== undefined) kept.set(picture, count + 1);
    }
  } catch {
    // another server pruned at the same time: what is left is pruned next time
  }
}

/** The files one picture is painted from: its code (and what that imports), the world, the painting code of this file. */
function pictureFiles(name: string): string[] {
  return [...paintedFrom(PICTURE_ENTRIES[name] ?? []).map((file) => resolve(file)), resolve(WORLD), resolve(THIS_FILE), resolve(WORKER)];
}

/** `virtual:keri-pictures/<picture>-<hour>`: one picture at one hour, its own module and so its own file in the build (`room-night-<hash>.js`). */
function pictureHour(id: string): { name: string; phase: SkyPhase } | null {
  if (!id.startsWith(`${RESOLVED_ID}/`)) return null;
  const [name, phase] = id.slice(RESOLVED_ID.length + 1).split('-');
  if (!name || !KERI_PICTURES.includes(name) || !(SKY_PHASES as readonly string[]).includes(phase ?? '')) return null;
  return { name, phase: phase as SkyPhase };
}

/**
 * Makes `import pictures from "virtual:keri-pictures"` give the game the painted pictures of Keri (d111): the warden's
 * room (ft_1_18.AC3), the map of the island (ft_1_18.AC2) and the scenes (the knoll, ft_1_19.AC9), each for every hour of
 * the sky. Painting takes some seconds for each, so it happens here, when the dev server starts or the game is built, and
 * the result is kept in `node_modules/.cache` until the art's code or the world file changes.
 *
 * The game's own file carries none of them (d143, ft_1_24.AC7): `virtual:keri-pictures` is a table of loaders, and each
 * picture at each hour is its own module, `virtual:keri-pictures/<picture>-<hour>`, which the build puts in its own file
 * and the game loads when a scene shows it.
 */
export function keriPlugin(): Plugin {
  let files: string[] = [];
  let painted: { key: string; all: Promise<Record<string, Record<string, unknown>>>; stop: AbortController } | null = null;
  const pictures = (): Promise<Record<string, Record<string, unknown>>> => {
    const portrait = privatePortraitFile();
    const left = closedPictures();
    const open = KERI_PICTURES.filter((name) => !left.includes(name));
    // each picture is kept on its own, keyed on the files it is painted from: the art of one scene changes, the others are read
    const keys = new Map(open.map((name) => {
      const own = pictureFiles(name);
      const hash = createHash('sha256');
      for (const file of own) hash.update(file).update(readFileSync(file));
      if (name === 'room') hash.update(JSON.stringify(portrait));
      return [name, { key: hash.digest('hex').slice(0, 24), own }] as const;
    }));
    files = [...new Set([...keys.values()].flatMap(({ own }) => own))];
    const key = [...keys].map(([name, { key: k }]) => `${name}${k}`).join('');
    if (painted?.key === key) return painted.all;
    // the art changed while it was painted: the old painting is called off, and whoever waits for it gets the new one
    painted?.stop.abort();
    const stop = new AbortController();
    const cachedFile = (name: string): string => join(CACHE, `${name}-${keys.get(name)!.key}.json`);
    const all: Promise<Record<string, Record<string, unknown>>> = (async () => {
      const result: Record<string, Record<string, unknown>> = {};
      for (const name of open) if (existsSync(cachedFile(name))) result[name] = JSON.parse(readFileSync(cachedFile(name), 'utf8')) as Record<string, unknown>;
      const skip = [...left, ...Object.keys(result)];
      if (skip.length < KERI_PICTURES.length) {
        let fresh: Record<string, unknown>;
        try {
          fresh = await paintAllAtOnce(portrait, stop.signal, skip);
        } catch (error) {
          if (stop.signal.aborted) return pictures();
          // a worker could not start (tsx missing, say), stopped, or threw (a painter's bug): painted again in this
          // process, where a painter's bug throws once more, now with its own stack
          console.warn(`pianor-keri: the painting workers failed, painting in this process instead (${String(error)})`);
          fresh = paintAll({ portrait, world: shippedWorld() }, skip);
        }
        mkdirSync(CACHE, { recursive: true });
        for (const [name, picture] of Object.entries(fresh)) {
          const text = JSON.stringify(picture);
          writeFileSync(cachedFile(name), text);
          result[name] = JSON.parse(text) as Record<string, unknown>;
        }
        pruneCache();
      }
      return result;
    })();
    painted = { key, all, stop };
    // a painting that failed is not kept: the next load paints again
    all.catch(() => {
      if (painted?.all === all) painted = null;
    });
    return all;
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
        const table = KERI_PICTURES.map((name) => `${jsLiteral(name)}: {${SKY_PHASES.map((phase) => left.includes(name) ? `${phase}: () => Promise.reject(new Error('a closed scene is not in this build'))` : `${phase}: () => import(${jsLiteral(`${VIRTUAL_ID}/${name}-${phase}`)})`).join(', ')}}`);
        return `export default {\n  ${table.join(',\n  ')}\n};`;
      }
      const one = pictureHour(id);
      if (!one) return null;
      const all = await pictures();
      for (const file of files) this.addWatchFile(file);
      return `export default ${JSON.stringify(all[one.name]![one.phase])};`;
    },
  };
}
