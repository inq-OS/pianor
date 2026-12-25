/**
 * What a character hums (ft_1_82 rule 2): the sung lines of its voice's tunes (ft_1_70), cut out of the tunebook and kept
 * from the home note, so a line can be laid over any chord of a place's music. One file per voice,
 * `content/voices/<id>/sayings.json`, built by `npm run voices:build`. Pure.
 */
import { z } from 'zod';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { swungTick } from '../chart/swing.ts';
import { pulseTicks } from '../chart/time.ts';

export const SAYINGS_SCHEMA_VERSION = 1;

/** One note of a line: half steps and steps of the scale from the tune's home note, its start and length in beats. In the file it is these four in a row. */
const lineNote = z.tuple([z.int(), z.int(), z.number().min(0), z.number().positive()]).transform(([half, step, at, len]) => ({ half, step, at, len }));

const sayingsSchema = z
  .object({
    schemaVersion: z.literal(SAYINGS_SCHEMA_VERSION),
    id: z.string().min(1),
    /** What each tune is called, by its id: the character tells it when asked (ft_1_82.AC13). */
    titles: z.record(z.string().min(1), z.string().min(1)).optional(),
    /** Each line with the tune it is of, and which of its lines, the first 0. */
    lines: z.array(z.object({ tune: z.string().min(1), line: z.int().min(0), notes: z.array(lineNote).min(3) }).strict()).min(1),
  })
  .strict();

export type SayingsFile = z.input<typeof sayingsSchema>;
export type Sayings = z.output<typeof sayingsSchema>;
export type Line = Sayings['lines'][number];
export type LineNote = Line['notes'][number];
/** A line of a tune from outside the voice's own file; `exact`: only as the tune goes, in any key, never bent to the chord: the student is about to read it. */
export type HeardLine = Line & { readonly exact?: boolean };

/** `AX-3 provisional:` a line has this many notes, and a note this many beats long, or a rest, ends one. */
export const LINE_RULES = { fewest: 4, most: 12, restBeats: 2 } as const;

/** A tune's top notes with ties joined: when each is struck, and for how long it sounds. */
export function struck(chart: Chart): (ChartNote & { end: number })[] {
  const out: (ChartNote & { end: number; ties: boolean })[] = [];
  // the tune is the right hand's in a piece for two hands
  const tune = chart.tracks.find((t) => t.role === 'play' && t.hand === 'RH')?.id ?? chart.notes[0]?.track;
  const melody = chart.notes.filter((x) => x.voice === 1 && x.track === tune).sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  for (const n of melody.filter((x, i) => melody[i - 1]?.tick !== x.tick)) {
    const held = out.find((o) => o.ties && o.midi === n.midi && o.end === n.tick);
    if (held) {
      held.end = n.tick + n.dur;
      held.ties = n.tieNext === true;
    } else out.push({ ...n, end: n.tick + n.dur, ties: n.tieNext === true });
  }
  return out;
}

const LETTERS = 'CDEFGAB';
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];

/** The lines of one tune: cut after a long note or a rest, too short a line joined to the next (the last one to the one before), too long a one cut again after its longest notes; each with the beat it begins on. */
function cutLines(chart: Chart): { from: number; notes: SayingsFile['lines'][number]['notes'] }[] {
  const beat = pulseTicks(chart.meterMap[0]!);
  const { fifths, mode } = chart.keyMap[0]!;
  const letter = (((fifths * 4 + (mode === 'minor' ? 5 : 0)) % 7) + 7) % 7;
  const signed = fifths * 7 + (mode === 'minor' ? 9 : 0);
  const homePc = ((signed % 12) + 12) % 12;
  const notes = struck(chart);
  const heard = (tick: number) => (chart.swing ? swungTick(tick) : tick);
  const lines: (typeof notes)[] = [];
  let open: typeof notes = [];
  notes.forEach((n, i) => {
    open.push(n);
    const next = notes[i + 1];
    const wait = next ? next.tick - n.tick : Infinity;
    if (wait < LINE_RULES.restBeats * beat || (next && open.length < LINE_RULES.fewest)) return;
    if (open.length >= LINE_RULES.fewest) lines.push(open);
    else lines.at(-1)?.push(...open);
    open = [];
  });
  // the home note nearest under the tune's middle, so a line's numbers stay small
  const middle = notes.reduce((sum, n) => sum + n.midi, 0) / notes.length;
  let home = Math.round((middle - homePc) / 12) * 12 + homePc;
  if (home > middle) home -= 12;
  const homeSteps = LETTERS.length * Math.floor((home - SEMITONES[letter]! + 1) / 12) + letter;
  const cut = (line: typeof notes): (typeof notes)[] => {
    if (line.length <= LINE_RULES.most) return [line];
    // both parts are lines: neither has fewer notes than one needs
    const last = Math.min(LINE_RULES.most, line.length - LINE_RULES.fewest);
    const lengths = line.slice(0, last).map((n, i) => (i + 1 >= LINE_RULES.fewest ? n.end - n.tick : 0));
    const end = lengths.lastIndexOf(Math.max(...lengths)) + 1;
    return [line.slice(0, end), ...cut(line.slice(end))];
  };
  return lines.flatMap(cut).map((kept) => {
    const from = kept[0]!.tick;
    return {
      from: heard(from) / beat,
      notes: kept.map((n) => [
        n.midi - home,
        (n.spelling.octave + 1) * 7 + LETTERS.indexOf(n.spelling.step) - homeSteps,
        round((heard(n.tick) - heard(from)) / beat),
        round((heard(n.end) - heard(n.tick)) / beat),
      ]),
    };
  });
}

export const linesOf = (tune: string, chart: Chart): SayingsFile['lines'] => cutLines(chart).map(({ notes }, line) => ({ tune, line, notes }));

/** How often each degree of the scale goes to each other in the lines (0 the home note). */
export function movesIn({ lines }: Sayings): number[][] {
  const moves = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0));
  const degree = ({ step }: LineNote) => ((step % 7) + 7) % 7;
  for (const { notes } of lines) notes.slice(1).forEach((n, i) => { moves[degree(notes[i]!)]![degree(n)]!++; });
  return moves;
}

const round = (x: number) => Math.round(x * 1000) / 1000;

/**
 * The lines of a tune from outside a voice's own file, as they are hummed: one the student has learned. A line of one or two
 * pitches says nothing by itself, so it goes on into the next, and the last one is left out.
 */
export function linesHeard(tune: string, chart: Chart, exact = false): HeardLine[] {
  const lines: LineNote[][] = [];
  let open: LineNote[] = [];
  let began = 0;
  for (const { from, notes } of cutLines(chart)) {
    if (open.length === 0) began = from;
    open.push(...notes.map(([half, step, at, len]) => ({ half, step, at: round(from - began + at), len })));
    if (new Set(open.map((n) => n.half)).size < 3) continue;
    lines.push(open);
    open = [];
  }
  return lines.map((notes, line) => ({ tune, line, notes, exact }));
}

export function parseSayings(json: unknown): Sayings {
  return sayingsSchema.parse(json);
}
