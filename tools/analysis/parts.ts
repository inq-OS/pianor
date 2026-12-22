import { spawn } from 'node:child_process';

/** `program` (Node's own arguments) once more for one part of its work: it is given `--part <id>` and prints that part's result as JSON. */
function runPart(program: readonly string[], id: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...program, '--part', id], { stdio: ['ignore', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(Buffer.concat(out).toString('utf-8'))) : reject(new Error(`${id} stopped with code ${code}`))));
  });
}

/** Every part in a process of its own, `jobs` at once, so a long job uses every core; each part's result by its id. */
export async function runParts(program: readonly string[], ids: readonly string[], jobs: number): Promise<Map<string, unknown>> {
  const done = new Map<string, unknown>();
  const waiting = [...ids];
  await Promise.all(Array.from({ length: Math.min(ids.length, Math.max(1, jobs)) }, async () => {
    for (let id = waiting.shift(); id !== undefined; id = waiting.shift()) done.set(id, await runPart(program, id));
  }));
  return done;
}
