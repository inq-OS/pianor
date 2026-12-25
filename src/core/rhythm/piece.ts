/**
 * The rhythm of the piece in hand (ft_1_78 rule 14): what each hand has in a bar or some in a row, read from the notes, and a round
 * made of it: heard and tapped back, read and tapped, then played with the piece's own notes. Pure.
 */
import { clefsOf, meterName, midiToSpelling, PPQ, pulseTicks, ticksPerBar, type Chart, type ChartNote, type Meter } from '../chart';
import type { Random } from '../random';
import { cellIdOf, TRIPLET_EIGHTH } from '../templates';
import { tapsIn, type RhythmBar, type RhythmLength } from './bars.ts';
import { BAR_HANDS, placesTogether, twoHands } from './hands.ts';
import type { RhythmBars, RhythmHands } from './progress.ts';
import { askBar, barChart, RHYTHM_STEPS, type BarHand, type RhythmQuestion } from './question.ts';

/** What the one line and the lanes write: a sixteenth to a whole note, dotted ones too, and the triplet eighth. */
const LENGTHS = new Set([1920, 1440, 960, 720, 480, 360, 240, 180, 120, TRIPLET_EIGHTH]);
/** Values shorter than an eighth keep to two bars, so the notes stay big. */
const QUICK = PPQ / 2;
/** `AX-3 provisional:` a bar with more keys to strike is no question of its rhythm but a run. */
const MOST_TAPS_IN_BAR = 10;
/** A piece with fewer rhythms than this has nothing to ask apart from its beat. */
const FEWEST_RHYTHMS = 2;

/** One hand's rhythm in some bars of a piece, and its keys where it strikes one at a time; null where it strikes chords. */
interface HandRhythm {
  readonly bar: RhythmBar;
  readonly notes: readonly ChartNote[] | null;
}

/** Bars of a piece in a row, with each hand's rhythm where it has one that can be asked. */
interface PieceSpan {
  readonly first: number;
  readonly hands: Partial<Record<BarHand, HandRhythm>>;
}

/** What a hand has in bars `first` to `last`: its lengths one after another; null where they are no single line this trainer writes. */
function handRhythm(chart: Chart, hand: BarHand, first: number, last: number, meter: Meter): HandRhythm | null {
  const track = chart.tracks.find((t) => t.role === 'play' && t.hand === hand)?.id;
  const inside = (e: { track: string; bar: number }) => e.track === track && e.bar >= first && e.bar <= last;
  const notes = chart.notes.filter(inside), rests = chart.rests.filter(inside);
  if ([...notes, ...rests].some((e) => e.voice !== 1)) return null;
  const events = [...notes.map((n) => ({ tick: n.tick, dur: n.dur, rest: false, tie: n.tieNext === true })), ...rests.map((r) => ({ tick: r.tick, dur: r.dur, rest: true, tie: false }))].sort((a, b) => a.tick - b.tick);
  const lengths: RhythmLength[] = [], end = chart.bars[last]!.endTick;
  let at = chart.bars[first]!.startTick;
  for (const e of events) {
    const { tick, dur, rest, tie } = e, before = lengths.at(-1);
    // the keys of a chord are one sound, if they are all as long
    if (before && tick === at - before.ticks) {
      if (before.ticks !== dur || before.rest !== rest || (before.tie === true) !== tie) return null;
      continue;
    }
    if (tick !== at || !LENGTHS.has(dur)) return null;
    lengths.push({ ticks: dur, rest, ...(tie ? { tie: true } : {}) });
    at += dur;
  }
  const from = chart.bars[first]!.startTick, taps = tapsIn(lengths);
  if (at !== end || taps === 0 || taps > MOST_TAPS_IN_BAR * (last - first + 1)) return null;
  // a sound that comes in from the bar before, or goes on into the next, is not all here
  if (lengths.at(-1)!.tie || chart.notes.some((n) => n.track === track && n.tieNext && n.tick < from && n.tick + n.dur === from)) return null;
  const single = notes.length === lengths.filter((l) => !l.rest).length;
  return { bar: { id: cellIdOf(meter, lengths), meter, lengths, level: 1, weight: 1 }, notes: single ? notes.filter((_, i) => !notes[i - 1]?.tieNext) : null };
}

/** The spans of `count` whole bars of a piece in one meter, each `count` bars after the last, as its phrases go. */
function spansOf(chart: Chart, count: RhythmBars): PieceSpan[] {
  const spans: PieceSpan[] = [], meterAt = (tick: number) => chart.meterMap.filter((m) => m.tick <= tick).at(-1)!;
  const whole = (i: number) => { const b = chart.bars[i]!; return b.endTick - b.startTick === ticksPerBar(meterAt(b.startTick)); };
  for (let first = whole(0) ? 0 : 1; first + count <= chart.bars.length; first += count) {
    const rows = Array.from({ length: count }, (_, i) => first + i), { num, den, groups } = meterAt(chart.bars[first]!.startTick), meter = { num, den };
    if (groups) continue; // its own groups are not asked about yet (core_09.AC99)
    if (!rows.every((i) => whole(i) && meterName(meterAt(chart.bars[i]!.startTick)) === meterName(meter))) continue;
    const hands: PieceSpan['hands'] = {};
    for (const hand of BAR_HANDS) {
      const found = handRhythm(chart, hand, first, first + count - 1, meter);
      if (found && (count < 4 || found.bar.lengths.every((l) => l.ticks >= QUICK))) hands[hand] = found;
    }
    if (hands.RH || hands.LH) spans.push({ first, hands });
  }
  return spans;
}

/** The hands a round of a piece can ask: as the student chose, else what the piece has. */
function handsFor(spans: readonly PieceSpan[], wanted: RhythmHands): RhythmHands {
  const has = (hand: BarHand) => spans.some((s) => s.hands[hand]);
  if (wanted === 'both' && spans.some((s) => s.hands.RH && s.hands.LH)) return wanted;
  if (wanted === 'RH' || wanted === 'LH') return has(wanted) ? wanted : wanted === 'RH' ? 'LH' : 'RH';
  return has('RH') && has('LH') ? 'turns' : has('RH') ? 'RH' : 'LH';
}

/** The hands a round of `chart` asks where the student chose `wanted`. */
export const pieceHands = (chart: Chart, wanted: RhythmHands): RhythmHands => handsFor(spansOf(chart, 1), wanted);

/** Whether a piece has rhythms to ask: not one alone, and not swung, whose eighths are played otherwise than written. */
export function hasRhythms(chart: Chart): boolean {
  if (chart.swing) return false;
  const ids = new Set(spansOf(chart, 1).flatMap(({ hands }) => BAR_HANDS.flatMap((hand) => hands[hand]?.bar.id ?? [])));
  return ids.size >= FEWEST_RHYTHMS;
}

export interface PieceAsk {
  readonly hands: RhythmHands;
  readonly bpm: number;
  /** The bars of a rhythm as the student chose; left out: one in the first of a step, two in the second, and twice that in a meter of two beats. */
  readonly bars?: RhythmBars | undefined;
  readonly places: Readonly<Record<BarHand, readonly (readonly number[])[]>>;
}

/** What is asked at once: a span's hand, or both. */
interface Asked {
  readonly span: PieceSpan;
  readonly hand: BarHand;
  readonly id: string;
  readonly weight: number;
}

/** The more a rhythm mixes different lengths, the oftener it is asked: a row of one value needs no training. */
const mixOf = ({ lengths }: RhythmBar): number => new Set(lengths.map((l) => `${l.ticks}${l.rest ? 'r' : l.tie ? 't' : ''}`)).size ** 2;

/** The rhythms of a round about a piece, two of each step, the same one twice only where the piece has too few; none where `hasRhythms` says no. */
export function pieceQuestions(chart: Chart, ask: PieceAsk, random: Random): RhythmQuestion[] {
  if (!hasRhythms(chart)) return [];
  const ones = spansOf(chart, 1), hands = handsFor(ones, ask.hands), both = hands === 'both', asked = new Set<string>();
  const first: BarHand = hands === 'RH' || hands === 'LH' ? hands : random.pick(BAR_HANDS), other: BarHand = first === 'RH' ? 'LH' : 'RH';
  const { num, den } = chart.meterMap[0]!, twoBeats = ticksPerBar({ num, den }) === 2 * pulseTicks({ num, den }), byItself = twoBeats ? [2, 4] as const : [1, 2] as const;
  const spans = (count: RhythmBars) => (count === 1 ? ones : spansOf(chart, count));
  const pick = (count: RhythmBars, hand: BarHand, played: boolean): Asked => {
    const all = spans(count).flatMap((span): Asked[] => {
      const own = both ? BAR_HANDS.map((h) => span.hands[h]) : [span.hands[hand]];
      if (own.some((h) => !h)) return [];
      return [{ span, hand, id: own.map((h) => h!.bar.id).join('+'), weight: Math.max(...own.map((h) => mixOf(h!.bar))) }];
    });
    // where the piece has none so long, a shorter one
    if (all.length === 0) return pick(count === 4 ? 2 : 1, hand, played);
    const fresh = all.filter((a) => !asked.has(a.id));
    // a played one takes a tapped one's rhythm sooner than a row of one value
    const from = fresh.length === 0 || (played && fresh.every((a) => a.weight === 1)) ? all : fresh;
    // played, the bars with the piece's own notes come first
    const own = from.filter((a) => (both ? BAR_HANDS : [hand]).every((h) => a.span.hands[h]!.notes)), out = random.weighted((played && own.length > 0 ? own : from).map((a) => [a, a.weight] as const));
    asked.add(out.id);
    return out;
  };
  return RHYTHM_STEPS.flatMap((step) => byItself.map((count, i) => {
    const hand = (both || hands === 'turns') && i === 1 ? other : first, { span } = pick(ask.bars ?? count, hand, step === 'play');
    return both ? askSpan(chart, step, span, hand, ask, random) : askHand(chart, step, span.hands[hand]!, hand, ask, random);
  }));
}

/** One hand's rhythm: tapped, or played with the piece's notes in its key; with the student's five notes where the piece has chords there. */
function askHand(chart: Chart, step: RhythmQuestion['step'], { bar, notes }: HandRhythm, hand: BarHand, { bpm, places }: PieceAsk, random: Random): RhythmQuestion {
  if (step !== 'play' || !notes) return askBar(step, bar, hand, bpm, random.pick(places[hand]), random);
  return { step, bar, hand, chart: ownNotes(chart, bar, notes, hand, bpm) };
}

/** Both hands' rhythms in the same bars. */
function askSpan(chart: Chart, step: RhythmQuestion['step'], { hands }: PieceSpan, lead: BarHand, { bpm, places }: PieceAsk, random: Random): RhythmQuestion {
  const { RH, LH } = { RH: hands.RH!, LH: hands.LH! }, midis = (h: HandRhythm) => h.notes?.map((n) => n.midi) ?? null, [high, low] = [midis(RH), midis(LH)];
  const own = step === 'play' && high && low && Math.max(...low) < Math.min(...high) ? (hand: BarHand) => ownNotes(chart, hands[hand]!.bar, hands[hand]!.notes!, hand, bpm) : undefined;
  return twoHands(step, { RH: RH.bar, LH: LH.bar }, lead, bpm, placesTogether(places, random), random, own);
}

/** The piece's own notes as they are written: their spelling, the key and the clef. */
function ownNotes(chart: Chart, bar: RhythmBar, notes: readonly ChartNote[], hand: BarHand, bpm: number): Chart {
  const track = chart.tracks.find((t) => t.role === 'play' && t.hand === hand)!, made = barChart(bar, hand, bpm, notes.map((n) => n.midi));
  const spelled = new Map(notes.map((n) => [n.midi, n.spelling]));
  const key = chart.keyMap.filter((k) => k.tick <= notes[0]!.tick).at(-1)!;
  return {
    ...made, keyMap: [{ ...key, tick: 0 }], tracks: made.tracks.map((t) => ({ ...t, clef: clefsOf(chart)(track.id, notes[0]!.tick) })),
    notes: made.notes.map((n) => ({ ...n, spelling: spelled.get(n.midi) ?? midiToSpelling(n.midi) })),
  };
}
