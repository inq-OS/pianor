/**
 * Places a listener may hear as wrong (core_25 rule 4). Each finding is a pointer for a reviewer, never a verdict: real music
 * does all of these now and then, and how often the old books do is kept beside them (rule 5). Pure.
 */
import type { Chart } from '../chart';
import { homeClasses, romanOf, type Harmony } from './harmony.ts';
import { barStart, lastBy, pitchClass, together, type Heard, type Pulse, type Sounding } from './sounding.ts';
import { STEP, type TuneNote } from './tune.ts';

export const FINDING_KINDS = ['grind', 'hanging', 'foreign', 'misfit', 'odd-chord', 'leap', 'parallel', 'off-beat', 'same-bar', 'open-end', 'half-end', 'short-end'] as const;
export type FindingKind = (typeof FINDING_KINDS)[number];

export interface Finding {
  readonly kind: FindingKind;
  readonly bar: number;
  readonly tick: number;
  readonly says: string;
}

/** `AX-3 provisional:` where each kind begins; the old books' own share of each is in `content/bank/musicality-rates.json`. */
export const LIMITS = {
  /** A semitone or minor ninth counts from this share of a pulse, a major seventh from a whole one. */
  grindPulses: 0.5, seventhPulses: 1,
  /** A bar whose notes the chords hold less than this share of. */
  misfit: 0.6,
  /** A note outside the key is no slip where the same key sounds again within this many bars: the music has moved there. */
  movedKeyBars: 2,
  /** A melodic leap wider than this many half steps with a leap back of `leapBack` or more, and two leaps the same way each at least `twoLeaps`. */
  leap: 12, leapBack: 7, twoLeaps: 5,
  /** Moves in a row by outer voices keeping the same fifth, second or seventh. */
  parallelMoves: 2,
  /** Pulses in a row the tune sounds over but never strikes; a piece where more than `offBeatShare` of the bars do so means it. */
  offBeatPulses: 2, offBeatShare: 0.34,
  /** Times one bar's tune is heard in a row. */
  sameBar: 3,
} as const;

export interface Read {
  readonly chart: Chart;
  readonly sounding: Sounding;
  readonly harmony: readonly Harmony[];
  readonly tune: readonly TuneNote[];
}

export const nameOf = (n: Pick<Heard, 'spelling'>): string => `${n.spelling.step}${'#'.repeat(Math.max(0, n.spelling.alter))}${'b'.repeat(Math.max(0, -n.spelling.alter))}${n.spelling.octave}`;

export function findingsOf(read: Read): Finding[] {
  const all = [grinds, hanging, foreign, misfits, oddChords, leaps, parallels, offBeats, sameBars, endings].flatMap((look) => look(read));
  return all.sort((a, b) => a.tick - b.tick || FINDING_KINDS.indexOf(a.kind) - FINDING_KINDS.indexOf(b.kind));
}

const pulseAt = (read: Read, tick: number): Pulse => lastBy(read.sounding.pulses, (p) => p.tick, tick);
const long = (p: Pulse) => p.length;

/** The note its own hand plays nearest in pitch right after `n` ends (or before it starts), within a pulse. */
function neighbour(read: Read, n: Heard, side: 'before' | 'after'): Heard | null {
  const reach = long(pulseAt(read, n.tick));
  const near = read.sounding.notes.filter((o) => o !== n && o.track === n.track && (side === 'after' ? o.tick >= n.end && o.tick < n.end + reach : o.end <= n.tick && o.end > n.tick - reach));
  return near.sort((a, b) => Math.abs(a.midi - n.midi) - Math.abs(b.midi - n.midi))[0] ?? null;
}

const stepsTo = (n: Heard, o: Heard | null, most = STEP) => o !== null && o.midi !== n.midi && Math.abs(o.midi - n.midi) <= most;

/** A semitone, a minor ninth or a long major seventh between two notes, where neither then moves on by step. */
function grinds(read: Read): Finding[] {
  const { notes } = read.sounding;
  return notes.flatMap((a, i) => notes.slice(i + 1).flatMap((b): Finding[] => {
    const shared = together(a, b);
    if (shared === 0) return [];
    const [high, low] = a.midi > b.midi ? [a, b] : [b, a];
    const gap = (high.midi - low.midi) % 12;
    const start = Math.max(a.tick, b.tick);
    const pulses = shared / long(pulseAt(read, start));
    const harsh = gap === 1 && pulses >= LIMITS.grindPulses;
    if (!harsh && !(gap === 11 && pulses >= LIMITS.seventhPulses)) return [];
    if (stepsTo(high, neighbour(read, high, 'after')) || stepsTo(low, neighbour(read, low, 'after'))) return [];
    return [{ kind: 'grind', bar: pulseAt(read, start).bar, tick: start, says: `${nameOf(high)} against ${nameOf(low)} (${harsh ? 'a semitone or minor ninth' : 'a major seventh'}) for ${round(pulses)} beat, and neither moves on by step` }];
  }));
}

/** A tune note outside a heard chord, a beat long or on the beat, reached and left by leap, rubbing against what lies under it. */
function hanging(read: Read): Finding[] {
  return read.tune.flatMap(({ note, role, harmony }): Finding[] => {
    const pulse = long(harmony.pulse);
    if (role !== 'hanging' || !harmony.heard || note.end - note.tick < pulse / 2 || (note.tick !== harmony.pulse.tick && note.end - note.tick < pulse)) return [];
    const rubs = read.sounding.notes.filter((o) => o.track !== note.track && together(o, note) >= pulse / 2 && [1, 2, 6, 10, 11].includes(pitchClass(note.midi - o.midi)));
    if (rubs.length === 0) return [];
    return [{ kind: 'hanging', bar: note.bar, tick: note.tick, says: `${nameOf(note)} is outside the chord, rubs against ${rubs.map(nameOf).join(' ')} and no step leads to it or away` }];
  });
}

/** A note outside the key, met once, that no half step ties to its neighbours and no clean chord explains. */
function foreign(read: Read): Finding[] {
  return read.sounding.notes.flatMap((n): Finding[] => {
    const { own } = homeClasses(read.chart, n.tick);
    if (own.has(pitchClass(n.midi))) return [];
    if (stepsTo(n, neighbour(read, n, 'before'), 1) || stepsTo(n, neighbour(read, n, 'after'), 1)) return [];
    if (read.sounding.notes.some((o) => o.tick !== n.tick && Math.abs(o.bar - n.bar) <= LIMITS.movedKeyBars && pitchClass(o.midi) === pitchClass(n.midi))) return [];
    const at = lastBy(read.harmony, (h) => h.pulse.tick, n.tick);
    if (at.heard && at.fit > 0.9 && at.chord?.tones.includes(pitchClass(n.midi))) return [];
    return [{ kind: 'foreign', bar: n.bar, tick: n.tick, says: `${nameOf(n)} is outside the key, with no half step into it or out of it and no chord that explains it` }];
  });
}

/** A bar whose notes no chords explain well; an upbeat needs none of its own. */
function misfits(read: Read): Finding[] {
  return read.chart.bars.flatMap((bar): Finding[] => {
    if (barStart(read.chart, bar.index) < bar.startTick) return [];
    const here = read.harmony.filter((h) => h.pulse.bar === bar.index && h.chord);
    const fit = here.reduce((s, h) => s + h.fit, 0) / Math.max(1, here.length);
    if (here.length === 0 || fit >= LIMITS.misfit) return [];
    return [{ kind: 'misfit', bar: bar.index, tick: bar.startTick, says: `the best chords hold only ${Math.round(100 * fit)}% of what sounds in the bar` }];
  });
}

/** A heard chord with a note outside the key that does not lead on: the next chord is not a fifth below, a half step away or on the same root. */
function oddChords(read: Read): Finding[] {
  const changes = read.harmony.filter((h, i) => h.chord && sameChord(h, read.harmony[i - 1]) === false);
  return changes.flatMap((h, i): Finding[] => {
    const next = changes[i + 1]?.chord;
    if (h.chord!.inKey || !h.heard || h.fit < 0.8) return [];
    const move = next ? pitchClass(next.root - h.chord!.root) : null;
    if (move !== null && [0, 1, 5, 11].includes(move)) return [];
    return [{ kind: 'odd-chord', bar: h.pulse.bar, tick: h.pulse.tick, says: `the chord ${romanOf(read.chart, h.pulse.tick, h.chord!)} is outside the key and ${next ? `goes to ${romanOf(read.chart, changes[i + 1]!.pulse.tick, next)}, where nothing in it leads` : 'leads nowhere'}` }];
  });
}

export const sameChord = (a: Harmony, b: Harmony | undefined): boolean => b !== undefined && a.chord?.root === b.chord?.root && a.chord?.quality === b.chord?.quality;

/** A leap past an octave and back, a leap of a tritone or a seventh into a note outside the chord, two wide leaps the same way that spell no chord. */
function leaps(read: Read): Finding[] {
  return read.tune.flatMap(({ note, from, to, role }, i): Finding[] => {
    if (from === null) return [];
    const says = (text: string): Finding[] => [{ kind: 'leap', bar: note.bar, tick: note.tick, says: text }];
    const size = Math.abs(from);
    if (size > LIMITS.leap && to !== null && Math.abs(to) >= LIMITS.leapBack && Math.sign(to) !== Math.sign(from)) return says(`a leap of ${size} half steps to ${nameOf(note)} and back`);
    if ([6, 10, 11].includes(size) && role !== 'chord') return says(`a leap of ${size} half steps to ${nameOf(note)}, outside the chord`);
    const before = read.tune[i - 1]!;
    if (before.from !== null && size >= LIMITS.twoLeaps && Math.abs(before.from) >= LIMITS.twoLeaps && Math.sign(from) === Math.sign(before.from) && !(role === 'chord' && before.role === 'chord')) return says(`two wide leaps the same way to ${nameOf(note)}`);
    return [];
  });
}

/** Tune and lowest note moving together and keeping a fifth, a second or a seventh between them. */
function parallels(read: Read): Finding[] {
  const outer = read.sounding.tune.flatMap((t) => {
    const under = read.sounding.notes.filter((o) => o.track !== t.track && o.tick === t.tick);
    return under.length > 0 ? [{ t, low: under.reduce((a, b) => (b.midi < a.midi ? b : a)) }] : [];
  });
  const found: Finding[] = [];
  let run = 0;
  outer.forEach((o, i) => {
    const p = outer[i - 1];
    const gap = pitchClass(o.t.midi - o.low.midi);
    const moves = p !== undefined && p.t.midi !== o.t.midi && Math.sign(o.t.midi - p.t.midi) === Math.sign(o.low.midi - p.low.midi);
    const kept = moves && kindOfGap(gap) !== null && kindOfGap(gap) === kindOfGap(pitchClass(p.t.midi - p.low.midi));
    run = kept ? run + 1 : 0;
    if (run === LIMITS.parallelMoves) found.push({ kind: 'parallel', bar: o.t.bar, tick: o.t.tick, says: `the tune and the lowest note move together in ${kindOfGap(gap)}` });
  });
  return found;
}

const kindOfGap = (gap: number): string | null => (gap === 7 ? 'fifths' : gap === 1 || gap === 2 ? 'seconds' : gap === 10 || gap === 11 ? 'sevenths' : null);

/** The tune sounds on over two beats or more without striking one, in a piece that otherwise strikes its beats. */
function offBeats(read: Read): Finding[] {
  const struck = new Set(read.sounding.tune.map((n) => n.tick));
  const over = (p: Pulse) => !struck.has(p.tick) && read.sounding.tune.some((n) => n.tick < p.tick && n.end > p.tick && n.tick > p.tick - long(p));
  const runs = read.sounding.pulses.filter((p, i, all) => all.slice(i - LIMITS.offBeatPulses + 1, i + 1).length === LIMITS.offBeatPulses && all.slice(i - LIMITS.offBeatPulses + 1, i + 1).every(over));
  const bars = [...new Set(runs.map((p) => p.bar))];
  if (bars.length > LIMITS.offBeatShare * read.chart.bars.length && read.chart.bars.length > 4) return [];
  return bars.map((bar) => ({ kind: 'off-beat', bar, tick: read.chart.bars[bar]!.startTick, says: 'the tune falls between the beats here and not elsewhere' }));
}

/** One bar of the tune heard several times in a row. */
function sameBars(read: Read): Finding[] {
  const bars = read.chart.bars.map((b) => read.sounding.tune.filter((n) => n.bar === b.index).map((n) => `${n.tick - b.startTick}:${n.midi}`).join(' '));
  return bars.flatMap((b, i): Finding[] => {
    const row = bars.slice(Math.max(0, i - LIMITS.sameBar + 1), i + 1);
    if (b === '' || row.length < LIMITS.sameBar || row.some((r) => r !== b) || bars[i - LIMITS.sameBar] === b) return [];
    return [{ kind: 'same-bar', bar: i, tick: read.chart.bars[i]!.startTick, says: `the tune plays the same bar ${LIMITS.sameBar} times in a row` }];
  });
}

/**
 * How the passage ends: off the home chord, or on a note shorter than the tune's own middle length. An end on the fifth's chord
 * is a half close (`half-end`): a question's end, right inside a piece and wrong only where the piece is over.
 */
function endings(read: Read): Finding[] {
  const last = read.tune.at(-1);
  if (!last) return [];
  const { tonic, mode } = homeClasses(read.chart, last.note.tick);
  const under = read.sounding.notes.filter((n) => n.end > last.note.tick);
  const low = under.reduce((a, b) => (b.midi < a.midi ? b : a), last.note);
  const ends = (tones: readonly number[]) => [last.note, low].every((n) => tones.includes(pitchClass(n.midi - tonic)));
  const at = { bar: last.note.bar, tick: last.note.tick };
  const where = `${nameOf(last.note)}${low === last.note ? '' : ` over ${nameOf(low)}`}`;
  const found: Finding[] = [];
  // the fifth in both hands is home inside the home chord only
  const fifthsOwn = low !== last.note && pitchClass(low.midi - tonic) === 7 && last.harmony.chord?.root === pitchClass(tonic + 7);
  if (!ends([0, mode === 'minor' ? 3 : 4, 7]) || fifthsOwn) {
    if (onFifth(pitchClass(last.note.midi - tonic), pitchClass(low.midi - tonic))) found.push({ kind: 'half-end', ...at, says: `it ends on ${where}, open on the fifth's chord` });
    else found.push({ kind: 'open-end', ...at, says: `it ends on ${where}, on neither the home chord nor the fifth's` });
  }
  const lengths = read.tune.map(({ note }) => note.end - note.tick).sort((a, b) => a - b);
  if (last.note.end - last.note.tick < lengths[Math.floor(lengths.length / 2)]!) found.push({ kind: 'short-end', ...at, says: 'the last note is shorter than most of the tune' });
  return found;
}

/** The tune's last note and the lowest under it, in half steps over the home note, spell the fifth's chord: its seventh alone does not. */
const onFifth = (top: number, low: number) => [7, 11].includes(low) ? [7, 11, 2, 5].includes(top) : low === 2 && [7, 11, 2].includes(top);

const round = (x: number) => Math.round(x * 100) / 100;
