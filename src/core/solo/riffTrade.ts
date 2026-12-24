/**
 * The bars a saxophone trades (ft_1_81 rule 20): a riff, the same riff over each chord that follows or another between, and a
 * close that ends like a question, on a note of the chord that is not home. Short ideas said again are what a student can
 * take up and answer; the made phrases of `phrase.ts` are for reading, and read as swing to nobody. Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { Random } from '../random.ts';
import type { Length } from '../templates/index.ts';
import { COLOUR_SCALES, type Cell } from './cells.ts';
import { chordAt, movedOver, rhythmOf, type SoloChord, type SoloNote } from './solo.ts';

const EIGHTH = PPQ / 2;
const BAR = 4 * PPQ;
/** `AX-3 provisional:` how often the second bar is another riff, how often a close is said with a riff's end instead of one long note. */
const OTHER_SHARE = 0.35;
const CLOSE_SHARE = 0.75;
const DRAFTS = 30;
/** The last bar leaves its second half free, for the player to come in. */
const CLOSE_TICKS = 3 * PPQ;
/** Half steps: how far from the last note the next bar still begins near it, and the widest move from bar to bar. */
const NEAR = 5;
const WIDEST = 9;
/** As many half steps of leaps are borne for each two bars that would be alike. */
const COPY = 6;

/** A cell as one bar of written lengths, cut at the bar's end; null where it has notes shorter than an eighth. */
export function riffLengths(cell: Cell): Length[] | null {
  if (cell.notes.some((n) => n.at % EIGHTH !== 0 || n.len % EIGHTH !== 0)) return null;
  const out: Length[] = [];
  let at = 0;
  // a rest is written beat by beat
  const restTo = (end: number) => { while (at < end) { const ticks = Math.min(end - at, PPQ - (at % PPQ)); out.push({ ticks, rest: true }); at += ticks; } };
  for (const n of cell.notes.filter((k) => k.at < BAR)) {
    restTo(n.at);
    const ticks = Math.min(n.len, BAR - n.at);
    out.push({ ticks, rest: false });
    at += ticks;
  }
  restTo(BAR);
  return out;
}

export interface RiffRequest {
  /** The chords of the four bars, from tick 0. */
  readonly chords: readonly SoloChord[];
  /** The riffs and closes the student reads the lengths of. */
  readonly cells: readonly Cell[];
  readonly range: { readonly low: number; readonly high: number };
  /** The home note, and the notes of the key, as pitch classes. */
  readonly home: number;
  readonly key: readonly number[];
  /** Rhythms of riffs heard lately: others come first. */
  readonly heard: readonly string[];
  /** Whether the student reads the moves of a bar; a move from bar to bar may be wider, as a rest or a bar line parts it. */
  readonly reads: (notes: readonly SoloNote[]) => boolean;
}

/** Whether a note is one of the chord's four. */
const inChord = (c: SoloChord, midi: number) => COLOUR_SCALES[c.colour].rests.slice(0, 4).includes(pitchClass(midi - c.root));

/**
 * Whether a bar moved to another chord still spells it: a chord's note is its longest or on a beat, one off the chord held for
 * a beat goes on by step, and one from outside the key (`key`, its pitch classes) by half a step.
 */
export function spells(notes: readonly SoloNote[], chords: readonly SoloChord[], key: readonly number[]): boolean {
  const own = notes.map((n) => inChord(chordAt(chords, n.tick), n.midi));
  const longest = Math.max(...notes.map((n) => n.dur));
  const goes = (i: number) => (notes[i + 1] ? Math.abs(notes[i + 1]!.midi - notes[i]!.midi) : Infinity);
  return notes.some((n, i) => own[i] && (n.tick % PPQ === 0 || n.dur === longest)) && notes.every((n, i) => own[i] || ((n.dur < PPQ || goes(i) <= 2) && (key.includes(pitchClass(n.midi)) || goes(i) === 1)));
}

/** Four bars of riffs, and the rhythm to know them by; null where no riff the student reads fits the chords. */
export function makeRiffs(r: RiffRequest, random: Random): { readonly notes: readonly SoloNote[]; readonly rhythm: string } | null {
  const plays = (midi: number) => midi >= r.range.low && midi <= r.range.high;
  const centre = (r.range.low + r.range.high) / 2;

  /** Every way a cell of these roles lies in the bar from `start`, on the keys of the instrument. */
  const ways = (roles: readonly Cell['role'][], start: number, near: number | null) => {
    const chord = chordAt(r.chords, start);
    return r.cells.filter((c) => roles.includes(c.role) && c.over === chord.colour).flatMap((cell) => {
      const out: { notes: SoloNote[]; weight: number }[] = [];
      for (let base = r.range.low - 24 + pitchClass(chord.root - r.range.low); base <= r.range.high; base += 12) {
        const notes = cell.notes.filter((n) => n.at < BAR).map((n) => ({ tick: start + n.at, dur: Math.min(n.len, BAR - n.at), midi: base + n.half }));
        if (!notes.every((n) => plays(n.midi))) continue;
        const mean = notes.reduce((sum, n) => sum + n.midi, 0) / notes.length;
        const far = near === null ? 0 : (notes[0]!.midi - near) / NEAR;
        out.push({ notes, weight: Math.exp(-(((mean - centre) / NEAR) ** 2) - far ** 2) });
      }
      return out;
    });
  };
  const spelled = (moved: SoloNote[] | null) => (moved && spells(moved, r.chords, r.key) ? moved : null);
  /** A riff in a bar, another than those of `but`; moved to fit where the bar has a second chord. */
  const riff = (start: number, near: number | null, but: readonly string[]): SoloNote[] | null => {
    const all = ways(['riff', 'easy'], start, near);
    const fresh = all.filter((w) => !but.includes(rhythmOf(w.notes)));
    if (all.length === 0) return null;
    const { notes } = random.weighted((fresh.length > 0 ? fresh : all).map((w) => [w, w.weight] as const));
    const whole = chordAt(r.chords, start) === chordAt(r.chords, start + BAR - 1);
    return whole ? notes : spelled(movedOver(notes, 0, r.chords, notes[0]!.midi, plays, random));
  };
  const close = (start: number, near: number): SoloNote[] | null => {
    // the root of a chord at rest closes as home does, and a clipped last note is no question
    const open = (n: SoloNote) => {
      const chord = chordAt(r.chords, n.tick), pitch = pitchClass(n.midi);
      return n.dur >= PPQ && inChord(chord, n.midi) && pitch !== r.home && !(pitch === chord.root && (chord.colour === 'maj' || chord.colour === 'm6'));
    };
    const ends = ways(['close'], start, near).filter(({ notes }) => open(notes.at(-1)!) && notes.at(-1)!.tick + notes.at(-1)!.dur <= start + CLOSE_TICKS);
    if (ends.length > 0 && random.chance(CLOSE_SHARE)) return random.weighted(ends.map((w) => [w, w.weight] as const)).notes;
    const held = Array.from({ length: 2 * NEAR + 1 }, (_, i) => ({ tick: start, dur: 2 * PPQ, midi: near - NEAR + i })).filter((n) => plays(n.midi) && open(n));
    return held.length === 0 ? null : [held.reduce((best, n) => (Math.abs(n.midi - near) < Math.abs(best.midi - near) ? n : best))];
  };
  const same = (a: readonly SoloNote[], b: readonly SoloNote[]) => a.map((n) => n.midi).join() === b.map((n) => n.midi).join() && rhythmOf(a) === rhythmOf(b);
  const draft = () => {
    const first = riff(0, null, r.heard);
    if (!first) return null;
    const rhythm = rhythmOf(first);
    const again = (bar: number) => spelled(movedOver(first, bar * BAR, r.chords, first[0]!.midi, plays, random));
    const second = random.chance(OTHER_SHARE) ? riff(BAR, first.at(-1)!.midi, [rhythm, ...r.heard]) : again(1);
    const third = again(2);
    const last = third && close(3 * BAR, third.at(-1)!.midi);
    if (!second || !third || !last) return null;
    const bars = [first, second, third, last];
    const leaps = bars.slice(1).map((b, i) => Math.abs(b[0]!.midi - bars[i]!.at(-1)!.midi));
    const notes = bars.flat();
    return Math.max(...leaps) > WIDEST || !bars.every(r.reads) ? null : { notes, rhythm, cost: leaps.reduce((a, b) => a + b, 0) + COPY * [same(first, second), same(first, third), same(second, third)].filter(Boolean).length };
  };
  let best: ReturnType<typeof draft> = null;
  for (let i = 0; i < DRAFTS; i++) {
    const made = draft();
    if (made && (!best || made.cost < best.cost)) best = made;
  }
  return best && { notes: best.notes, rhythm: best.rhythm };
}
