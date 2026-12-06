/**
 * A lead line in seconds as a piece of the piece maker (ft_Y_23): the tempo and the first beat are guessed (and put right by
 * the person), starts and ends snap to the sixteenth, the key is the one whose scale holds most of the notes, and the notes
 * go in the right hand. What does not fit is listed, never dropped silently. Pure.
 *
 * AX-3 provisional: a recording is never on a grid, so the person is shown the guess and may change the tempo, the first
 * beat, the meter and whether eighths are swung (a swung pair, long then short, is written as two straight eighths); a
 * neural beat tracker would guess better and cost far more.
 */
import { PPQ } from '../chart/time';
import { BPM_MAX, BPM_MIN, GRID, LENGTH_TICKS, MAX_BARS, placeNote, type EditorLength, type EditorPiece } from '../editor/model';
import { spellKey } from '../editor/playEntry';
import type { ImportProblem } from '../editor/fromChart';
import type { KeyMode } from '../editor/key';
import type { LeadNote } from './melody';
import type { Draft as StudioDraft } from './studio';

export interface Grid {
  /** Beats a minute of the grid, a fraction allowed: a whole number drifts half a beat over a long piece. */
  bpm: number;
  /** The second at which the first beat of the first bar sounds. */
  offset: number;
  beats: 2 | 3 | 4;
  /** Eighths played long and short (two thirds and one third of a beat) are read as two straight eighths. */
  swing: boolean;
}

const UNIT = GRID; // a sixteenth in ticks
const UNITS_PER_BEAT = PPQ / UNIT;

/** Where in its beat a swung second eighth sounds. */
const SWUNG = 2 / 3;

/** Position in beats of a second in the recording, with a swung second eighth moved to the half beat (straight otherwise). */
export function beatsAt(seconds: number, grid: Grid): number {
  const p = ((seconds - grid.offset) * grid.bpm) / 60;
  if (!grid.swing) return p;
  const whole = Math.floor(p);
  const f = p - whole;
  return whole + (f < SWUNG ? (f / SWUNG) * 0.5 : 0.5 + ((f - SWUNG) / (1 - SWUNG)) * 0.5);
}

/** The second at which a position in beats sounds in the recording (the inverse of `beatsAt`), for drawing the draft over it. */
export function secondsAt(beats: number, grid: Grid): number {
  const whole = Math.floor(beats);
  const f = beats - whole;
  const p = !grid.swing ? beats : whole + (f < 0.5 ? (f / 0.5) * SWUNG : SWUNG + ((f - 0.5) / 0.5) * (1 - SWUNG));
  return grid.offset + (p * 60) / grid.bpm;
}

/**
 * A guess of the tempo and of where a beat falls: the grid whose beats the note starts line up with best, among 60 to 260
 * beats a minute, with a mild preference for the middle (a tempo and its double fit the same notes). The first note is taken
 * as the first beat of the first bar.
 */
export function guessGrid(leads: readonly LeadNote[], beats: 2 | 3 | 4 = 4): Grid | null {
  if (leads.length < 4) return null;
  let best = { bpm: 120, fit: -1, phase: 0 };
  for (let bpm = 60; bpm <= 260; bpm += 0.25) {
    const period = 60 / bpm;
    let re = 0;
    let im = 0;
    let weight = 0;
    for (const l of leads) {
      const angle = (2 * Math.PI * l.start) / period;
      re += l.strength * Math.cos(angle);
      im += l.strength * Math.sin(angle);
      weight += l.strength;
    }
    const fit = (Math.hypot(re, im) / weight) * (1 - 0.15 * Math.abs(Math.log2(bpm / 120)));
    if (fit > best.fit) best = { bpm, fit, phase: ((Math.atan2(im, re) / (2 * Math.PI)) * period + period) % period };
  }
  const period = 60 / best.bpm;
  const offset = best.phase + Math.round((leads[0]!.start - best.phase) / period) * period;
  return { bpm: best.bpm, offset, beats, swing: false };
}

/** The key whose scale holds most of the notes by length (the tonic and its fifth count a little more), major or minor. */
export function guessKey(leads: readonly LeadNote[]): { fifths: number; mode: KeyMode } {
  const time = new Array<number>(12).fill(0);
  for (const l of leads) time[l.midi % 12]! += l.end - l.start;
  const major = [0, 2, 4, 5, 7, 9, 11];
  let best = { fifths: 0, mode: 'major' as KeyMode, score: -Infinity };
  for (let fifths = -7; fifths <= 7; fifths++) {
    const tonic = (((fifths * 7) % 12) + 12) % 12;
    for (const mode of ['major', 'minor'] as const) {
      const root = mode === 'major' ? tonic : (tonic + 9) % 12;
      const scale = new Set(major.map((s) => (tonic + s) % 12));
      let score = 0;
      for (let pc = 0; pc < 12; pc++) score += scale.has(pc) ? time[pc]! : -time[pc]!;
      score += 0.5 * (time[root]! + time[(root + 7) % 12]!) - 0.02 * Math.abs(fifths);
      if (score > best.score) best = { fifths, mode, score };
    }
  }
  return { fifths: best.fifths, mode: best.mode };
}

/** A gap of this many sixteenths or fewer before the next note is closed by lengthening the note (AX-3 provisional: an eighth). */
const FILL_GAP = 2;

const SIZES: readonly (readonly [number, EditorLength])[] = [
  [16, 'whole'], [12, 'dottedHalf'], [8, 'half'], [6, 'dottedQuarter'], [4, 'quarter'], [3, 'dottedEighth'], [2, 'eighth'], [1, 'sixteenth'],
];

/** A run of sixteenths as the lengths the piece maker has, longest first. */
export function lengthsOf(units: number): EditorLength[] {
  const out: EditorLength[] = [];
  let left = units;
  for (const [size, length] of SIZES) {
    while (left >= size) {
      out.push(length);
      left -= size;
    }
  }
  return out;
}

export interface Dropped {
  midi: number;
  /** Seconds in the recording. */
  at: number;
  /** The sixteenth the note snapped to, counted from the first bar (negative before it). */
  unit: number;
  why: 'before the first bar' | 'past the last bar' | 'outside the keyboard' | 'no room' | 'two notes in one sixteenth';
}

/** What the grid made of a lead line, with the places the grid could not hold; `studioDraft` makes it the import studio's draft. */
export interface AudioDraft {
  piece: EditorPiece;
  dropped: Dropped[];
  /** Each lead note kept, as snapped: the sixteenth it starts at (counted from the first bar), its length in sixteenths and its second in the recording. */
  snapped: { midi: number; unit: number; units: number; at: number }[];
}

export interface DraftOptions {
  title: string;
  fifths: number;
  mode: KeyMode;
}

/** The lead line as a piece (right hand) on `grid`. */
export function draftFrom(leads: readonly LeadNote[], grid: Grid, options: DraftOptions): AudioDraft {
  const barUnits = grid.beats * UNITS_PER_BEAT;
  const dropped: Dropped[] = [];
  const snapped: AudioDraft['snapped'] = [];
  // two notes that snap to one sixteenth cannot both be written: the stronger stays, the other is listed
  const raw: { l: LeadNote; from: number; to: number }[] = [];
  for (const l of leads) {
    const here = { l, from: Math.round(beatsAt(l.start, grid) * UNITS_PER_BEAT), to: Math.round(beatsAt(l.end, grid) * UNITS_PER_BEAT) };
    const last = raw[raw.length - 1];
    if (last && last.from === here.from) {
      const weaker = here.l.strength > last.l.strength ? last : here;
      dropped.push({ midi: weaker.l.midi, at: weaker.l.start, unit: here.from, why: 'two notes in one sixteenth' });
      if (weaker === last) raw[raw.length - 1] = here;
      continue;
    }
    raw.push(here);
  }
  for (const [i, { l, from, to }] of raw.entries()) {
    if (from < 0) {
      dropped.push({ midi: l.midi, at: l.start, unit: from, why: 'before the first bar' });
      continue;
    }
    const next = raw[i + 1];
    // a note ends where the next begins when the gap is small: the model hears a note die early, and a staff full of rests is
    // harder to read than a tune that runs on (AX-0)
    const end = Math.max(from + 1, next && next.from > from ? (next.from - to <= FILL_GAP ? next.from : Math.min(to, next.from)) : to);
    snapped.push({ midi: l.midi, unit: from, units: end - from, at: l.start });
  }
  const last = snapped.reduce((m, s) => Math.max(m, s.unit + s.units), 0);
  const bars = Math.min(MAX_BARS, Math.max(4, Math.ceil(Math.ceil(last / barUnits) / 4) * 4));
  let piece: EditorPiece = {
    title: options.title,
    hands: 'RH',
    beats: grid.beats,
    bars,
    bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(grid.bpm))),
    fifths: options.fifths,
    mode: options.mode,
    notes: [],
  };
  const kept: AudioDraft['snapped'] = [];
  for (const s of snapped) {
    if (s.unit >= bars * barUnits) {
      dropped.push({ midi: s.midi, at: s.at, unit: s.unit, why: 'past the last bar' });
      continue;
    }
    // split at bar lines, then into the lengths the piece maker has; every piece but the last is tied to the next
    const pieces: { bar: number; start: number; length: EditorLength }[] = [];
    for (let unit = s.unit, left = s.units; left > 0; ) {
      const bar = Math.floor(unit / barUnits);
      if (bar >= bars) break;
      const inBar = Math.min(left, (bar + 1) * barUnits - unit);
      let start = unit - bar * barUnits;
      for (const length of lengthsOf(inBar)) {
        pieces.push({ bar, start: start * UNIT, length });
        start += LENGTH_TICKS[length] / UNIT;
      }
      unit += inBar;
      left -= inBar;
    }
    const { step, octave, alter } = spellKey(piece, s.midi);
    let next = piece;
    let refused: 'outside the keyboard' | 'no room' | null = null;
    for (const [i, p] of pieces.entries()) {
      const placed = placeNote(next, { hand: 'RH', bar: p.bar, start: p.start, length: p.length, step, octave, alter, ...(i < pieces.length - 1 ? { tieNext: true } : {}) });
      if (!placed.ok) {
        refused = placed.reason === 'range' ? 'outside the keyboard' : 'no room';
        break;
      }
      next = placed.piece;
    }
    if (refused) {
      dropped.push({ midi: s.midi, at: s.at, unit: s.unit, why: refused });
      continue;
    }
    piece = next;
    kept.push(s);
  }
  return { piece, dropped, snapped: kept };
}

/**
 * The draft as the import studio keeps it: a note left out where a bar of the piece holds its place is a problem of that bar
 * (so the check step counts it), the others, before the first bar or past the last, are only said in words.
 */
export function studioDraft(draft: AudioDraft, grid: Grid): StudioDraft {
  const barUnits = grid.beats * UNITS_PER_BEAT;
  const problems: ImportProblem[] = draft.dropped
    .filter((d) => d.unit >= 0 && d.unit < draft.piece.bars * barUnits)
    .map((d) => ({ bar: Math.floor(d.unit / barUnits) + 1, beat: (d.unit % barUnits) / UNITS_PER_BEAT + 1, hand: 'RH' as const, what: `a note left out: ${d.why}` }));
  const warnings = draft.dropped.map((d) => `left out: MIDI ${d.midi} at ${d.at.toFixed(2)} s, ${d.why}`);
  return { kind: 'audio', piece: draft.piece, problems, warnings };
}
