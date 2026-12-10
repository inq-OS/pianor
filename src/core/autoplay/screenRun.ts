import type { NoteEvent } from '../judge';
import { AUTOPLAY_SOURCE } from '../judge/types';
import { mulberry32 } from '../random';
import { createRound, NOTE_TRAINER_LIVES, pressKey, type TrainerRange, type TrainerRound } from '../trainer/noteTrainer';
import { ABILITY_GRADES, abilityGrade, rollPlayer, TOP_GRADE, type AbilityGrade } from './grades';
import { planMove, type AwaitedStep } from './player';
import { runSeeds, type SweepFinding } from './sweep';

/** A screen that waits for keys, as the auto-player sees it (ft_1_57 rule 3): what it awaits now, and the keys it hears. */
export interface AwaitingScreen {
  /** The step awaited now, or null when the screen waits for nothing (over). */
  awaited(): AwaitedStep | null;
  hear(event: NoteEvent): void;
}

export interface ScreenRun {
  /** Steps (ids) the player was asked for. */
  steps: number;
  /** The screen still awaited a step when the time ran out. */
  stalled: boolean;
  /** Song time at the end (ms). */
  endMs: number;
}

/**
 * One headless run of a screen by a player of `grade` (ft_1_57): as the auto-player does at the keyboard, it plans one move
 * for each new step id and presses its keys in time, on a clock that jumps from key to key, until the screen awaits nothing
 * or `maxMs` of song time passed. Pure and seeded.
 */
export function playScreen(screen: AwaitingScreen, grade: AbilityGrade, options: { seed: number; maxMs?: number }): ScreenRun {
  const random = mulberry32(options.seed);
  const maxMs = options.maxMs ?? 30 * 60_000;
  let now = 0;
  let order = 0;
  let planned: string | number | undefined | null = null;
  let steps = 0;
  let queue: { atMs: number; order: number; kind: 'on' | 'off'; midi: number; velocity: number }[] = [];
  const down = new Set<number>();
  const send = (kind: 'on' | 'off', midi: number, velocity: number) => screen.hear({ kind, midi, velocity, timeMs: now, source: AUTOPLAY_SOURCE });
  const announce = () => {
    const step = screen.awaited();
    if (step === null || step.id === planned) return;
    planned = step.id;
    steps++;
    queue = queue.filter((q) => q.kind === 'off' && down.has(q.midi));
    for (const k of planMove(step, grade, random, { nowMs: now }).keys) queue.push({ atMs: now + k.atMs, order: order++, kind: k.kind, midi: k.midi, velocity: k.velocity });
  };
  announce();
  while (screen.awaited() !== null && now <= maxMs) {
    queue.sort((a, b) => a.atMs - b.atMs || a.order - b.order);
    const next = queue.shift();
    if (!next) break;
    now = Math.max(now, next.atMs);
    if (next.kind === 'on') {
      if (down.has(next.midi)) send('off', next.midi, 0);
      down.add(next.midi);
      send('on', next.midi, next.velocity);
    } else if (down.delete(next.midi)) send('off', next.midi, 0);
    announce();
  }
  for (const midi of down) send('off', midi, 0);
  return { steps, stalled: screen.awaited() !== null, endMs: now };
}

/**
 * The note trainer (ft_0_17) as the auto-player sees it: a round on `range`, the shown note awaited under the note trainer
 * screen's own id (notes found and the note), until the round is over or `notes` were found.
 */
export function noteTrainerScreen(range: TrainerRange, seed: string, notes: number): AwaitingScreen & { round(): TrainerRound } {
  let round = createRound(range, seed);
  return {
    awaited: () => (round.over || round.found >= notes ? null : { keys: [round.target], id: `${round.found}:${round.target}` }),
    hear: (event) => {
      if (event.kind === 'on' && event.velocity > 0) round = pressKey(round, event.midi, event.timeMs).round;
    },
    round: () => round,
  };
}

/** The note trainer's sweep (ft_1_57 rule 9) for one grade over every step's range: means over its runs. */
export interface TrainerSweepRow {
  grade: number;
  /** Notes found a round, before the lives ran out or the cap. */
  found: number;
  /** Right first time over all presses that named a note. */
  accuracy: number;
  xp: number;
}

export interface TrainerSweep {
  runs: number;
  rows: TrainerSweepRow[];
  findings: SweepFinding[];
}

/**
 * Every grade plays `runs` rounds of the note trainer on each step's range, up to `notes` notes a round (ft_1_57 rule 9): a
 * round the player cannot finish (a stall), a clean grade that loses a life, or a grade not more accurate than the one below
 * over all, is a finding.
 */
export function sweepNoteTrainer(ranges: readonly { id: string; range: TrainerRange }[], options: { runs: number; seed: number; notes?: number }): TrainerSweep {
  const notes = options.notes ?? 20;
  const findings: SweepFinding[] = [];
  const add = (piece: string, kind: SweepFinding['kind'], grades: number[], detail: string) => findings.push({ piece, mode: 'wait', kind, step: -1, bar: null, grades, detail });
  const rows: TrainerSweepRow[] = [];
  let runs = 0;
  for (const { grade } of ABILITY_GRADES) {
    let found = 0, right = 0, presses = 0, xp = 0, count = 0;
    for (const { id, range } of ranges) {
      for (let r = 0; r < options.runs; r++) {
        const { player: playerSeed, play: seed } = runSeeds(`trainer:${id}`, 'wait', grade, r, options.seed);
        const player = r === 0 ? abilityGrade(grade) : rollPlayer(grade, playerSeed);
        const screen = noteTrainerScreen(range, `sweep-${seed}`, notes);
        const run = playScreen(screen, player, { seed });
        runs++;
        count++;
        const round = screen.round();
        const lost = NOTE_TRAINER_LIVES - round.lives;
        if (run.stalled) add(`note trainer ${id}`, 'stall', [grade], `seed ${seed}: the round still awaited a note with nothing left to press`);
        if (grade === TOP_GRADE && lost > 0) add(`note trainer ${id}`, 'fault', [grade], `seed ${seed}: the clean grade lost ${lost} lives`);
        found += round.found;
        right += round.found;
        presses += round.found + lost;
        xp += round.xp;
      }
    }
    rows.push({ grade, found: found / count, accuracy: presses === 0 ? 0 : right / presses, xp: xp / count });
  }
  for (let i = 1; i < rows.length; i++) {
    const [below, above] = [rows[i - 1]!, rows[i]!];
    if (!(above.accuracy > below.accuracy) && below.accuracy < 1) add('note trainer *', 'order', [below.grade, above.grade], `grade ${above.grade} right ${above.accuracy.toFixed(3)} of presses, not above grade ${below.grade} ${below.accuracy.toFixed(3)}`);
  }
  return { runs, rows, findings };
}
