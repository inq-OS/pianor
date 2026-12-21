/**
 * The gate (core_19 rule 2): what every changed phrase must pass before anyone sees it. It refuses with the first reason
 * that holds, in the order of the rule. Pure.
 */
import type { Chart, ChartNote, ChartTrack } from '../chart';
import { ledgerLinePositions, staffPosition } from '../chart/pitch.ts';
import { passageChart, profileOf } from '../difficulty/index.ts';
import { chartToAbc } from '../import/toAbc.ts';
import { checkPiece } from '../piece/check.ts';
import type { GateContent, Hand, KnownPhrase, Refusal, VariationOptions } from './contract.ts';

/** The keys of the EZ-220, the reference keyboard (CLAUDE.md). */
export const KEYBOARD = { low: 36, high: 96 } as const;
/** The widest leap within one hand from one note to the next, in semitones: an octave (rule 2). */
export const MAX_LEAP = 12;
/** AX-3 provisional (TODO(R2) in core_19): the widest a small hand spans with notes sounding together, in semitones. */
export const SMALL_HAND = 12;
/** AX-3 provisional (TODO(R2) in core_19): the ledger lines the staff of a level draws above or below it. */
export const MAX_LEDGER = 3;
/**
 * The piece checks a changed phrase is excused from: a phrase is shorter than a piece by nature, and a level's fingering
 * table names one hand position, which a phrase moved an octave leaves with its own fingers.
 */
const PHRASE_EXCUSED = new Set(['piece-length', 'fingering']);

/** The hand a track is played by; a play track without one is the right hand. */
export const handOf = (track: ChartTrack): Hand => track.hand ?? 'RH';

/** The notes of `phrase`'s bars. */
export function notesIn(phrase: KnownPhrase): ChartNote[] {
  return phrase.chart.notes.filter((n) => n.bar >= phrase.bars.from && n.bar <= phrase.bars.to);
}

const refuse = (reason: Refusal['reason'], detail: string): Refusal => ({ reason, detail });
const at = (n: ChartNote) => `bar ${n.bar + 1}, tick ${n.tick}`;

/** Passes the changed phrase (null), or refuses it with the first reason of rule 2 that holds. */
export function playable(phrase: KnownPhrase, options: VariationOptions = {}): Refusal | null {
  const notes = notesIn(phrase);
  const tracks = new Map(phrase.chart.tracks.map((t) => [t.id, t]));
  const limits = options.limits ?? {};
  for (const n of notes) if (n.midi < KEYBOARD.low || n.midi > KEYBOARD.high) return refuse('keyboard', `${at(n)}: MIDI ${n.midi} is off the keyboard (${KEYBOARD.low} to ${KEYBOARD.high})`);
  const range = limits.range;
  if (range) for (const n of notes) if (n.midi < range.low || n.midi > range.high) return refuse('level-range', `${at(n)}: MIDI ${n.midi} is outside the level's ${range.low} to ${range.high}`);
  const byHand = new Map<Hand, ChartNote[]>();
  for (const n of notes) {
    const track = tracks.get(n.track);
    if (!track || track.role !== 'play') continue;
    const list = byHand.get(handOf(track)) ?? [];
    list.push(n);
    byHand.set(handOf(track), list);
  }
  for (const [hand, list] of byHand) {
    const leap = leapIn(list);
    if (leap) return refuse('leap', `${hand} ${leap}`);
  }
  for (const [hand, list] of byHand) {
    const span = spanIn(list);
    if (span) return refuse('hand-span', `${hand} ${span}`);
  }
  const maxLedger = limits.maxLedger ?? MAX_LEDGER;
  for (const n of notes) {
    const clef = tracks.get(n.track)?.clef ?? 'treble';
    const lines = ledgerLinePositions(staffPosition(n.spelling, clef)).length;
    if (lines > maxLedger) return refuse('ledger', `${at(n)}: ${lines} ledger lines on the ${clef} staff, at most ${maxLedger}`);
  }
  if (!options.content) return null;
  const demand = demandAbove(phrase, options.content, limits.demand);
  if (demand) return refuse('demand', demand);
  const check = pieceProblem(phrase, options.content);
  return check ? refuse('piece-check', check) : null;
}

/** The top and the bottom line of a hand's notes, one note per onset each, in time order. */
function linesOf(notes: readonly ChartNote[]): ChartNote[][] {
  const onsets = new Map<number, ChartNote[]>();
  for (const n of notes) onsets.set(n.tick, [...(onsets.get(n.tick) ?? []), n]);
  const ordered = [...onsets.keys()].sort((a, b) => a - b).map((t) => onsets.get(t)!);
  const top = ordered.map((g) => g.reduce((a, b) => (b.midi > a.midi ? b : a)));
  const bottom = ordered.map((g) => g.reduce((a, b) => (b.midi < a.midi ? b : a)));
  return [top, bottom];
}

function leapIn(notes: readonly ChartNote[]): string | null {
  for (const line of linesOf(notes)) {
    for (let i = 1; i < line.length; i++) {
      const size = Math.abs(line[i]!.midi - line[i - 1]!.midi);
      if (size > MAX_LEAP) return `${at(line[i]!)}: a leap of ${size} semitones, wider than an octave`;
    }
  }
  return null;
}

function spanIn(notes: readonly ChartNote[]): string | null {
  for (const n of notes) {
    const together = notes.filter((o) => o.tick < n.tick + n.dur && n.tick < o.tick + o.dur);
    const midis = together.map((o) => o.midi);
    const span = Math.max(...midis) - Math.min(...midis);
    if (span > SMALL_HAND) return `${at(n)}: notes together span ${span} semitones, a small hand takes ${SMALL_HAND}`;
  }
  return null;
}

function demandAbove(phrase: KnownPhrase, content: GateContent, asked: Readonly<Record<string, number>> | undefined): string | null {
  if (!asked) return null;
  const profile = profileOf(phrase.chart, content.ladders, [{ first: phrase.bars.from, last: phrase.bars.to }]);
  for (const [ladder, level] of Object.entries(asked)) {
    const found = profile.demand[ladder] ?? 0;
    if (found > level) return `${ladder} needs level ${found}, ${level} asked`;
  }
  return null;
}

/** The piece checks on the phrase's bars alone, at the table's widest level: what the game cannot write or play. */
function pieceProblem(phrase: KnownPhrase, content: GateContent): string | null {
  const passage: Chart = passageChart(phrase.chart, [{ first: phrase.bars.from, last: phrase.bars.to }]);
  const written = chartToAbc(passage);
  if (!written.ok) return `the bars cannot be written: ${written.reason}`;
  const widest = Math.max(...content.levels.map((l) => l.level));
  const meta = JSON.stringify({
    id: 'variation', title: 'variation', level: widest, status: 'draft', hands: written.hands, phrases: [], styles: ['exercise'],
    source: 'a variation of a known phrase (core_19); original', license: 'CC0-1.0', generator: { kind: 'variation' },
  });
  const check = checkPiece({ folder: null, abc: written.abc, meta, levels: content.levels, styles: content.styles });
  const error = check.diagnostics.find((d) => d.severity === 'error' && !PHRASE_EXCUSED.has(d.rule ?? ''));
  if (!check.compiled.chart) return 'the bars do not compile';
  return error ? error.message : null;
}
