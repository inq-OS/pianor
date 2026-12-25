/**
 * The rhythm trainer (ft_1_78) as simulated players meet it: one rhythm tapped as told, the likely ways of tapping it right and of
 * getting it wrong, and a round of it as the auto-player sees a screen. Pure and seeded.
 */
import type { NoteEvent } from '../judge';
import { beatQuarters, PPQ, pulseTicks } from '../chart';
import { ExerciseSitting } from '../progression/exercisePay';
import { mulberry32 } from '../random';
import { emptyRecord } from '../trainer/practiceRecord';
import { BAR_HANDS, handRuns, HandsRun, rhythmItem, RhythmRound, runOf, type RhythmAsk, type RhythmBar, type BarHand, type BarRun, type RhythmQuestion } from '../rhythm';
import { atTempo } from '../rhythm/question';
import type { TrainerScreen } from './screenRun';
import type { SweepFinding } from './sweep';

/** How one bar is tapped: each sound's lateness (ms) and the share of it held, null for one left out; and taps at beats of their own. */
export interface Tapping {
  late?: (i: number) => number | null;
  /** Left out: let go a tenth of the sound before its end, never more than a third of a beat. */
  held?: (i: number) => number;
  keys?: (i: number) => readonly number[];
  /** The keyboard sends each press twice, the second so many ms later. */
  doubleMs?: number;
  /** Taps so many quarters from the rhythm's start, below 0 in the count. */
  extra?: readonly number[];
  source?: string;
}

type KeyAt = (kind: 'on' | 'off', midi: number, timeMs: number) => NoteEvent;

/** One hand's keys for its part of a run, as told. */
function handKeys(run: ReturnType<typeof handRuns>[number], left: boolean, { late = () => 0, held, keys, doubleMs, extra = [] }: Tapping, key: KeyAt): NoteEvent[] {
  const at = (tick: number) => run.transport.timeOfTick(tick)!, { notes } = run.question.chart;
  const spare = pulseTicks(run.question.bar.meter) / 3, share = (i: number, lasts: number) => held?.(i) ?? 1 - Math.min(0.1, spare / lasts);
  // the left hand of two has the lower half of the keyboard
  const shift = left ? 24 : 0;
  const presses = run.asked().flatMap(({ from, to }, i) => {
    const off = late(i);
    if (off === null) return [];
    const midi = run.question.step === 'play' ? notes.find((n) => n.tick === from)!.midi : 60 + (i % 2) - shift;
    const down = at(from) + off, up = down + (at(to) - at(from)) * share(i, to - from);
    return (keys?.(i).map((m) => m - shift) ?? [midi]).map((m, k) => ({ midi: m, down: down + 12 * k, up }));
  });
  const events = presses.flatMap(({ midi, down, up }, i) => {
    // a key goes up before it is pressed again
    const again = presses.slice(i + 1).find((p) => p.midi === midi)?.down ?? Infinity;
    return [
      key('on', midi, down), key('off', midi, Math.min(up, again - 5)),
      ...(doubleMs === undefined ? [] : [key('off', midi, down + doubleMs - 1), key('on', midi, down + doubleMs)]),
    ];
  });
  // by the beat's own length: the transport's times end at the bar's start
  const beatMs = at(PPQ) - at(0), beatAt = (beat: number) => at(0) + beat * beatMs, stray = left ? 40 : 90;
  for (const beat of extra) events.push(key('on', stray, beatAt(beat)), key('off', stray, beatAt(beat) + 60));
  return events;
}

/** Tap a run to its end as told, both hands of it alike or each its own way; the key that starts it comes at `startMs`. */
export function tap(run: BarRun, how: Tapping | Readonly<Record<BarHand, Tapping>> = {}, startMs = 1000): void {
  const ways = 'RH' in how ? how : { RH: how, LH: how }, source = ways.RH.source ?? 'test';
  const key: KeyAt = (kind, midi, timeMs) => ({ timeMs, midi, kind, velocity: kind === 'on' ? 80 : 0, source });
  run.key(key('on', 48, startMs));
  run.key(key('off', 48, startMs + 100));
  const two = run instanceof HandsRun;
  const events = handRuns(run).flatMap((one) => handKeys(one, two && one.question.hand === 'LH', ways[one.question.hand], key));
  for (const event of events.sort((a, b) => a.timeMs - b.timeMs || (a.kind === 'off' ? -1 : 1))) run.key(event);
  run.advance(run.transport.timeOfTick(run.length)! + 1);
}

/** What a way of tapping needs to know of the rhythm: its sounds, its end and its beat in ticks, the ms of a tick, whether its notes are given, and chance. */
interface Heard {
  readonly sounds: readonly { readonly from: number; readonly to: number }[];
  readonly end: number;
  readonly beat: number;
  readonly tickMs: number;
  readonly played: boolean;
  readonly random: () => number;
}

/** So far a person who plays right may stray at sound `i`: a little under a third of the way to its neighbours, so the order stays and two taps never count as one. */
const within = ({ sounds, tickMs }: Heard, i: number, ms: number): number => {
  const gaps = [sounds[i - 1], sounds[i + 1]].flatMap((s) => (s ? [Math.abs(s.from - sounds[i]!.from) * tickMs] : []));
  return Math.sign(ms) * Math.min(Math.abs(ms), ...gaps.map((gap) => 0.32 * gap));
};
/** The rest after sound `i`, in ticks. */
const restAfter = ({ sounds, end }: Heard, i: number): number => (sounds[i + 1]?.from ?? end) - sounds[i]!.to;
const length = ({ sounds }: Heard, i: number): number => sounds[i]!.to - sounds[i]!.from;

/** The likely ways of tapping a bar right: each must count, on every bar, step and tempo. */
export const RIGHT_WAYS: Readonly<Record<string, (heard: Heard) => Tapping>> = {
  exact: () => ({}),
  'all 90 ms late': (h) => ({ late: (i) => within(h, i, 90) }),
  'all 90 ms early': (h) => ({ late: (i) => within(h, i, -90), held: (i) => Math.max(0.95, 1 - (0.4 * h.beat) / length(h, i)) }),
  'each up to 80 ms off': (h) => ({ late: (i) => within(h, i, (h.random() * 2 - 1) * 80) }),
  'one key for every tap, each up to 80 ms off': (h) => ({ ...(h.played ? {} : { keys: () => [60] }), late: (i) => within(h, i, (h.random() * 2 - 1) * 80) }),
  'two keys at once': (h) => (h.played ? {} : { keys: () => [60, 64] }),
  'keys sent twice': () => ({ doubleMs: 8 }),
  legato: (h) => ({ held: (i) => (restAfter(h, i) > 0 ? 1 : 1.15) }),
  'held a little over the rests': (h) => ({ held: (i) => 1 + Math.min(0.35 * h.beat, restAfter(h, i) * 0.35) / length(h, i) }),
  'long notes let go a little soon': (h) => ({ held: (i) => (length(h, i) > h.beat ? 1 - (0.4 * h.beat) / length(h, i) : 0.5) }),
  'tapping along with the count': ({ beat }) => ({ extra: [-4, -3, -2, -1].map((n) => (n * beat) / PPQ) }),
};

/** Likely mistakes: null where the bar has no room for one, else no such bar may count. */
export const WRONG_WAYS: Readonly<Record<string, (heard: Heard) => Tapping | null>> = {
  'the first sound left out': () => ({ late: (i) => (i === 0 ? null : 0) }),
  'the last sound left out': ({ sounds }) => ({ late: (i) => (i === sounds.length - 1 ? null : 0) }),
  'every beat tapped, the rests too': (h) => {
    const rests = h.sounds.flatMap((s, i) => (restAfter(h, i) >= h.beat ? [s.to / PPQ] : []));
    return rests.length > 0 && rests[0]! < (h.end - h.beat / 2) / PPQ ? { extra: [rests[0]!] } : null;
  },
  'long notes struck again on the next beat': (h) => {
    const long = h.sounds.find((_, i) => length(h, i) >= 2 * h.beat);
    return long ? { extra: [(long.from + h.beat) / PPQ] } : null;
  },
  'long notes let go after a beat': (h) => (h.sounds.some((_, i) => length(h, i) >= 2 * h.beat) ? { held: (i) => (length(h, i) >= 2 * h.beat ? h.beat / length(h, i) : 0.9) } : null),
  'keys held on over the rests': (h) => (h.sounds.some((_, i) => restAfter(h, i) >= h.beat) ? { held: (i) => (length(h, i) + restAfter(h, i)) / length(h, i) * 0.98 } : null),
  'a rush: each sound a third of a beat before its time': ({ sounds, tickMs, beat }) => (sounds.length > 1 && tickMs * beat >= 500 ? { late: (i) => (i === 0 ? 0 : (-beat / 3) * tickMs) } : null),
};

/**
 * Every likely way of tapping `questions`, right and wrong, at each of `tempi`: a right one that does not count, or a wrong one
 * that does, is a finding.
 */
export function rhythmWays(questions: readonly RhythmQuestion[], tempi: readonly number[], seed: number): SweepFinding[] {
  const findings: SweepFinding[] = [];
  for (const asked of questions) {
    for (const bpm of tempi) {
      const question = atTempo(asked, bpm);
      const heardOf = (run: BarRun): Heard[] => handRuns(run).map((one) => (
        { sounds: one.asked(), end: run.length, beat: pulseTicks(question.bar.meter), tickMs: 60_000 / (bpm * beatQuarters(question.bar.meter)) / PPQ, played: question.step === 'play', random: mulberry32(seed) }));
      const tell = (name: string, run: BarRun, what: string) => findings.push({ piece: `rhythm ${question.bar.id}`, mode: 'tempo', kind: 'human', step: -1, bar: null, grades: [], detail: `${question.step} at ${bpm}, ${name}: ${what}, its sounds ${handRuns(run).map((one) => one.marks().join(' ')).join(' / ')}` });
      for (const [name, way] of Object.entries(RIGHT_WAYS)) {
        const run = runOf(question), ways = heardOf(run).map(way);
        tap(run, { RH: ways[0]!, LH: ways.at(-1)! });
        if (!run.counts) tell(name, run, 'tapped right and not counted');
      }
      // with both hands a mistake of either one is enough, the other right
      for (const [name, way] of Object.entries(WRONG_WAYS)) {
        for (const hand of question.hands ? BAR_HANDS : [question.hand]) {
          const run = runOf(question), heard = heardOf(run), wrong = way(heard[question.hands && hand === 'LH' ? 1 : 0]!);
          if (wrong === null) continue;
          tap(run, { RH: {}, LH: {}, [hand]: wrong });
          if (run.counts) tell(`${name} (${hand})`, run, 'a mistake that counted');
        }
      }
    }
  }
  return findings;
}

/**
 * The rhythm trainer's round as the auto-player sees it: a key starts each bar's count, then every sound is awaited at its time on
 * the clock, under the screen's own ids, until each bar and those that came back are over. The round is paid when over.
 */
export function rhythmTrainerScreen(bars: readonly RhythmBar[], ask: RhythmAsk): TrainerScreen & { round: RhythmRound } {
  const round = new RhythmRound(bars, ask);
  let bar = 0, right = 0, lost = 0;
  // paid as a new student's first round of the level: a missed one pays too
  const paid = () => { const answer = round.payAnswer(false); return new ExerciseSitting('2000-01-01').answer(rhythmItem(ask), answer, null, emptyRecord()) * answer.full; };
  return {
    round,
    awaited: () => (round.over ? null : round.run.awaited(`rhythm:${bar}`)),
    hear: (event) => round.run.key(event),
    clock: {
      get over() { return round.over; },
      advance: (nowMs) => {
        if (round.over) return;
        round.run.advance(nowMs);
        if (!round.run.over) return;
        const told = round.run.tally();
        right += told.right;
        lost += told.of - told.right + told.wrong;
        round.keep();
        bar++;
        round.next(ask.bpm);
      },
    },
    tally: () => ({ found: right, lost, xp: round.over ? paid() : 0 }),
  };
}
