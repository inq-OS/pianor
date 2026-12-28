import { parentPort, workerData } from 'node:worker_threads';
import { paintOne, shippedWorld } from './keri-painters.ts';

/**
 * A worker of `vite-keri.ts`: paints the pictures it is handed, one part of a picture at a time, and hands each
 * back packed. The world is read here once; the private portrait comes with the worker.
 */
const sources = { portrait: (workerData as { portrait: unknown }).portrait, world: shippedWorld() };
parentPort?.on('message', ({ name, part }: { name: string; part: string }) => {
  parentPort?.postMessage({ name, part, picture: paintOne(name, part, sources) });
});
