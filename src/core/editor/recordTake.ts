/**
 * Writing a piece as it is played (ft_1_02f): the keys of a take, timed in ticks from the take's first bar line, become notes
 * on the staves, snapped to a grid, cut at bar lines into tied notes, and chords where keys of one hand start together. Pure:
 * the screen turns key times into ticks with the take's tempo and draws what this returns after every bar.
 *
 * `AX-3 provisional:` a start and an end snap to the nearest grid step; a note is at least one step long; keys of a hand that
 * snap to one start are a chord as long as its longest key; a note of a hand ends where that hand's next note starts (a
 * legato overlap is cut, never written as two voices); the sustain pedal is not read; a run is split
 * by the beats of the meter (`runLengths`).
 */
import type { Alter } from '../chart/key';
import type { Spelling } from '../chart/pitch';
import { beatQuarters, PPQ, pulsesPerBar } from '../chart/time';
import { clampMetronomeBpm } from '../transport/practiceSpeed';
import {
  barLength, barOffset, barStartTick, barTicks, GRID, KEY_HIGH, KEY_LOW, LENGTH_TICKS, MAX_BARS, meterOf, placedRests, placeNote,
  type EditorHand, type EditorLength, type EditorMeter, type EditorPiece,
} from './model';
import { clearBars, type BarRange } from './bars';
import { keyAtBar, meterAtBar, meterChanges, wholeBarAt } from './changes';
import { ensureBars, spellKey, staffFor, type StaffMode } from './playEntry';

/** The grid a take snaps to: the shortest note it writes. */
export type TakeGrid = 'quarter' | 'eighth' | 'sixteenth';

export const TAKE_GRID_TICKS: Readonly<Record<TakeGrid, number>> = { quarter: PPQ, eighth: PPQ / 2, sixteenth: PPQ / 4 };

/** One key of a take: when it went down and up, in ticks from the take's first bar line; `up` null while it is held. */
export interface TakeKey {
  readonly midi: number;
  readonly down: number;
  readonly up: number | null;
}

export interface TakeOptions {
  readonly staff: StaffMode;
  readonly grid: TakeGrid;
  /** The tick the take has reached: a key still held ends here. */
  readonly now: number;
  /** How a key that starts at a tick is written; by the piece's key when absent (`spellKey`). */
  readonly spell?: (midi: number, tick: number) => Spelling;
  /** The tick nothing sounds past: a note held over it is cut there (the end of the bars played again, `writePunch`). */
  readonly until?: number;
}

/** A key the take could not write, and why. */
export interface TakeDrop {
  readonly midi: number;
  readonly down: number;
  readonly why: 'before the start' | 'past the last bar' | 'outside the keyboard' | 'no room';
}

export interface TakeResult {
  readonly piece: EditorPiece;
  readonly dropped: readonly TakeDrop[];
}

/**
 * Where a take starts: the bar after the last bar holding a note or a placed rest of either hand, so a take never writes over
 * what is written; bar 0 on an empty piece. It may be past the last bar (the take adds bars).
 */
export function takeStartBar(piece: EditorPiece): number {
  const bars = [...piece.notes.map((n) => n.bar), ...placedRests(piece).map((r) => r.bar)];
  return bars.length === 0 ? 0 : Math.max(...bars) + 1;
}

/** Song milliseconds to take ticks: `ms` after the take's first bar line at `bpm` quarter beats a minute. */
export function takeTick(ms: number, startMs: number, bpm: number): number {
  return ((ms - startMs) * bpm * PPQ) / 60_000;
}

/** What the click counts while a take runs from `startBar`: that bar's time, and each later change of time at its click (core_09.AC108). */
export function takeClicks(piece: EditorPiece, startBar: number): { beatsPerBar: number; beatQuarters: number; changes: { beat: number; beatsPerBar: number; beatQuarters: number }[] } {
  const clicksOf = (bar: number) => {
    const meter = meterOf(meterAtBar(piece, bar));
    return { beatsPerBar: pulsesPerBar(meter), beatQuarters: beatQuarters(meter) };
  };
  const changes = meterChanges(piece).filter((m) => m.bar > startBar).map(({ bar }) => {
    let beat = 0;
    for (let b = startBar; b < bar; b++) beat += clicksOf(b).beatsPerBar;
    return { beat, ...clicksOf(bar) };
  });
  return { ...clicksOf(startBar), changes };
}

/** How many of the `beats` of silence that end a take are left at `now`, 0 when it ends (ft_1_02f.AC6): all of them while a key is held or since less than a beat. */
export function silenceLeft(keys: readonly TakeKey[], now: number, beatTicks: number, beats: number): number {
  if (keys.some((k) => k.up === null)) return beats;
  const lastSound = keys.reduce((m, k) => Math.max(m, k.up ?? k.down), 0);
  return Math.max(0, Math.min(beats, beats - Math.floor((now - lastSound) / beatTicks)));
}

const SIZES: readonly EditorLength[] = ['whole', 'dottedHalf', 'half', 'dottedQuarter', 'quarter', 'dottedEighth', 'eighth', 'sixteenth'];

/** `ticks` as the lengths the piece maker has, longest first; with `whole`, only lengths of whole beats. */
function longestFirst(ticks: number, whole = 1): EditorLength[] {
  const out: EditorLength[] = [];
  let left = ticks;
  for (const length of SIZES.filter((l) => LENGTH_TICKS[l] % whole === 0)) {
    while (left >= LENGTH_TICKS[length]) {
      out.push(length);
      left -= LENGTH_TICKS[length];
    }
  }
  return out;
}

/** The beat a meter is counted in, in ticks: a dotted quarter where the eighths go in threes, else the meter's own note. */
export function pulseTicks(piece: EditorMeter): number {
  const unit = barTicks(piece) / piece.beats;
  return piece.unit === 8 && piece.beats % 3 === 0 ? 3 * unit : unit;
}

/**
 * A run of ticks (whole sixteenths) from `from` in a whole bar as tied lengths that let the beats be seen (ft_1_02f rule 3):
 * a start off the beat is first filled up to the next one, then come the whole beats, then what is left. One length that
 * says it all from a beat stays one (a dotted quarter), as does a beat between two half beats (eighth, quarter, eighth), but
 * not over the middle of a bar of four.
 */
export function runLengths(from: number, ticks: number, at: { pulse: number; bar: number }): EditorLength[] {
  const { pulse, bar } = at;
  const inThrees = pulse === LENGTH_TICKS.dottedQuarter;
  const into = from % pulse;
  if (into > 0) {
    const middle = bar === 4 * pulse && from < bar / 2 && from + ticks > bar / 2;
    if (!inThrees && into === pulse / 2 && ticks === pulse && !middle) return longestFirst(ticks);
    const fill = Math.min(ticks, pulse - into);
    return [...longestFirst(fill), ...(ticks > fill ? runLengths(from + fill, ticks - fill, at) : [])];
  }
  if (!inThrees && SIZES.some((l) => LENGTH_TICKS[l] === ticks)) return longestFirst(ticks);
  const rest = ticks % pulse;
  return [...longestFirst(ticks - rest, pulse), ...longestFirst(rest)];
}

/** The bar and the tick in it of `tick` counted from the start of `startBar`; null past the last bar. */
export function placeOfTick(piece: EditorPiece, startBar: number, tick: number): { bar: number; start: number } | null {
  const at = barStartTick(piece, startBar) + tick;
  for (let bar = startBar; bar < piece.bars; bar++) {
    const from = barStartTick(piece, bar);
    if (at < from + barLength(piece, bar)) return { bar, start: at - from };
  }
  return null;
}

interface Onset { hand: EditorHand; from: number; to: number; keys: TakeKey[] }

/**
 * The take written into `base` from `startBar`: every key snapped to `grid`, split at the bar lines into tied notes, the piece
 * grown by four bars at a time (never past MAX_BARS) to hold it. The same keys always give the same piece, so the screen
 * writes the take again from `base` after each bar and the whole take is one undo step.
 */
export function writeTake(base: EditorPiece, startBar: number, keys: readonly TakeKey[], o: TakeOptions): TakeResult {
  const grid = TAKE_GRID_TICKS[o.grid];
  const snap = (tick: number) => Math.round(tick / grid) * grid;
  const dropped: TakeDrop[] = [];
  // the chords of each hand: keys that snap to one start
  const onsets: Onset[] = [];
  for (const key of [...keys].sort((a, b) => a.down - b.down || a.midi - b.midi)) {
    const from = Math.max(0, snap(key.down));
    // a key played before the first bar line by more than half a step is not part of the take
    if (snap(key.down) < 0) {
      dropped.push({ midi: key.midi, down: key.down, why: 'before the start' });
      continue;
    }
    const to = Math.min(Math.max(from + grid, snap(key.up ?? o.now)), o.until ?? Infinity);
    const hand = staffFor(key.midi, o.staff);
    const chord = onsets.find((c) => c.hand === hand && c.from === from);
    if (chord) {
      chord.to = Math.max(chord.to, to);
      if (!chord.keys.some((k) => k.midi === key.midi)) chord.keys.push(key);
    } else onsets.push({ hand, from, to, keys: [key] });
  }
  // a note ends where the next of its hand starts (a key let go less than half a step early already snaps to it)
  for (const hand of ['RH', 'LH'] as const) {
    const own = onsets.filter((c) => c.hand === hand).sort((a, b) => a.from - b.from);
    for (const [i, c] of own.entries()) {
      const next = own[i + 1];
      if (next && next.from < c.to) c.to = next.from;
    }
  }
  const lastTick = onsets.reduce((m, c) => Math.max(m, c.to), 0);
  let piece = ensureBars(base, startBar);
  // grow until the last tick has a bar (each growth may change which bar is the short last one of a pick-up piece)
  for (let i = 0; i < MAX_BARS && placeOfTick(piece, startBar, Math.max(0, lastTick - 1)) === null && piece.bars < MAX_BARS; i++) {
    piece = ensureBars(piece, piece.bars);
  }
  for (const c of onsets.sort((a, b) => a.from - b.from)) {
    // the run of the chord cut at each bar line into the lengths the piece maker has; every part but the last tied onward
    const parts: { bar: number; start: number; length: EditorLength }[] = [];
    let tick = c.from;
    let past = false;
    while (tick < c.to) {
      const place = placeOfTick(piece, startBar, tick);
      if (!place) {
        past = true;
        break;
      }
      const room = Math.min(c.to - tick, barLength(piece, place.bar) - place.start);
      let start = place.start;
      for (const length of runLengths(barOffset(piece, place.bar) + place.start, room - (room % GRID), { pulse: pulseTicks(meterAtBar(piece, place.bar)), bar: wholeBarAt(piece, place.bar) })) {
        parts.push({ bar: place.bar, start, length });
        start += LENGTH_TICKS[length];
      }
      tick += room;
    }
    if (parts.length === 0) {
      for (const key of c.keys) dropped.push({ midi: key.midi, down: key.down, why: past ? 'past the last bar' : 'no room' });
      continue;
    }
    for (const key of c.keys) {
      const { step, octave, alter } = o.spell?.(key.midi, c.from) ?? spellKey(keyAtBar(piece, parts[0]!.bar), key.midi);
      const spelled = { step, octave, alter: alter as Alter };
      let next = piece;
      let refused: TakeDrop['why'] | null = null;
      for (const [i, part] of parts.entries()) {
        const placed = placeNote(next, { hand: c.hand, ...part, ...spelled, ...(i < parts.length - 1 ? { tieNext: true } : {}) });
        if (!placed.ok) {
          refused = placed.reason === 'range' ? 'outside the keyboard' : 'no room';
          break;
        }
        next = placed.piece;
      }
      if (refused) dropped.push({ midi: key.midi, down: key.down, why: refused });
      else piece = next;
    }
  }
  return { piece, dropped };
}

/** Whether a piece can hold the key: one of the piano's. */
export const holdsKey = (midi: number): boolean => midi >= KEY_LOW && midi <= KEY_HIGH;

/** How long the bars of `range` last, in ticks: a take over them ends there by itself (ft_1_02f.AC11). */
export function rangeTicks(piece: EditorPiece, range: BarRange): number {
  return barStartTick(piece, range.to) + barLength(piece, range.to) - barStartTick(piece, range.from);
}

/**
 * Bars played again (ft_1_02f.AC11): the take over the bars of `range`, which takes the place of what they held. Only as far as
 * the take has come, so the bars it has not reached stay as they were when it is stopped early; and only on the staves it has
 * keys for, so the tune is played again without losing the left hand. A key that starts after the bars is no part of it, a
 * note held over their end is cut there, and a tie into them from the bar before goes: its note was struck again.
 */
export function writePunch(base: EditorPiece, range: BarRange, keys: readonly TakeKey[], o: Omit<TakeOptions, 'until'>): TakeResult {
  const grid = TAKE_GRID_TICKS[o.grid];
  const snap = (tick: number) => Math.round(tick / grid) * grid;
  const until = rangeTicks(base, range);
  const played = keys.filter((k) => snap(k.down) < until);
  // a key the piece cannot hold is only counted: it empties no staff, reaches no bar and cuts no note
  const inside = played.filter((k) => holdsKey(k.midi));
  const unheld = played.filter((k) => !holdsKey(k.midi)).map((k): TakeDrop => ({ midi: k.midi, down: k.down, why: 'outside the keyboard' }));
  if (inside.length === 0) return { piece: base, dropped: unheld };
  const ends = inside.map((k) => Math.max(Math.max(0, snap(k.down)) + grid, snap(k.up ?? o.now)));
  const reached = placeOfTick(base, range.from, Math.min(until, Math.max(snap(o.now), ...ends)) - 1)?.bar ?? range.to;
  const hands = [...new Set(inside.map((k) => staffFor(k.midi, o.staff)))];
  const cleared = clearBars(base, { from: range.from, to: Math.min(range.to, reached) }, hands);
  const struck = {
    ...cleared,
    notes: cleared.notes.map((n) => {
      if (!n.tieNext || n.bar !== range.from - 1 || !hands.includes(n.hand) || n.start + LENGTH_TICKS[n.length] < barLength(base, n.bar)) return n;
      const free = { ...n };
      delete free.tieNext;
      return free;
    }),
  };
  const taken = writeTake(struck, range.from, inside, { ...o, until });
  return { piece: taken.piece, dropped: [...unheld, ...taken.dropped] };
}

/** The tempos a take can be played at, in percent of the piece's own (ft_1_02f.AC12). `AX-3 provisional.` */
export const TAKE_PERCENTS = [100, 75, 50] as const;
export type TakePercent = (typeof TAKE_PERCENTS)[number];

/** The tempo a take runs at: `percent` of the piece's, no slower than the click goes. The keys and the click both keep it. */
export function takeBpm(pieceBpm: number, percent: TakePercent): number {
  return clampMetronomeBpm((pieceBpm * percent) / 100);
}

/**
 * The keys that come after bars played again have ended by themselves (ft_1_02f.AC13): the student often plays on into the next
 * bar, and that must not start the bars once more over what was just written. Keys only sound until none has been down for
 * `restMs`; the next key then starts a take.
 */
export interface PlayingOn {
  readonly held: readonly number[];
  readonly lastMs: number;
  readonly restMs: number;
}

/** A key while playing on: what is held now, or null when the key comes after the rest and starts a take. */
export function playOn(state: PlayingOn, key: { midi: number; down: boolean; atMs: number }): PlayingOn | null {
  if (key.down && state.held.length === 0 && key.atMs - state.lastMs >= state.restMs) return null;
  const held = state.held.filter((m) => m !== key.midi);
  return { ...state, held: key.down ? [...held, key.midi] : held, lastMs: key.atMs };
}
