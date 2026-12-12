/**
 * Importer faults kept as real cases (ft_Y_04, rule "Every importer fix brings the case that broke"): each is a picture
 * of the real print and the reading Audiveris made of it, trimmed, in `tests/fixtures/musicxml/real/`, with what the
 * print says. CI checks the stored reading through the importer (`realCases.test.ts`); the maintainer's computer reads
 * the picture again with Audiveris and checks the same truth (`real-cases-cli.ts`).
 */
import type { Chart } from '../../src/core/chart/index.ts';
import type { ScoreMarks } from '../../src/core/import/musicxml.ts';
import { heldFor } from '../corpus/bookImport.ts';

export const REAL_CASE_DIR = 'tests/fixtures/musicxml/real';

/**
 * One hand's bar as printed: `C5/8 E5/8 G5/4` (eighths and quarters; `/16`, `/2`, `/2.` and so on), a chord `A4+C5/4`,
 * a rest `r/4` (it only moves the next note on). Spelled with `b` and `#`.
 */
export type HandBar = string;

export interface RealCase {
  readonly id: string;
  /** The print it comes from, its licence, and the fault the reader made there. */
  readonly source: string;
  readonly license: string;
  readonly fault: string;
  /**
   * What the importer must make of the reading: held with a reason containing `held`, or these printed bars (by
   * printed number, from 1) note for note in each hand named.
   */
  readonly held?: string;
  readonly bars?: Readonly<Record<number, { readonly rh?: HandBar; readonly lh?: HandBar }>>;
  /** The printed bar numbers of the trimmed reading's measures, in order (the stored reading leaves bars out). */
  readonly excerptBars: readonly number[];
}

export const REAL_CASES: readonly RealCase[] = [
  {
    id: 'czerny-599-49-8va',
    source: 'Czerny Op. 599 No. 49, typeset edition, IMSLP 856415, page 31',
    license: 'CC0-1.0',
    fault: 'an 8va line from bar 9 continues as "(8)" to bar 15; Audiveris writes the sign without a stop, so the later bars came out an octave low',
    held: 'an 8va sign',
    excerptBars: [9, 14, 15, 16],
  },
  {
    id: 'beyer-101-54-lost-clef',
    source: 'Beyer Op. 101 No. 54, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 41',
    license: 'Public domain',
    fault: 'the left hand changes to the bass clef at bar 5 and the reading has no clef there, so it comes out 21 semitones high, over the right hand, and passed every other check',
    held: 'a clef change the reader lost',
    bars: {
      1: { rh: 'C5/2', lh: 'r/8 C4/8 E4/8 G4/8' },
      4: { rh: 'D5/2', lh: 'r/8 G3/8 B3/8 D4/8' },
    },
    excerptBars: [1, 4, 5, 6],
  },
  {
    id: 'beyer-101-60-split-staves',
    source: 'Beyer Op. 101 No. 60, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 44',
    license: 'Public domain',
    fault: 'the second system (bars 9-16) was read as two one-staff parts beside a piano part of rests',
    bars: {
      8: { rh: 'A4/4 r/4 r/4', lh: 'E4/4 C4/8 B3/8 A3/4' },
      9: { rh: 'C5/8 E5/8 G5/4 E5/4', lh: '' },
      11: { rh: 'D5/8 E5/8 F5/4 D5/4', lh: 'F4/8 E4/8 D4/4 F4/4' },
      12: { rh: 'E5/8 D5/8 C5/4 G5/4', lh: 'G4/8 F4/8 E4/2' },
      17: { rh: 'A4/8 C5/8 E5/4 C5/4', lh: '' },
    },
    excerptBars: [8, 9, 11, 12, 17],
  },
];

const PPQ = 480;

function ticksOf(len: string): number {
  const dotted = len.endsWith('.');
  const base = (PPQ * 4) / Number(dotted ? len.slice(0, -1) : len);
  return dotted ? base * 1.5 : base;
}

/** A hand's printed bar as onset ticks from the bar start with the sorted names sounding there and their length. */
export function expectedOnsets(bar: HandBar): string[] {
  const out: string[] = [];
  let at = 0;
  for (const token of bar.split(/\s+/).filter(Boolean)) {
    const [what, len] = token.split('/');
    if (!what || !len) throw new Error(`"${token}" is not note/length`);
    const ticks = ticksOf(len);
    if (what !== 'r') out.push(`${at} ${what.split('+').sort().join('+')} ${ticks}`);
    at += ticks;
  }
  return out;
}

const nameOf = (s: { step: string; alter: number; octave: number }): string => `${s.step}${s.alter < 0 ? 'b'.repeat(-s.alter) : '#'.repeat(s.alter)}${s.octave}`;

/** What a read chart holds in one hand's bar (bar index from 0; the hand is the track id, rh or lh), in the same form. */
export function readOnsets(chart: Chart, barIndex: number, hand: string): string[] {
  const bar = chart.bars[barIndex];
  if (!bar) return ['(no such bar)'];
  const tracks = new Set(chart.tracks.filter((t) => t.id === hand).map((t) => t.id));
  const groups = new Map<string, string[]>();
  for (const n of chart.notes) {
    if (!tracks.has(n.track) || n.tick < bar.startTick || n.tick >= bar.endTick) continue;
    const key = `${n.tick - bar.startTick} ${n.dur}`;
    groups.set(key, [...(groups.get(key) ?? []), nameOf(n.spelling)]);
  }
  return [...groups.entries()]
    .map(([key, names]) => {
      const [at, dur] = key.split(' ');
      return `${at} ${names.sort().join('+')} ${dur}`;
    })
    .sort((a, b) => Number(a.split(' ')[0]) - Number(b.split(' ')[0]));
}

/**
 * The problems left when a case's truth is held against a reading: none means the importer gets the print right.
 * `barIndexOf` turns a printed bar number into the reading's bar index (the stored excerpt leaves bars out).
 */
export function checkCase(c: RealCase, chart: Chart, marks: ScoreMarks, barIndexOf: (printed: number) => number): string[] {
  const problems: string[] = [];
  if (c.held !== undefined) {
    const why = heldFor(chart, '', 0, (marks.octaveShifts ?? []).map((b) => b + 1));
    if (!why?.includes(c.held)) problems.push(`not held for "${c.held}" (${why ?? 'it would be written'})`);
  }
  for (const [printed, hands] of Object.entries(c.bars ?? {})) {
    for (const hand of ['rh', 'lh'] as const) {
      const truth = hands[hand];
      if (truth === undefined) continue;
      const want = expectedOnsets(truth);
      const got = readOnsets(chart, barIndexOf(Number(printed)), hand);
      if (want.join(', ') !== got.join(', ')) problems.push(`bar ${printed} ${hand}: print [${want.join(', ')}], read [${got.join(', ')}]`);
    }
  }
  return problems;
}
