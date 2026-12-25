/**
 * Places a listener may hear as wrong (core_25 rule 4). Each finding is a pointer for a reviewer, never a verdict: real music
 * does all of these now and then, and how often the old books do is kept beside them (rule 5). Pure.
 */
import type { Chart } from '../chart';
import { noteName } from '../chart/pitch.ts';
import { homeClasses, romanOf, type Harmony } from './harmony.ts';
import { barStart, lastBy, pitchClass, together, type Heard, type Pulse, type Sounding } from './sounding.ts';
import type { StyleRules } from './styles.ts';
import { atHome, harmonyUnder, STEP, type Role, type TuneNote } from './tune.ts';

export const FINDING_KINDS = ['grind', 'hanging', 'stray', 'foreign', 'misfit', 'odd-chord', 'leap', 'parallel', 'off-beat', 'same-bar', 'open-end', 'half-end', 'short-end'] as const;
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
  readonly rules: StyleRules;
}

export const nameOf = (n: Pick<Heard, 'spelling'>): string => noteName(n.spelling);

export function findingsOf(read: Read): Finding[] {
  const all = [grinds, hanging, strays, foreign, misfits, oddChords, leaps, parallels, offBeats, sameBars, endings].flatMap((look) => look(read));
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
    if (sevenths(read, high, low, start) || stepsTo(high, neighbour(read, high, 'after')) || stepsTo(low, neighbour(read, low, 'after'))) return [];
    return [{ kind: 'grind', bar: pulseAt(read, start).bar, tick: start, says: `${nameOf(high)} against ${nameOf(low)} (${harsh ? 'a semitone or minor ninth' : 'a major seventh'}) for ${round(pulses)} beat, and neither moves on by step` }];
  }));
}

/** Two notes at home in a written chord: a seventh apart they are its sound, a half step or a ninth only where both are the chord's own. */
function sevenths(read: Read, high: Heard, low: Heard, tick: number): boolean {
  const { chord, given } = lastBy(read.harmony, (h) => h.pulse.tick, tick);
  if (!given || !chord) return false;
  const apart = pitchClass(high.midi - low.midi) === 11;
  return [high, low].map((n) => pitchClass(n.midi)).every((pc) => chord.tones.includes(pc) || (apart && chord.colours.includes(pc)));
}

/** A tune note held a beat or more over a written chord of the style, neither its own nor one of its colours, that no step leads away from. */
function strays(read: Read): Finding[] {
  if (!read.rules.colours) return [];
  return read.tune.flatMap(({ note, role, harmony }, i): Finding[] => {
    if (!harmony.given || atHome(role) || note.end - note.tick < long(harmony.pulse)) return [];
    // struck again and again, it is its last stroke that must lead on; held on for a beat or more into a chord it belongs to, it came early
    const last = read.tune.slice(i).find((t, k, rest) => t.to !== 0 || k === rest.length - 1)!;
    const over = harmonyAtEnd(read, last);
    const reached = lastBy(read.harmony, (h) => h.pulse.tick, last.note.end - long(over.pulse));
    if (atHome(last.role) || (atHome(roleOver(last, over)) && sameChord(reached, over))) return [];
    if (last.to !== null && last.to !== 0 && Math.abs(last.to) <= STEP) return [];
    return [{ kind: 'stray', bar: note.bar, tick: note.tick, says: `${nameOf(note)} stands ${round((note.end - note.tick) / long(harmony.pulse))} beats over ${romanOf(read.chart, note.tick, harmony.chord!)}, neither a note of the chord nor a colour of the style, and no step leads away` }];
  });
}

/** A tune note outside a heard chord, a beat long or on the beat, reached and left by leap, rubbing against what lies under it. */
function hanging(read: Read): Finding[] {
  return read.tune.flatMap(({ note, role, harmony }): Finding[] => {
    const pulse = long(harmony.pulse);
    // held a beat or more over a style's written chord, it is `strays` that looks at it
    if (harmony.given && read.rules.colours && note.end - note.tick >= pulse) return [];
    if (role !== 'hanging' || !harmony.heard || note.end - note.tick < pulse / 2 || (note.tick !== harmony.pulse.tick && note.end - note.tick < pulse)) return [];
    const rubs = read.sounding.notes.filter((o) => o.track !== note.track && together(o, note) >= pulse / 2 && [1, 2, 6, 10, 11].includes(pitchClass(note.midi - o.midi)));
    if (rubs.length === 0) return [];
    return [{ kind: 'hanging', bar: note.bar, tick: note.tick, says: `${nameOf(note)} is outside the chord, rubs against ${rubs.map(nameOf).join(' ')} and no step leads to it or away` }];
  });
}

/** A note outside the key, met once, that no half step ties to its neighbours and no clean chord explains. */
function foreign(read: Read): Finding[] {
  return read.sounding.notes.flatMap((n): Finding[] => {
    const { own, tonic, mode } = homeClasses(read.chart, n.tick);
    const { own: also } = read.rules;
    if (own.has(pitchClass(n.midi)) || also?.[mode]?.includes(pitchClass(n.midi - tonic))) return [];
    if (stepsTo(n, neighbour(read, n, 'before'), 1) || stepsTo(n, neighbour(read, n, 'after'), 1)) return [];
    if (read.sounding.notes.some((o) => o.tick !== n.tick && Math.abs(o.bar - n.bar) <= LIMITS.movedKeyBars && pitchClass(o.midi) === pitchClass(n.midi))) return [];
    const explains = (at: Harmony) => at.heard && (at.given || at.fit > 0.9) && [...(at.chord?.tones ?? []), ...(at.chord?.colours ?? [])].includes(pitchClass(n.midi));
    if (explains(lastBy(read.harmony, (h) => h.pulse.tick, n.tick)) || explains(harmonyUnder(read.harmony, n))) return [];
    return [{ kind: 'foreign', bar: n.bar, tick: n.tick, says: `${nameOf(n)} is outside the key, with no half step into it or out of it and no chord that explains it` }];
  });
}

/** The share of a bar's sound at home in its written chords: a tune note that a step explains is no word against them, for nobody chose them to fit it. */
function heldByWritten(read: Read, bar: number): number {
  const explained = new Set(read.tune.filter((t) => t.role !== 'hanging').map((t) => t.note));
  let [held, all] = [0, 0];
  for (const { pulse, chord } of read.harmony) {
    if (pulse.bar !== bar || !chord) continue;
    for (const n of read.sounding.notes) {
      const length = together(pulse, n);
      all += length;
      if (explained.has(n) || chord.tones.includes(pitchClass(n.midi)) || chord.colours.includes(pitchClass(n.midi))) held += length;
    }
  }
  return all === 0 ? 1 : held / all;
}

/** A bar whose notes no chords explain well; an upbeat needs none of its own. */
function misfits(read: Read): Finding[] {
  return read.chart.bars.flatMap((bar): Finding[] => {
    if (barStart(read.chart, bar.index) < bar.startTick) return [];
    const here = read.harmony.filter((h) => h.pulse.bar === bar.index && h.chord);
    const given = here.some((h) => h.given);
    const fit = given ? heldByWritten(read, bar.index) : here.reduce((s, h) => s + h.fit, 0) / Math.max(1, here.length);
    if (here.length === 0 || fit >= LIMITS.misfit) return [];
    return [{ kind: 'misfit', bar: bar.index, tick: bar.startTick, says: `the ${given ? 'written' : 'best'} chords hold only ${Math.round(100 * fit)}% of what sounds in the bar` }];
  });
}

/**
 * A heard chord with a note outside the key that does not lead on: the next chord is not a fifth below, a half step away or on
 * the same root. Chords written with a piece were chosen by a person, and more than half of real jazz passages hold one that
 * goes elsewhere, so nothing is said of them.
 */
function oddChords(read: Read): Finding[] {
  if (read.harmony.some((h) => h.given)) return [];
  const changes = read.harmony.filter((h, i) => h.chord && sameChord(h, read.harmony[i - 1]) === false);
  return changes.flatMap((h, i): Finding[] => {
    const next = changes[i + 1]?.chord;
    if (h.chord!.inKey || !h.heard || h.fit < 0.8) return [];
    // where the last chord rests is `endings`' to say; a diminished seventh has a half step into any chord
    if (!next || h.chord!.quality === 'dim7' || [0, 1, 5, 11].includes(pitchClass(next.root - h.chord!.root))) return [];
    return [{ kind: 'odd-chord', bar: h.pulse.bar, tick: h.pulse.tick, says: `the chord ${romanOf(read.chart, h.pulse.tick, h.chord!)} is outside the key and goes to ${romanOf(read.chart, changes[i + 1]!.pulse.tick, next)}, where nothing in it leads` }];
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
    if ([6, 10, 11].includes(size) && !atHome(role)) return says(`a leap of ${size} half steps to ${nameOf(note)}, outside the chord`);
    const before = read.tune[i - 1]!;
    if (before.from !== null && size >= LIMITS.twoLeaps && Math.abs(before.from) >= LIMITS.twoLeaps && Math.sign(from) === Math.sign(before.from) && !(atHome(role) && atHome(before.role))) return says(`two wide leaps the same way to ${nameOf(note)}`);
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
  // tied over a bar line, it rests on what sounds in the last bar it reaches
  const rests = Math.max(last.note.tick, barAt(read.chart, last.note.end - 1).startTick);
  const from = (tick: number) => read.sounding.notes.filter((n) => n.end > tick);
  const under = from(rests).some((n) => n !== last.note) ? from(rests) : from(last.note.tick);
  const low = under.reduce((a, b) => (b.midi < a.midi ? b : a), last.note);
  const at = { bar: last.note.bar, tick: last.note.tick };
  const where = `${nameOf(last.note)}${low === last.note ? '' : ` over ${nameOf(low)}`}`;
  const found: Finding[] = [];
  const place = restOf(read, last, low);
  if (place === 'fifth') found.push({ kind: 'half-end', ...at, says: `it ends on ${where}, open on the fifth's chord` });
  if (place === 'open') found.push({ kind: 'open-end', ...at, says: `it ends on ${where}, on neither the home chord nor the fifth's` });
  const lengths = read.tune.map(({ note }) => note.end - note.tick).sort((a, b) => a - b);
  if (last.note.end - last.note.tick < lengths[Math.floor(lengths.length / 2)]!) found.push({ kind: 'short-end', ...at, says: 'the last note is shorter than most of the tune' });
  return found;
}

const barAt = (chart: Chart, tick: number) => lastBy(chart.bars, (b) => b.startTick, tick);

/** The chord a tune note stops over: of written ones the last it sounds over. */
const harmonyAtEnd = (read: Read, { note, harmony }: TuneNote): Harmony => (harmony.given ? lastBy(read.harmony, (h) => h.pulse.tick, note.end - 1) : harmony);

/** What a note is to a chord it sounds over. */
function roleOver(t: TuneNote, { chord }: Harmony): Role {
  const pc = pitchClass(t.note.midi);
  return chord === null || chord.tones.includes(pc) ? 'chord' : chord.colours.includes(pc) ? 'colour' : atHome(t.role) ? 'hanging' : t.role;
}

/** Where the last note of the tune, over the lowest one under it, comes to rest. */
function restOf(read: Read, last: TuneNote, low: Heard): 'home' | 'fifth' | 'open' {
  const { tonic, mode } = homeClasses(read.chart, last.note.tick);
  const [top, bottom] = [last.note, low].map((n) => pitchClass(n.midi - tonic)) as [number, number];
  const { chord, given } = last.harmony;
  const root = chord ? pitchClass(chord.root - tonic) : null;
  if (read.rules.restsOffHome && mode === 'minor' && [0, 5, 7].includes(top)) return 'home';
  if (given) {
    // tied from the fifth's chord into the home one it is home; so is a home note held on while the chords turn back to the start
    const places = [last.harmony, harmonyAtEnd(read, last)].map((h) => (atHome(roleOver(last, h)) && h.chord ? pitchClass(h.chord.root - tonic) : null));
    return places.includes(0) ? 'home' : places.includes(7) ? 'fifth' : 'open';
  }
  // the fifth in both hands is home inside the home chord only
  const fifthsOwn = low !== last.note && bottom === 7 && root === 7;
  const home = [0, mode === 'minor' ? 3 : 4, 7];
  if (home.includes(top) && home.includes(bottom) && !fifthsOwn) return 'home';
  return onFifth(top, bottom) ? 'fifth' : 'open';
}

/** The tune's last note and the lowest under it, in half steps over the home note, spell the fifth's chord: its seventh alone does not. */
const onFifth = (top: number, low: number) => [7, 11].includes(low) ? [7, 11, 2, 5].includes(top) : low === 2 && [7, 11, 2].includes(top);

const round = (x: number) => Math.round(x * 100) / 100;
