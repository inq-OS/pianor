/**
 * A chart as a piece of the piece maker (ft_Y_04 slice 3, photo import): what the editor can hold comes in note for note;
 * what it cannot is listed with its bar and beat, never dropped silently. The converter keeps every note that fits and
 * leaves the rest out, so a person fixes the few listed places by hand; a caller that must refuse (the game importer,
 * slice 2) refuses when `problems` is not empty. Pure.
 *
 * Refused for the whole piece (no piece comes back): no hand to play, two parts for one hand, a meter the piece maker
 * does not write (`isMeter`), a meter or key change inside a bar. Per note: a length the editor has no button for (thirty-second,
 * triplet, double dot), a start off the sixteenth grid, a note across a bar line, a double sharp or flat, a key off the EZ-220, two rhythms
 * at once in one hand; past the editor's last bar. Tempo changes and voices in unison are only warned about.
 */
import { changesTempo, isStaffWord, tempoChanges, wordKind } from '../chart/words.ts';
import { isHairpin, type Direction, type Hairpin } from '../chart/directions.ts';
import { isChordSymbol } from '../chart/chordSymbols.ts';
import { isOctaveLine } from '../chart/octaveLines.ts';
import { isPedal } from '../chart/pedal.ts';
import { meterText, PPQ } from '../chart/time.ts';
import { barLeads } from '../chart/shortBars.ts';
import type { Chart, ChartNote } from '../chart/schema.ts';
import {
  barLength, BPM_MAX, isMeter, unitTicks, type EditorMeter, BPM_MIN, LENGTH_TICKS, MAX_BARS, TITLE_MAX, emptyPiece, placeNote, placeRest,
  type EditorHand, type EditorHands, type EditorLength, type EditorNote, type EditorPiece, type NoteRef, type Refusal,
} from './model.ts';
import { meterTicks, wholeBarAt, withKeysPerBar, withMetersPerBar } from './changes.ts';
import { setGraces } from './graces.ts';
import { toggleOrnament } from './ornaments.ts';
import { repeatsOf } from './repeats.ts';
import { roadFromMarks } from './road.ts';
import { tieTargetOf } from './ties.ts';
import { lineBetween, lineOver, lineSpan, onsetsBetween, withOctaves, withWedges, type HandLine } from './handLines.ts';
import { withClefs } from './handClefs.ts';
import { toChart } from './chart.ts';
import { toggleWord, wordAt } from './words.ts';
import { onsetTick, slurShapeProblem } from './slurRules.ts';

/** A place the editor cannot hold: the bar as printed (1 is the first), the beat inside it (1 is the first, 2.5 the "and" of 2). */
export interface ImportProblem {
  bar: number;
  beat: number;
  hand: EditorHand;
  what: string;
}

export type FromChartResult =
  | { ok: true; piece: EditorPiece; problems: ImportProblem[]; warnings: string[] }
  | { ok: false; reason: string };

const LENGTH_BY_TICKS = new Map<number, EditorLength>(
  (Object.entries(LENGTH_TICKS) as [EditorLength, number][]).map(([length, ticks]) => [ticks, length]),
);

/** Names of the lengths the editor has no button for, so the person knows what to look for on the paper. */
const LENGTH_NAMES: Readonly<Record<number, string>> = {
  [PPQ / 8]: 'a thirty-second',
  [PPQ / 3]: 'a triplet eighth',
  [(PPQ * 2) / 3]: 'a triplet quarter',
  [PPQ / 6]: 'a triplet sixteenth',
  [PPQ * 3.5]: 'a double-dotted half',
  [PPQ * 6]: 'a dotted whole',
  [PPQ * 8]: 'a breve',
};

const REFUSAL_WORDS: Partial<Record<Refusal, string>> = {
  'bar-line': 'a note across a bar line',
  'no-room': 'two rhythms at once in one hand (a second voice)',
  range: 'a key outside C2 to C7',
  grid: 'a note that does not start on a sixteenth',
  'grace-chord': 'a grace note before a chord',
  pickup: 'a pick-up the piece maker cannot hold',
  'grace-tie': 'a grace note on a tied note',
  'grace-pitch': 'a grace note of the same key as the note after it',
  'grace-full': 'a group of more than four grace notes',
  'ornament-chord': 'an ornament sign on a chord',
  'ornament-tie': 'an ornament sign on a tied note',
  'ornament-pitch': 'an ornament sign whose neighbour note is the same key',
  'slur-target': 'a slur whose ends were not taken',
  'slur-overlap': 'a slur over another slur',
};

/** The beat of a tick inside its bar: 1 for the first quarter, 2.5 for the eighth after beat 2. */
export function beatOf(startInBar: number): number {
  return Math.round((startInBar / PPQ + 1) * 1000) / 1000;
}

/** "bar 5, beat 2.5": how a problem is shown to the person. */
export function problemLabel(p: ImportProblem): string {
  return `bar ${p.bar}, beat ${p.beat} (${p.hand === 'RH' ? 'right hand' : 'left hand'}): ${p.what}`;
}

/** How the chart's frame becomes the editor's: hands, meter, key, bars and tempo, or why it cannot. */
type Frame = { handOf: Map<string, EditorHand>; piece: EditorPiece; bars: number };

function frameOf(chart: Chart, title: string, warnings: string[]): Frame | { reason: string } {
  const handOf = new Map<string, EditorHand>();
  const withNotes = new Set(chart.notes.map((n) => n.track));
  for (const track of chart.tracks) {
    if (track.role !== 'play' || track.hand === null || !withNotes.has(track.id)) continue;
    if ([...handOf.values()].includes(track.hand)) return { reason: `two parts for the ${track.hand === 'RH' ? 'right' : 'left'} hand: the piece maker holds one staff per hand` };
    handOf.set(track.id, track.hand);
  }
  const handless = chart.notes.filter((n) => !handOf.has(n.track)).length;
  if (handless > 0) warnings.push(`${plural(handless, 'note', 'notes')} on a part for no hand (an accompaniment or a click) left out`);
  const played = new Set(chart.notes.filter((n) => handOf.has(n.track)).map((n) => handOf.get(n.track)!));
  if (played.size === 0) return { reason: 'no notes for either hand' };
  const hands: EditorHands = played.size === 2 ? 'both' : [...played][0]!;

  const bars = Math.min(chart.bars.length, MAX_BARS);
  const times: EditorMeter[] = [];
  for (const meter of chart.meterMap) {
    const time = { beats: meter.num, ...(meter.den === 4 ? {} : { unit: meter.den }) };
    if (!isMeter(time)) return { reason: `the meter ${meter.num}/${meter.den}: the piece maker writes 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8 or 12/8` };
    if (meter.groups) return { reason: `the meter ${meterText(meter)}: the piece maker writes no groups` };
    if (!chart.bars.some((b) => b.startTick === meter.tick)) return { reason: 'the meter changes inside a bar' };
    times.push(time as EditorMeter);
  }
  if (chart.keyMap.some((k) => !chart.bars.some((b) => b.startTick === k.tick))) return { reason: 'the key changes inside a bar' };
  const colour = chart.keyMap.find((k) => k.colour);
  if (colour) warnings.push(`the key is ${colour.colour!}; the piece maker writes major and minor, so it became ${colour.mode} with the same signature`);
  // the time and the key of every bar, as the changes at the bar lines set them (core_09.AC107, AC108)
  const at = <T>(map: readonly { tick: number }[], values: readonly T[]): T[] =>
    chart.bars.slice(0, bars).map((b) => values[map.filter((m) => m.tick <= b.startTick).length - 1]!);
  const time = times[0]!;
  const beat = unitTicks(time), bar = meterTicks(time);

  if (chart.bars.length > MAX_BARS) warnings.push(`the piece has ${chart.bars.length} bars; the piece maker holds ${MAX_BARS}, so bars ${MAX_BARS + 1} to ${chart.bars.length} were left out`);
  const written = chart.tempoMap[0]!.bpm;
  const bpm = Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, written)));
  if (bpm !== Math.round(written)) warnings.push(`the tempo ${written} is outside ${BPM_MIN} to ${BPM_MAX}, so it became ${bpm}`);
  // a pick-up of whole beats of the meter's note whose last bar holds the rest of a bar is the piece maker's own pick-up (core_09.AC30)
  const first = chart.bars[0]!;
  const lastBar = chart.bars[chart.bars.length - 1]!;
  const short = bar - (first.endTick - first.startTick);
  const lastWhole = meterTicks(at(chart.meterMap, times).at(-1)!);
  const pickup = short > 0 && short % beat === 0 && bars >= 2 && chart.bars.length <= MAX_BARS && lastBar.endTick - lastBar.startTick === lastWhole - (bar - short) && lastWhole > bar - short
    ? { pickup: (bar - short) / beat } : {};
  const plain = { ...emptyPiece({ title, hands, beats: time.beats, bars }), bpm, ...pickup };
  const keys = at(chart.keyMap, chart.keyMap.map(({ fifths, mode }) => ({ fifths, mode })));
  return { handOf, piece: withKeysPerBar(withMetersPerBar(plain, at(chart.meterMap, times)), keys), bars };
}

const plainAlter = (alter: number): alter is -1 | 0 | 1 => alter === -1 || alter === 0 || alter === 1;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Takes the chart into the frame's piece a part at a time, listing what it cannot take. */
class Taker {
  readonly problems: ImportProblem[] = [];
  piece: EditorPiece;

  constructor(private readonly chart: Chart, private readonly frame: Frame, private readonly warnings: string[]) {
    this.piece = frame.piece;
    this.leads = barLeads(chart);
    const inside = chart.bars.filter((b) => b.index > 0 && b.index < Math.min(frame.bars, chart.bars.length - 1) && b.endTick - b.startTick < wholeBarAt(frame.piece, b.index)).map((b) => b.index + 1);
    if (inside.length > 0) warnings.push(`${inside.length === 1 ? 'bar' : 'bars'} ${inside.join(', ')} shorter than the meter (a repeat sign inside a printed bar): the piece maker writes whole bars, so rests fill them`);
  }

  /** What each bar lacks before its first beat (`barLeads`). */
  private readonly leads: readonly number[];

  private barAt(tick: number): number {
    return Math.max(0, this.chart.bars.findIndex((b) => b.startTick <= tick && tick < b.endTick));
  }

  /**
   * Where a tick lies in its bar of the piece. A short first bar (a pick-up, or a bar the recogniser read a beat short) becomes
   * a whole bar with its notes at its end, as a pick-up is played: the last beats of a bar. A later short bar keeps its notes
   * from its start, but a pick-up inside the piece (core_09.AC116) has them at its end as well; both become whole bars, which the
   * piece maker says. The first bar is named to check by hand (`shortFirstBar`).
   * A pick-up the piece maker can write keeps its own length (core_09.AC30).
   */
  private startIn(bar: number, tick: number): number {
    const b = this.chart.bars[bar]!;
    const short = wholeBarAt(this.piece, bar) - (b.endTick - b.startTick);
    return tick - b.startTick + (bar > 0 ? this.leads[bar]! : 0) + (bar === 0 && short > 0 && this.piece.pickup === undefined ? short : 0);
  }

  private problem(hand: EditorHand, bar: number, tick: number, what: string): void {
    this.problems.push({ bar: bar + 1, beat: beatOf(this.startIn(bar, tick)), hand, what });
  }

  /** A short first bar, for each hand with notes in it: taken as a whole bar with its notes at the end, to check against the sheet. */
  shortFirstBar(): void {
    const first = this.chart.bars[0]!;
    const length = first.endTick - first.startTick;
    const whole = wholeBarAt(this.piece, 0);
    if (length >= whole || this.piece.pickup !== undefined) return;
    const { handOf } = this.frame;
    const hands = new Set(this.chart.notes.filter((n) => n.bar === 0 && handOf.has(n.track)).map((n) => handOf.get(n.track)!));
    const what = `the bar holds ${length / PPQ} beats, not ${whole / PPQ}: its notes were put at the end of a whole bar, as a pick-up is played; check it`;
    for (const hand of hands) this.problems.push({ bar: 1, beat: 1, hand, what });
  }

  notes(): void {
    const { handOf, bars } = this.frame;
    // a bar longer than the meter (the recogniser read a note too many, or a wrong length): its notes are not taken
    const tooLong = new Set(this.chart.bars.filter((b) => b.endTick - b.startTick > wholeBarAt(this.piece, b.index)).map((b) => b.index));
    const flagged = new Set<string>();
    let unisons = 0;
    let pastEnd = 0;
    const notes = this.chart.notes.filter((n) => handOf.has(n.track)).sort((a, b) => a.tick - b.tick || a.voice - b.voice || a.midi - b.midi);
    for (const n of notes) {
      const hand = handOf.get(n.track)!;
      if (n.bar >= bars) pastEnd++;
      else if (!tooLong.has(n.bar)) {
        unisons += this.note(n, hand);
      }
      else if (!flagged.has(`${hand}${n.bar}`)) {
        flagged.add(`${hand}${n.bar}`);
        const b = this.chart.bars[n.bar]!;
        this.problem(hand, n.bar, b.startTick, `the bar holds ${(b.endTick - b.startTick) / PPQ} beats, not ${wholeBarAt(this.piece, n.bar) / PPQ}: its notes were not taken`);
      }
    }
    if (unisons > 0) this.warnings.push(`${plural(unisons, 'note', 'notes')} sounding the same key twice in one hand at once were taken once`);
    if (pastEnd > 0) this.warnings.push(`${plural(pastEnd, 'note', 'notes')} past bar ${MAX_BARS} left out`);
  }

  /** One note; 1 when it was a unison taken once, else 0. */
  private note(n: ChartNote, hand: EditorHand): number {
    const start = this.startIn(n.bar, n.tick);
    const length = LENGTH_BY_TICKS.get(n.dur);
    const alter = n.spelling.alter;
    let what: string | null = null;
    if (length === undefined) what = `${LENGTH_NAMES[n.dur] ?? `a note of ${n.dur} ticks`}, which the piece maker has no button for`;
    else if (start + n.dur > barLength(this.piece, n.bar)) what = REFUSAL_WORDS['bar-line']!;
    else if (!plainAlter(alter)) what = `a double ${alter > 0 ? 'sharp' : 'flat'}`;
    else {
      const placed = placeNote(this.piece, {
        hand, bar: n.bar, start, length, step: n.spelling.step, octave: n.spelling.octave, alter,
        ...(n.finger === undefined ? {} : { finger: n.finger }),
        ...(n.dynamic === undefined ? {} : { dynamic: n.dynamic }),
        ...(n.tieNext ? { tieNext: true } : {}),
        // staccato, accent, fermata and the like (core_09.AC112)
        ...(n.articulations === undefined ? {} : { marks: n.articulations }),
      });
      if (placed.ok) this.piece = placed.piece;
      else if (placed.reason === 'duplicate') return 1;
      else what = REFUSAL_WORDS[placed.reason] ?? placed.reason;
    }
    if (what !== null) this.problem(hand, n.bar, n.tick, what);
    return 0;
  }

  /** A tie whose next note did not come in is taken away, and said so. */
  ties(): void {
    for (const note of this.piece.notes.filter((x) => x.tieNext)) {
      if (tieTargetOf(this.piece, note) !== null) continue;
      this.piece = { ...this.piece, notes: this.piece.notes.map((x) => (x === note ? untied(x) : x)) };
      this.problems.push({ bar: note.bar + 1, beat: beatOf(note.start), hand: note.hand, what: 'a tie whose next note was not taken' });
    }
  }

  /** The taken note a sign at `tick` stands on, or null after saying that it was not taken. */
  private under(hand: EditorHand, bar: number, tick: number, sign: string): EditorNote | null {
    const start = this.startIn(bar, tick);
    const main = this.piece.notes.find((x) => x.hand === hand && x.bar === bar && x.start === start);
    if (!main) this.problem(hand, bar, tick, `${sign} whose main note was not taken`);
    return main ?? null;
  }

  /** The grace notes of each note, one or a group (core_09.AC105): taken together or not at all. */
  graces(): void {
    const all = this.chart.graces ?? [];
    for (const g of all) {
      const hand = this.frame.handOf.get(g.track);
      const bar = this.barAt(g.tick);
      if (!hand || bar >= this.frame.bars) continue;
      const group = all.filter((o) => o.track === g.track && o.voice === g.voice && o.tick === g.tick);
      if (group[0] !== g) continue;
      const main = this.under(hand, bar, g.tick, 'a grace note');
      if (!main) continue;
      const graces = group.flatMap(({ pitch: { spelling: { step, octave, alter } } }) => (plainAlter(alter) ? [{ step, octave, alter }] : []));
      if (graces.length < group.length) { this.problem(hand, bar, g.tick, 'a grace note with a double sharp or flat'); continue; }
      const edit = setGraces(this.piece, refOf(main), graces, g.slash);
      if (edit.ok) this.piece = edit.piece;
      else this.problem(hand, bar, g.tick, REFUSAL_WORDS[edit.reason] ?? edit.reason);
    }
  }

  /** The ornament signs (core_09.AC106), after the grace notes: their accidentals count for the notes beside the sign. */
  ornaments(): void {
    for (const o of this.chart.ornaments ?? []) {
      const hand = this.frame.handOf.get(o.track);
      const bar = this.barAt(o.tick);
      if (!hand || bar >= this.frame.bars) continue;
      const main = this.under(hand, bar, o.tick, 'an ornament sign');
      if (!main) continue;
      const edit = toggleOrnament(this.piece, refOf(main), o.kind);
      if (edit.ok) this.piece = edit.piece;
      else this.problem(hand, bar, o.tick, REFUSAL_WORDS[edit.reason] ?? edit.reason);
    }
  }

  /** The words along the staff (core_09.AC119): one on a note; a tempo word, a word over a rest and a second one at a place are left out. */
  words(): void {
    const left: string[] = [];
    for (const d of this.chart.directions ?? []) {
      const hand = this.frame.handOf.get(d.track), bar = this.barAt(d.startTick);
      if (d.kind !== 'words' || !hand || bar >= this.frame.bars) continue;
      const text = (d.text ?? '').trim().replace(/\s+/g, ' '), start = this.startIn(bar, d.startTick);
      const main = this.piece.notes.find((x) => x.hand === hand && x.bar === bar && x.start === start);
      const edit = main && isStaffWord(text) && wordAt(this.piece, main) === undefined ? toggleWord(this.piece, refOf(main), text) : null;
      if (edit?.ok) this.piece = edit.piece;
      else left.push(`"${text}" in bar ${bar + 1}`);
    }
    if (left.length > 0) this.warnings.push(`words along the staff the piece maker cannot write there yet left out: ${left.join(', ')}`);
  }

  /** The tempo changes the words taken do not make themselves: said, as the piece has one tempo. */
  tempo(): void {
    const { tempoMap } = this.chart;
    if (tempoMap.length === 1) return;
    const own = toChart(this.piece, { id: 'taken' }), last = Math.min(this.frame.bars, own.bars.length) - 1;
    // a word right before the last bar taken has less room for its change than in the whole score: only what is before it is compared
    const tail = Math.min(Infinity, ...this.piece.notes.filter((n) => n.bar >= last - 1 && n.word !== undefined && changesTempo(wordKind(n.word))).map((n) => 1e5 * n.bar + n.start));
    // each change by its bar and place, as a share of the first tempo (which the piece rounds)
    const shape = (map: Chart['tempoMap'], placeOf: (tick: number) => [number, number]) => map.slice(1)
      .map((x) => ({ at: placeOf(x.tick), share: Math.round((50 * x.bpm) / map[0]!.bpm) }))
      .filter(({ at: [bar, start] }) => bar <= last && 1e5 * bar + start < tail).map(({ at, share }) => `${at.join(':')}:${share}`).join(' ');
    const inOwn = (tick: number): [number, number] => { const bar = own.bars.findIndex((b) => tick < b.endTick); return [bar, tick - own.bars[bar]!.startTick]; };
    if (shape(tempoMap, (tick) => [this.barAt(tick), this.startIn(this.barAt(tick), tick)]) === shape(own.tempoMap, inOwn)) return;
    const said = tempoChanges(own.tempoMap);
    this.warnings.push(`the tempo changes ${Math.max(1, tempoChanges(tempoMap) - said)} times${said > 0 ? ' beside what its words say' : ''}; the piece keeps the first tempo (${own.tempoMap[0]!.bpm})`);
  }

  /** What the piece maker cannot write yet on a note or along the staff (core_09.AC87 and others). */
  loudness(): void {
    const all = this.chart.directions ?? [];
    const rolled = new Set(this.chart.notes.filter((x) => x.rolled).map((x) => `${x.track}/${x.tick}`)).size, courtesy = this.chart.notes.filter((x) => x.courtesy).length;
    if (rolled > 0) this.warnings.push(`${plural(rolled, 'rolled chord', 'rolled chords')} taken without the wavy line, which the piece maker cannot write yet`);
    const leaning = this.chart.notes.filter((x) => x.leaning).length, slides = this.chart.notes.filter((x) => x.gliss !== undefined).length;
    if (leaning > 0) this.warnings.push(`${plural(leaning, 'long appoggiatura', 'long appoggiaturas')} taken as two plain notes: the piece maker cannot write the small one yet`);
    if (slides > 0) this.warnings.push(`${plural(slides, 'glissando', 'glissandos')} the piece maker cannot write yet left out`);
    if (courtesy > 0) this.warnings.push(`${plural(courtesy, 'courtesy accidental', 'courtesy accidentals')} the piece maker cannot write yet left out`);
    const pedals = all.filter(isPedal).length;
    if (pedals > 0) this.warnings.push(`${plural(pedals, 'pedal mark', 'pedal marks')} the piece maker cannot write yet left out`);
    const across = all.filter((d) => d.kind === 'handSlur').length, breaths = all.filter((d) => d.kind === 'breath').length;
    if (across > 0) this.warnings.push(`${plural(across, 'slur from one hand to the other', 'slurs from one hand to the other')} the piece maker cannot write yet left out`);
    if (breaths > 0) this.warnings.push(`${plural(breaths, 'breath mark', 'breath marks')} the piece maker cannot write yet left out`);
    const symbols = all.filter(isChordSymbol).length;
    if (symbols > 0) this.warnings.push(`${plural(symbols, 'chord symbol', 'chord symbols')} the piece maker cannot write yet left out`);
    const n = this.chart.notes.filter((x) => x.sudden !== undefined).length;
    if (n > 0) this.warnings.push(`${plural(n, 'sudden accent (sf, sfz, fp)', 'sudden accents (sf, sfz, fp)')} the piece maker cannot write yet left out`);
  }

  /** The clef each hand starts in and its changes (core_09.AC114); the rest one stands before is kept as a rest of its own, so the clef stays there. */
  clefs(): void {
    const { handOf, bars } = this.frame;
    const first = this.chart.tracks.flatMap((t) => (handOf.has(t.id) ? [{ hand: handOf.get(t.id)!, bar: 0, start: 0, clef: t.clef }] : []));
    const changes = (this.chart.clefChanges ?? []).flatMap((c) => {
      const hand = handOf.get(c.track), bar = this.barAt(c.tick);
      if (!hand || bar >= bars) return [];
      const start = this.startIn(bar, c.tick), length = LENGTH_BY_TICKS.get(this.chart.rests.find((r) => r.track === c.track && r.tick === c.tick)?.dur ?? 0);
      const rested = start > 0 && length ? placeRest(this.piece, { hand, bar, start, length }) : null;
      if (rested?.ok) this.piece = rested.piece;
      return [{ hand, bar, start, clef: c.clef }];
    });
    this.piece = withClefs(this.piece, [...first, ...changes]);
  }

  slurs(): void {
    const onset = (tick: number) => ({ bar: this.barAt(tick), start: this.startIn(this.barAt(tick), tick) });
    for (const s of this.chart.slurs ?? []) {
      const hand = this.frame.handOf.get(s.track);
      const slur = { hand: hand ?? 'RH', from: onset(s.startTick), to: onset(s.endTick) };
      if (!hand || slur.to.bar >= this.frame.bars) continue;
      const refusal = slurShapeProblem(this.piece, slur);
      if (refusal) this.problem(hand, slur.from.bar, s.startTick, REFUSAL_WORDS[refusal] ?? refusal);
      else this.piece = { ...this.piece, slurs: [...(this.piece.slurs ?? []), slur] };
    }
  }

  /** The lines of these directions, over the notes that were taken; one with none left is listed. */
  private lines<K extends string>(directions: readonly (Direction & { kind: K })[], name: (kind: K) => string): HandLine<K>[] {
    return directions.flatMap((d) => {
      const hand = this.frame.handOf.get(d.track), bar = this.barAt(d.startTick);
      if (!hand || bar >= this.frame.bars) return [];
      const at = (tick: number) => onsetTick(this.piece, { bar: this.barAt(tick), start: this.startIn(this.barAt(tick), tick) });
      const line = lineOver(this.piece, { hand, kind: d.kind }, at(d.startTick), at(d.endTick - 1));
      if (!line) this.warnings.push(`${name(d.kind)} with no note under it left out`);
      return line ?? [];
    });
  }

  /** The octave lines (core_09.AC110). */
  octaves(): void {
    const lines = this.lines((this.chart.directions ?? []).filter(isOctaveLine), (kind) => `an octave line (${kind})`);
    if (lines.length > 0) this.piece = withOctaves(this.piece, lines);
  }

  /** The wedges (core_09.AC111); of two of one hand that share notes the later one starts after the first, or is listed when nothing is left of it. */
  wedges(): void {
    const pins = (this.chart.directions ?? []).filter((d): d is Direction & { kind: Hairpin } => isHairpin(d.kind));
    const taken: HandLine<Hairpin>[] = [];
    for (const line of this.lines(pins, (kind) => `a ${kind} wedge`).sort((a, b) => lineSpan(this.piece, a)[0] - lineSpan(this.piece, b)[0])) {
      const [from, to] = lineSpan(this.piece, line);
      const free = onsetsBetween(this.piece, line.hand, from, to).find((o) => !lineBetween(this.piece, taken, line.hand, o.tick, o.tick));
      const cut = free && lineOver(this.piece, line, free.tick, to);
      if (cut) taken.push(cut);
      if (!cut || free.tick !== from) this.warnings.push(`a ${line.kind} wedge over the notes of another one ${cut ? 'starts after it' : 'left out'}`);
    }
    if (taken.length > 0) this.piece = withWedges(this.piece, taken);
  }

  repeats(): void {
    const repeats = repeatsOf({ repeats: this.chart.repeats, bars: this.frame.bars });
    if (repeats.length > 0) this.piece = { ...this.piece, repeats };
    const road = this.chart.roadMap && roadFromMarks(this.chart.roadMap);
    if (road && this.frame.bars === this.chart.bars.length) this.piece = { ...this.piece, road };
    else if (road !== undefined) this.warnings.push('the D.C. or D.S. and its signs left out, one stands inside a bar or past the last bar taken: the bars count once, as written');
    if (this.chart.barRepeats) this.warnings.push('the bar repeat signs the piece maker cannot write yet written out');
  }
}

/** The chart as an editor piece, or why it cannot be one at all. */
/**
 * `pickup`: the short first bar is a pick-up known from the whole score (a book's movement whose last bar holds the rest of
 * its bar, ft_Y_04.AC28): taken as a whole bar with its notes at the end, as a pick-up is played, and not listed to check.
 */
export function fromChart(chart: Chart, options: { title?: string; pickup?: boolean } = {}): FromChartResult {
  const warnings: string[] = [];
  const title = (options.title ?? chart.title).trim().slice(0, TITLE_MAX) || 'Imported piece';
  const frame = frameOf(chart, title, warnings);
  if ('reason' in frame) return { ok: false, reason: frame.reason };
  const taker = new Taker(chart, frame, warnings);
  taker.notes();
  if (!options.pickup) taker.shortFirstBar();
  taker.ties();
  taker.graces();
  taker.ornaments();
  taker.words();
  taker.loudness();
  taker.clefs();
  taker.slurs();
  taker.octaves();
  taker.wedges();
  taker.repeats();
  taker.tempo();
  const problems = [...taker.problems].sort((a, b) => a.bar - b.bar || a.beat - b.beat || a.hand.localeCompare(b.hand));
  return { ok: true, piece: taker.piece, problems, warnings };
}

function untied(note: EditorNote): EditorNote {
  const copy = { ...note };
  delete copy.tieNext;
  return copy;
}

function refOf(note: EditorNote): NoteRef {
  return { hand: note.hand, bar: note.bar, start: note.start, step: note.step, octave: note.octave };
}

