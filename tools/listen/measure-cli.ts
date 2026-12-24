/**
 * `npx tsx tools/listen/measure-cli.ts <folder> [--match REGEX] [--limit N] [--gain dB] [--misses] [--modes right,off,none]
 * [--part 1/3]`: runs the listener of ft_Y_25 over recordings of a real piano whose keys are known (a `.wav` beside a `.txt`
 * of `onset offset midi` in seconds, as in the MAPS set) and prints keys right, missed and invented, and how far off and how late they came: with
 * the right keys awaited, with keys a whole tone off awaited, and with none. Needs `ffmpeg`. Recordings stay out of the repo.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NoteListener, type HeardNote } from '../../src/core/listen/listener';
import { awaitedAt, parseKeyList, scoreHeard, stepsOf, sumScores, type AwaitedMode, type ListenScore, type TrueNote } from './score';

const RATE = 48_000;
/** Samples per chunk, as the browser's capture sends them. */
const CHUNK = 1024;

const args = process.argv.slice(2);
const option = (name: string) => { const at = args.indexOf(`--${name}`); return at < 0 ? undefined : args[at + 1]; };
const folder = args[0];
if (!folder || folder.startsWith('--')) throw new Error('Give the folder with the recordings.');
const match = new RegExp(option('match') ?? '.');
const limit = Number(option('limit') ?? Infinity);
const MODES = (option('modes') ?? 'right,off,none').split(',') as AwaitedMode[];
/** Every n-th recording from the i-th, so that a few runs side by side share the work. */
const [part, parts] = (option('part') ?? '1/1').split('/').map(Number) as [number, number];
const gain = 10 ** (Number(option('gain') ?? 0) / 20);

function soundOf(file: string): Float32Array {
  const bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 31 - 1 });
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)).map((v) => v * gain);
}

function listen(sound: Float32Array, truth: TrueNote[], mode: AwaitedMode): { heard: HeardNote[]; arrivals: number[] } {
  const listener = new NoteListener({ sampleRate: RATE });
  const steps = stepsOf(truth);
  const heard: HeardNote[] = [];
  const arrivals: number[] = [];
  for (let i = 0; i < sound.length; i += CHUNK) {
    listener.setAwaited(awaitedAt(steps, (i / RATE) * 1000, mode));
    for (const note of listener.push(sound.subarray(i, i + CHUNK), (i / RATE) * 1000)) {
      heard.push(note);
      if (note.kind !== 'on') continue;
      const now = ((i + CHUNK) / RATE) * 1000;
      // the last true strike of the key before now: its own, for a key that was struck
      const strike = truth.filter((n) => n.midi === note.midi && n.onMs <= now && now - n.onMs < 400).at(-1);
      if (strike) arrivals.push(now - strike.onMs);
    }
  }
  return { heard, arrivals };
}

const percent = (part: number, all: number) => `${((100 * part) / Math.max(1, all)).toFixed(1)}%`;
const at = (sorted: number[], share: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]!.toFixed(0) : '-');

const inFolder = new Set(readdirSync(folder));
const files = [...inFolder].filter((f) => f.endsWith('.wav') && inFolder.has(f.replace(/\.wav$/, '.txt')) && match.test(f)).sort().filter((_, i) => i % parts === part - 1).slice(0, limit);
const scores = new Map<AwaitedMode, ListenScore[]>(MODES.map((m) => [m, []]));
const arrivals: number[] = [];
for (const file of files) {
  const truth = parseKeyList(readFileSync(join(folder, file.replace(/\.wav$/, '.txt')), 'utf8'));
  const sound = soundOf(join(folder, file));
  for (const mode of MODES) {
    const run = listen(sound, truth, mode);
    const score = scoreHeard(truth, run.heard);
    scores.get(mode)!.push(score);
    if (mode === MODES[0]) arrivals.push(...run.arrivals);
    if (args.includes('--misses') && score.cleanSteps < score.steps) {
      console.log(`${mode} ${file}: struck ${stepsOf(truth).slice(0, 8).map((s) => `${s.onMs.toFixed(0)}:${s.keys.join('+')}`).join(' ')} heard ${run.heard.filter((n) => n.kind === 'on').slice(0, 12).map((n) => `${n.timeMs.toFixed(0)}:${n.midi}`).join(' ')}`);
    }
  }
}
console.log(`${files.length} recordings\n| awaited | keys | found | missed | steps clean | invented | what |\n| --- | --- | --- | --- | --- | --- | --- |`);
for (const [mode, list] of scores) {
  const s = sumScores(list);
  const invented = Object.values(s.invented).reduce((a, b) => a + b, 0);
  console.log(`| ${mode} | ${s.notes} | ${percent(s.found, s.notes)} | ${s.missed} | ${percent(s.cleanSteps, s.steps)} | ${invented} | ${Object.entries(s.invented).map(([k, n]) => `${k} ${n}`).join(', ')} |`);
}
const errors = sumScores(scores.get(MODES[0]!)!).errorsMs.sort((a, b) => a - b);
arrivals.sort((a, b) => a - b);
console.log(`strike heard against the true one: middle ${at(errors, 0.5)} ms, 5% to 95% ${at(errors, 0.05)} to ${at(errors, 0.95)} ms`);
console.log(`a key reaches the game after its strike: middle ${at(arrivals, 0.5)} ms, latest ${at(arrivals, 1)} ms`);
