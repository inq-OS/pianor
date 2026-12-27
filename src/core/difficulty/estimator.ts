/**
 * The difficulty estimator (core_08): how hard each bar of a piece is and where the whole piece sits on the one scale of
 * d157: 0 to 100 points in five grades of 20, Beginner to Master, five stars a grade. Its Beginner grade is the ten steps of
 * d138 (1 a few notes in five-finger position, 10 a whole first-year piece in full complexity), two points each. It
 * proposes; its checks confirm (d138), and a teacher may overrule with the `difficulty` in the meta file, counted in half stars (1 to 50). Pure: it reads only ticks, spelled pitches and the chart's maps, so dotted notes,
 * triplets, a second voice in one hand and imported pieces are scored the day the compiler can make them.
 */
import { tempoChanges } from '../chart/words.ts';
import { barIndexAtTick, clefsIn, clefsOf, withClefs, type ClefChange, diatonicIndex, pickupTicks, PPQ, tickToMs, ticksPerBar, withoutBarSigns, type Chart, type ChartNote } from '../chart/index.ts';
import { keyAlters } from '../chart/key.ts';
import { isBlackKey } from '../chart/pitch.ts';
import { tieChain, tieLinks, type TieLinks } from '../chart/ties.ts';
import { sliceChart } from '../chart/section.ts';
import { complexityOf } from '../properties/complexity.ts';
import { handMotion, oneToAKey } from '../concepts/index.ts';

/** What makes one bar hard, measured over the notes the student plays (play tracks; accompaniment is not counted). */
export interface BarFeatures {
  /** Keys pressed: tied-on notes are not pressed again, a grace note is. */
  presses: number;
  /** Moments a hand starts something new, per second at the written tempo (both hands each count). */
  onsetsPerSecond: number;
  /** Different places inside the beat where a note or rest starts, once for each kind of place (half a beat 1, a quarter of it 1, a third 2.5, other 2): a split note only adds places. */
  rhythm: number;
  /** Melodic jumps beyond a step, in diatonic steps (a third 1, a fifth 3), the jump into the bar included. */
  leapPoints: number;
  /** Times a hand must leave its five-finger position; the keys it just struck, struck again, keep it where it is. */
  shifts: number;
  /** Chords wider than five fingers struck again on the keys they were just struck on: no shift and no cost in the score; only XP still counts them (`progression/payRuler.ts`). */
  wideAgain: number;
  /** Notes whose sharp, flat or natural is not the key signature's. */
  accidentals: number;
  /** The share of each hand's sounding time in the bar, over its pressed notes, that is on black keys, the hands added up (0 to 2): a note split in two changes nothing, and a hand on white keys takes nothing off the other's. */
  blackKeys: number;
  /** Extra keys one hand presses together (a three-note chord is 2); a key two voices share is one key. */
  chordNotes: number;
  /**
   * How the hands move against each other (program-difficulty section 4.4), each a share of the bar's presses, 0 to 1. A
   * press made while the other hand is silent (one hand, or the hands by turns) counts in none. Each press counts once, in
   * the hardest that fits: `handsTwoRhythms` when in this bar each hand starts a note while the other holds one; else
   * `handsContrary` when both hands start together and move in different directions (contrary or oblique motion);
   * `handsParallel` when they start together in one direction (unison, parallel, a repeated note in both, the first
   * press of a hand); `handsOverHeld` when the other hand holds a note it started earlier.
   */
  handsParallel: number;
  handsOverHeld: number;
  handsContrary: number;
  handsTwoRhythms: number;
  /** Voices in one hand beyond the first, at most over the hands. */
  extraVoices: number;
  /** Grace notes. */
  graces: number;
}

/**
 * The kinds of difficulty a score is made of: what the "why" of a bar or a piece says, and later the axes of the player
 * profile. `parts` of a bar or a piece add up to its score.
 */
export const DIMENSIONS = ['tempo', 'rhythm', 'pitch', 'hands', 'reading', 'texture', 'structure', 'length'] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export type DimensionParts = Record<Dimension, number>;

const round = (x: number) => Math.round(x * 100) / 100;

/** Which dimension each bar feature counts towards. */
const BAR_DIMENSION: Record<keyof typeof DIFFICULTY_WEIGHTS.bar, Dimension> = {
  onsetsPerSecond: 'tempo',
  rhythm: 'rhythm',
  leapPoints: 'pitch',
  shifts: 'hands',
  accidentals: 'reading',
  blackKeys: 'reading',
  chordNotes: 'texture',
  handsParallel: 'hands',
  handsOverHeld: 'hands',
  handsContrary: 'hands',
  handsTwoRhythms: 'hands',
  extraVoices: 'texture',
  graces: 'texture',
};

const noParts = (): DimensionParts => ({ tempo: 0, rhythm: 0, pitch: 0, hands: 0, reading: 0, texture: 0, structure: 0, length: 0 });
const sumParts = (parts: DimensionParts) => DIMENSIONS.reduce((sum, d) => sum + parts[d], 0);
const roundParts = (parts: DimensionParts): DimensionParts => Object.fromEntries(DIMENSIONS.map((d) => [d, round(parts[d])])) as DimensionParts;

/** The whole piece's own features, beyond its bars. */
export interface PieceFeatures {
  bars: number;
  meterChanges: number;
  keyChanges: number;
  tempoChanges: number;
  /** Sharps or flats in the first key signature. */
  keySignature: number;
  /** Semitones from the lowest to the highest note the student plays. */
  range: number;
  /** Both clefs are read. */
  bothClefs: boolean;
}

export interface BarDifficulty {
  /** 0-based, as in the chart. */
  index: number;
  /** The bar number as printed: a pick-up is 0, the first full bar 1 (d120). */
  printed: number;
  /** Bigger is harder; 0 for a bar with nothing to play. Only compare with other bars. */
  score: number;
  /** The score split by dimension: what makes this bar hard. */
  parts: DimensionParts;
  features: BarFeatures;
}

export interface Difficulty {
  /** The proposal in half stars, 1 to 50 (d157), as a written `difficulty` counts it: 1 to 10 is the Beginner grade, the steps of d138. */
  scale: number;
  /**
   * The same on the scale of d157, 1 to 100 points: `scale` is always `points` / 2 rounded up, so an odd proposal is one
   * point below the half stars that confirm it (21 points proposed, 11 half stars, 22 points confirmed).
   */
  points: number;
  /** The number the scale is cut from: bars' mean, the hardest bar, the piece's own features. Bigger is harder. */
  score: number;
  /** The score split by dimension, the piece's own features included: they add up to `score`. */
  parts: DimensionParts;
  bars: BarDifficulty[];
  /** The hardest bars (0-based), in bar order: at most three, clearly above the piece's mean. */
  hardest: number[];
  piece: PieceFeatures;
}

/**
 * The weights are fitted on the page order of the old books (core_08 rules 18 and 24, `npx tsx
 * tools/analysis/fit-books-cli.ts --accept`), over what each feature adds (`featureLoad`). They stand at the size that keeps
 * the median piece's score where it was before the first fit. Bars are joined by their plain mean, which ordered the
 * held-out books best. Nobody tunes them by hand: a new fit replaces them. XP does not read them (`progression/payRuler.ts`).
 */
export const DIFFICULTY_WEIGHTS = {
  bar: {
    onsetsPerSecond: 1.53,
    rhythm: 1.2,
    leapPoints: 0.18,
    shifts: 2.2,
    accidentals: 1.68,
    blackKeys: 7.2,
    chordNotes: 0.66,
    /** The books ask nothing for the first three beyond their notes; they keep a little, so the order of core_08 rule 2 holds. */
    handsParallel: 0.1,
    handsOverHeld: 0.3,
    handsContrary: 0.6,
    handsTwoRhythms: 3.26,
    extraVoices: 3.74,
    graces: 1.88,
  },
  piece: {
    /** How much the hardest bar counts above the mean of the bars: none, the plain mean ordered the held-out books best (4.4). */
    peak: 0,
    /** What one change of each kind counts inside `changesLoad`. */
    meterChanges: 1.28,
    keyChanges: 1.93,
    tempoChanges: 0.64,
    /** Per sharp or flat. Small: the black keys it brings are charged in the bars that play them (`blackKeys`). */
    keySignature: 0.46,
    /** Per semitone beyond a five-finger span (7 semitones). */
    range: 0.22,
    bothClefs: 1.81,
    /** Per doubling of the length beyond 4 bars. */
    length: 1.79,
  },
  /**
   * Score at which each step of the scale from 2 to 10 starts: the Beginner grade (d138, d157). Steps 2 to 6 are
   * set by the anchors (every Beginner anchor lands in its band; a held fifth under a tune is step 5 at most), and steps 7 to
   * 10 take equal ratios up to `beginnerEnd`, since no anchor scores in between yet.
   */
  scaleStarts: [2.5, 3.9, 5.3, 7.1, 10.0, 11.5, 13.3, 15.3, 17.6],
  /** Score at which the Beginner grade ends (20 points) and Intermediate starts. */
  beginnerEnd: 20.3,
  /**
   * How fast the points above Beginner climb towards 100: 20 + 80 (1 - e^(-(score - beginnerEnd) / tail)). Set so
   * the points fitted to the publisher's levels of CIPI's works (core_08 rule 15) stay where they were. AX-3 provisional: the
   * mapping of those levels onto the points.
   */
  tail: 42,
} as const;

/**
 * What a bar's feature counts: its power of three quarters (core_08 rule 24), so each further shift, leap or note of a bar
 * adds less than the one before it. A broken chord that only changes its notes is one thing to learn, however many keys it takes.
 */
export const featureLoad = (value: number): number => value ** 0.75;

/**
 * What a piece's changes of meter, key and tempo count together (core_08 rule 24): each doubling of them adds the same. A
 * late romantic score writes a hundred changes of tempo; they are one way of playing, not a hundred things to learn.
 */
export function changesLoad(piece: Pick<PieceFeatures, 'meterChanges' | 'keyChanges' | 'tempoChanges'>): number {
  const w = DIFFICULTY_WEIGHTS.piece;
  return Math.log2(1 + w.meterChanges * piece.meterChanges + w.keyChanges * piece.keyChanges + w.tempoChanges * piece.tempoChanges);
}

/** How long a pressed note sounds in its own bar, the notes tied after it there included: a half note, or two quarters tied. */
function heldInBar(chart: Chart, ties: TieLinks, n: ChartNote): number {
  if (!n.tieNext) return n.dur;
  const own = tieChain(ties, chart.notes.indexOf(n)).map((i) => chart.notes[i]!).filter((m) => m.bar === n.bar);
  return own.reduce((sum, m) => sum + m.dur, n.dur);
}

type LengthKind = 'plain' | 'dotted' | 'tuplet';

/** A written length is plain (a whole note halved k times), dotted (once or twice) or anything else: a tuplet. */
export function lengthKind(ticks: number): LengthKind {
  for (let plain = 8 * PPQ; plain >= PPQ / 16; plain /= 2) {
    if (ticks === plain) return 'plain';
    if (ticks === plain * 1.5 || ticks === plain * 1.75) return 'dotted';
  }
  return 'tuplet';
}

/**
 * What starting at `phase` ticks into the beat adds to a bar's rhythm, once for each kind of place: on the beat nothing, at
 * half a beat 1, at a quarter of it 1 more, at a third 2.5, anywhere else 2. A split note only adds places (core_08.AC15).
 */
function phaseKey(phase: number): 'half' | 'quarter' | 'third' | 'other' | null {
  if (phase === 0) return null;
  if (phase * 2 === PPQ) return 'half';
  if (phase * 4 % PPQ === 0) return 'quarter';
  return phase * 3 % PPQ === 0 ? 'third' : 'other';
}
const PHASE_WEIGHT = { half: 1, quarter: 1, third: 2.5, other: 2 } as const;

/**
 * The ticks of its meter each bar lacks before its first note: what a pick-up leaves out, and what stood before the second
 * part of a bar cut in two (a repeat that begins inside a bar); 0 for every other bar. The beat is counted from there, so an
 * eighth before the first bar line does not move every beat after it.
 */
function leadIns(chart: Chart): number[] {
  const bars = chart.bars.map((b) => {
    const meter = [...chart.meterMap].reverse().find((m) => m.tick <= b.startTick) ?? chart.meterMap[0]!;
    const length = b.endTick - b.startTick;
    return { length, whole: ticksPerBar(meter) };
  });
  const out: number[] = [];
  bars.forEach(({ length, whole }, i) => {
    const before = bars[i - 1];
    // the part before it lacks what this one holds, and is no second part itself
    const second = before !== undefined && out[i - 1] === 0 && before.whole === whole && before.length + length === whole;
    out.push(second ? before.length : 0);
  });
  // a first bar cut in two is no pick-up
  if (pickupTicks(chart.bars, chart.meterMap) > 0 && out[1] === 0) out[0] = bars[0]!.whole - bars[0]!.length;
  return out;
}

/** Difficulty of the notes and rests the student plays, per bar and for the whole piece. */
export function difficultyOf(chart: Chart): Difficulty {
  return scoreOf(chart, leadIns(chart));
}

/** `difficultyOf` with each bar's lead-in given (`leadIns`): a passage keeps those of the piece it is cut from. */
function scoreOf(chart: Chart, leads: readonly number[]): Difficulty {
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const handOf = (track: string) => play.get(track)!.hand ?? track;
  const notes = chart.notes.filter((n) => play.has(n.track));
  const rests = chart.rests.filter((r) => play.has(r.track));
  const graces = (chart.graces ?? []).filter((g) => play.has(g.track));
  const ties = tieLinks(chart, new Set(play.keys()));
  const continued = new Set([...ties.continuations].map((i) => chart.notes[i]!));
  const struck = notes.filter((n) => !continued.has(n));
  const pressed = oneToAKey(struck, handOf, (n) => heldInBar(chart, ties, n));

  const bars = chart.bars.map((bar) => ({
    bar,
    seconds: (tickToMs(chart.tempoMap, bar.endTick) - tickToMs(chart.tempoMap, bar.startTick)) / 1000,
    presses: 0,
    onsets: new Set<string>(),
    phases: new Set<number>(),
    leapPoints: 0,
    shifts: 0,
    wideAgain: 0,
    accidentals: 0,
    /** Per hand: the ticks its pressed notes sound, and those on black keys. */
    sounding: new Map<string, { all: number; black: number }>(),
    chordNotes: 0,
    motion: { parallel: 0, overHeld: 0, contrary: 0, twoRhythms: 0 },
    voices: new Map<string, Set<number>>(),
    graces: 0,
  }));

  const phaseIn = (bar: number, tick: number) => (tick - chart.bars[bar]!.startTick + leads[bar]!) % PPQ;
  for (const n of notes) bars[n.bar]!.phases.add(phaseIn(n.bar, n.tick));
  for (const r of rests) bars[r.bar]!.phases.add(phaseIn(r.bar, r.tick));
  for (const g of graces) {
    const b = bars[barIndexAtTick(chart.bars, g.tick)]!;
    b.graces++;
    b.presses++;
  }

  const keyAt = (tick: number) => [...chart.keyMap].reverse().find((k) => k.tick <= tick)!;
  for (const n of pressed) {
    const b = bars[n.bar]!;
    b.presses++;
    b.onsets.add(`${handOf(n.track)}|${n.tick}`);
    if (n.spelling.alter !== keyAlters(keyAt(n.tick).fifths)[n.spelling.step]) b.accidentals++;
    const held = heldInBar(chart, ties, n);
    const sounding = b.sounding.get(handOf(n.track)) ?? { all: 0, black: 0 };
    sounding.all += held;
    if (isBlackKey(n.midi)) sounding.black += held;
    b.sounding.set(handOf(n.track), sounding);
  }
  // a key two voices share is one press, but still two voices to read
  for (const n of struck) {
    const b = bars[n.bar]!;
    const voices = b.voices.get(handOf(n.track)) ?? new Set<number>();
    b.voices.set(handOf(n.track), voices.add(n.voice));
  }

  // Groups of keys one hand presses at one moment, in time order: chords, jumps and position shifts are read from them.
  const groupsByHand = new Map<string, Map<number, ChartNote[]>>();
  for (const n of pressed) {
    const hand = groupsByHand.get(handOf(n.track)) ?? new Map<number, ChartNote[]>();
    hand.set(n.tick, [...(hand.get(n.tick) ?? []), n]);
    groupsByHand.set(handOf(n.track), hand);
  }
  for (const groups of groupsByHand.values()) {
    // The notes since the last shift; while they fit five fingers (a span of 4 diatonic steps) the hand need not move.
    let span: { low: number; high: number } | null = null;
    let last: number | null = null;
    let struckKeys = '';
    for (const tick of [...groups.keys()].sort((a, b) => a - b)) {
      const group = groups.get(tick)!;
      const b = bars[group[0]!.bar]!;
      const steps = group.map((n) => diatonicIndex(n.spelling));
      const min = Math.min(...steps);
      const max = Math.max(...steps);
      b.chordNotes += group.length - 1;
      if (group.length === 1) {
        if (last !== null) b.leapPoints += Math.max(0, Math.abs(steps[0]! - last) - 1);
        last = steps[0]!;
      } else last = null; // a chord is not a melodic jump, and the line after it starts afresh
      const keys = group.map((n) => n.midi).sort((a, b) => a - b).join(' ');
      const again = keys === struckKeys;
      struckKeys = keys;
      if (again) {
        if (max - min > 4) b.wideAgain++;
        continue;
      }
      const grown: { low: number; high: number } = span ? { low: Math.min(span.low, min), high: Math.max(span.high, max) } : { low: min, high: max };
      if (span && grown.high - grown.low > 4) {
        b.shifts++;
        span = { low: min, high: max };
      } else span = grown;
    }
  }

  handMotion(notes, pressed, groupsByHand, handOf, (n, kind) => bars[n.bar]!.motion[kind]++);

  const w = DIFFICULTY_WEIGHTS;
  const pickup = pickupTicks(chart.bars, chart.meterMap) > 0;
  const scored = bars.map((b) => {
    const places = new Set([...b.phases].map(phaseKey));
    const rhythm = Math.max(0, [...places].reduce((sum, key) => sum + (key ? PHASE_WEIGHT[key] : 0), 0) - 1);
    const features: BarFeatures = {
      presses: b.presses,
      onsetsPerSecond: round(b.seconds > 0 ? b.onsets.size / b.seconds : 0),
      rhythm,
      leapPoints: b.leapPoints,
      shifts: b.shifts,
      wideAgain: b.wideAgain,
      accidentals: b.accidentals,
      blackKeys: round([...b.sounding.values()].reduce((sum, h) => sum + h.black / h.all, 0)),
      chordNotes: b.chordNotes,
      handsParallel: b.presses > 0 ? round(b.motion.parallel / b.presses) : 0,
      handsOverHeld: b.presses > 0 ? round(b.motion.overHeld / b.presses) : 0,
      handsContrary: b.presses > 0 ? round(b.motion.contrary / b.presses) : 0,
      handsTwoRhythms: b.presses > 0 ? round(b.motion.twoRhythms / b.presses) : 0,
      extraVoices: Math.max(0, ...[...b.voices.values()].map((v) => v.size - 1)),
      graces: b.graces,
    };
    const raw = noParts();
    if (b.presses > 0) for (const key of Object.keys(BAR_DIMENSION) as (keyof typeof BAR_DIMENSION)[]) raw[BAR_DIMENSION[key]] += w.bar[key] * featureLoad(features[key]);
    return { bar: { index: b.bar.index, printed: b.bar.index + (pickup ? 0 : 1), score: round(sumParts(raw)), parts: roundParts(raw), features }, raw };
  });
  const barResults = scored.map((s) => s.bar);

  const totalPresses = barResults.reduce((sum, b) => sum + b.features.presses, 0);
  const meanParts = noParts();
  if (totalPresses > 0) for (const { bar, raw } of scored) for (const d of DIMENSIONS) meanParts[d] += (raw[d] * bar.features.presses) / totalPresses;
  const mean = sumParts(meanParts);
  const peakBar = scored.reduce<(typeof scored)[number] | null>((best, s) => (best === null || sumParts(s.raw) > sumParts(best.raw) ? s : best), null);
  const hardest = barResults
    .filter((b) => b.score > 0 && b.score >= mean * 1.25)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 3)
    .map((b) => b.index)
    .sort((a, b) => a - b);

  const steps = pressed.map((n) => diatonicIndex(n.spelling)), clefOf = clefsOf(chart);
  const piece: PieceFeatures = {
    bars: chart.bars.length,
    meterChanges: chart.meterMap.length - 1,
    keyChanges: chart.keyMap.length - 1,
    tempoChanges: tempoChanges(chart.tempoMap),
    keySignature: Math.abs(chart.keyMap[0]!.fifths),
    range: steps.length > 0 ? Math.max(...steps) - Math.min(...steps) : 0,
    bothClefs: new Set(pressed.map((n) => clefOf(n.track, n.tick))).size > 1,
  };
  const parts = noParts();
  for (const d of DIMENSIONS) parts[d] = meanParts[d] + w.piece.peak * ((peakBar?.raw[d] ?? 0) - meanParts[d]);
  parts.structure += changesLoad(piece);
  parts.length += w.piece.length * Math.log2(Math.max(1, piece.bars / 4));
  parts.reading += w.piece.keySignature * piece.keySignature + (piece.bothClefs ? w.piece.bothClefs : 0);
  parts.hands += w.piece.range * Math.max(0, piece.range - 4);
  const score = sumParts(parts);

  return { scale: scaleOf(score), points: pointsOf(score), score: round(score), parts: roundParts(parts), bars: barResults, hardest, piece };
}

/** Where the steps and the points of a score are cut (the fields of `DIFFICULTY_WEIGHTS`). */
export interface PointLimits {
  readonly scaleStarts: readonly number[];
  readonly beginnerEnd: number;
  readonly tail: number;
}

/** The half star (1 to 50, d157) for an estimator score; 1 to 10 are the steps of d138. A higher score never gets a lower one. */
export function scaleOf(score: number): number {
  if (score >= DIFFICULTY_WEIGHTS.beginnerEnd) return Math.ceil(pointsOf(score) / 2);
  return 1 + DIFFICULTY_WEIGHTS.scaleStarts.filter((start) => score >= start).length;
}

/**
 * One line for the people who check pieces (the linter and the piece preview, core_08.AC3), never for the student:
 * "difficulty 6/100, beginner 1.5 stars, proposed (confirmed 3 half stars, score 3.1, hardest bars 2, 5)".
 */
export function difficultySummary(d: Difficulty, confirmed?: number): string {
  const hardest = d.hardest.length > 0 ? `, hardest bars ${d.hardest.map((i) => d.bars.find((b) => b.index === i)!.printed).join(', ')}` : '';
  const { grade, stars } = complexityOf(d.points);
  return `difficulty ${d.points}/100, ${grade} ${stars} stars, proposed (${confirmed === undefined ? 'not confirmed' : `confirmed ${confirmed} half stars`}, score ${d.score}${hardest})`;
}

/** The points of a difficulty a person confirmed in half stars (1 to 50, d157): two points each. */
export function confirmedPoints(halfStars: number): number {
  return 2 * halfStars;
}

/** Added to a score before its logarithm, so the easiest pieces are not pulled far apart: a grade is a step that grows with the score (core_08 rule 25). AX-3 provisional. */
const SCORE_FROM = 5;
export const logScore = (score: number): number => Math.log(score + SCORE_FROM);
export const fromLogScore = (value: number): number => Math.max(0, Math.exp(value) - SCORE_FROM);

/** What the sources outside the notes (exam boards, plays) say of one piece, on our own score's scale (core_08 rule 26). */
export interface OutsidePlace {
  /** The score they would give it. */
  score: number;
  /** Their say against our own score's, 0 to 1. */
  weight: number;
}

/** Our score of a piece and the outside's, each by its say; a piece nobody else rated keeps ours, so all stand on one scale. */
export function joinedScore(own: number, outside: OutsidePlace | undefined): number {
  if (!outside) return own;
  return fromLogScore((1 - outside.weight) * logScore(own) + outside.weight * logScore(outside.score));
}

/** The points the game shows for a piece (d157): those of the half stars a person confirmed, else of its score joined with what others say of it. */
export function shownPoints(confirmed: number | undefined, proposed: Difficulty, outside?: OutsidePlace): number {
  if (confirmed !== undefined) return confirmedPoints(confirmed);
  return outside ? pointsOf(joinedScore(proposed.score, outside)) : proposed.points;
}

/**
 * The points above Beginner, 21 to 100, for a score at or past `beginnerEnd`: 20 + 80 (1 - e^(-(score - beginnerEnd) / tail)),
 * so they climb towards 100 and never fall. `tools/analysis/gradeFit.ts` fits `tail` to graded pieces (core_08.AC12).
 */
export function upperPoints(score: number, beginnerEnd: number, tail: number): number {
  return Math.min(100, 20 + Math.max(1, Math.round(80 * (1 - Math.exp(-(score - beginnerEnd) / tail)))));
}

/**
 * The points 1 to 100 of d157 for an estimator score. Below `beginnerEnd` each step N of d138 is the points 2N-1 and 2N (the
 * second for the upper half of its cut-offs), so the Beginner grade is the curriculum; above it they climb towards 100
 * (`tail`, AX-3 provisional). A higher score never gets fewer points.
 */
export function pointsOf(score: number): number {
  return pointsWithin(score, DIFFICULTY_WEIGHTS);
}

/** `pointsOf` for a score that is cut at limits of its own. */
export function pointsWithin(score: number, limits: PointLimits): number {
  if (score >= limits.beginnerEnd) return upperPoints(score, limits.beginnerEnd, limits.tail);
  const starts = [0, ...limits.scaleStarts, limits.beginnerEnd];
  const step = 1 + limits.scaleStarts.filter((start) => score >= start).length;
  const within = (score - starts[step - 1]!) / (starts[step]! - starts[step - 1]!);
  return 2 * step - (within >= 0.5 ? 0 : 1);
}

/**
 * `pointsWithin` before it is rounded to whole points: it climbs evenly through the middle of each point, so a hair's breadth of
 * score is a hair's breadth of points. At least 1.
 */
export function evenPointsWithin(score: number, limits: PointLimits): number {
  if (score >= limits.beginnerEnd) return Math.max(20.5, 20 + 80 * (1 - Math.exp(-(score - limits.beginnerEnd) / limits.tail)));
  const starts = [0, ...limits.scaleStarts, limits.beginnerEnd];
  const step = 1 + limits.scaleStarts.filter((start) => score >= start).length;
  const within = (score - starts[step - 1]!) / (starts[step]! - starts[step - 1]!);
  return Math.max(1, 2 * step - 1.5 + 2 * within);
}

/** A stretch of written bars, 0-based and inclusive. */
export interface BarRange {
  first: number;
  last: number;
}

/**
 * The bar ranges of a chart joined into one chart, played one after the other in the order given; its bars are numbered
 * afresh from 0, so `passageBars(ranges)[i]` is the written bar of its bar i. A note tied into a range from a bar outside
 * it starts there. What `difficultyOfPassage` and the profile of a passage (core_22) read.
 */
export function passageChart(chart: Chart, ranges: readonly BarRange[]): Chart {
  if (ranges.length === 0) throw new Error('a passage needs at least one bar range');
  const slices = ranges.map((r) => sliceChart(chart, r.first, r.last));
  const joined: Chart = { ...withoutBarSigns(slices[0]!), notes: [], rests: [], bars: [], tempoMap: [], meterMap: [], keyMap: [], graces: [], tuplets: [], repeats: [], phrases: [] };
  const sameAsLast = <T extends { tick: number }>(map: T[], entry: T) => map.length > 0 && JSON.stringify({ ...map.at(-1)!, tick: 0 }) === JSON.stringify({ ...entry, tick: 0 });
  const clefs: ClefChange[] = [];
  let tick = 0;
  let bar = 0;
  for (const slice of slices) {
    clefs.push(...clefsIn(slice, 0, Infinity, tick));
    for (const name of ['tempoMap', 'meterMap', 'keyMap'] as const) {
      const map = joined[name] as { tick: number }[];
      for (const entry of slice[name] as { tick: number }[]) if (!sameAsLast(map, entry)) map.push({ ...entry, tick: entry.tick + tick });
    }
    joined.notes.push(...slice.notes.map((n) => ({ ...n, tick: n.tick + tick, bar: n.bar + bar })));
    joined.rests.push(...slice.rests.map((r) => ({ ...r, tick: r.tick + tick, bar: r.bar + bar })));
    joined.graces!.push(...(slice.graces ?? []).map((g) => ({ ...g, tick: g.tick + tick })));
    joined.tuplets!.push(...(slice.tuplets ?? []).map((t) => ({ ...t, startTick: t.startTick + tick, endTick: t.endTick + tick })));
    joined.bars.push(...slice.bars.map((b) => ({ index: b.index + bar, startTick: b.startTick + tick, endTick: b.endTick + tick })));
    tick = joined.bars.at(-1)!.endTick;
    bar = joined.bars.length;
  }
  return { ...joined, ...(joined.roadMap ? { roadMap: undefined } : {}), clefChanges: undefined, ...withClefs(joined.tracks, clefs) };
}

/** The written bar of each bar of `passageChart(chart, ranges)`, in its order. */
export function passageBars(ranges: readonly BarRange[]): number[] {
  return ranges.flatMap((r) => Array.from({ length: r.last - r.first + 1 }, (_, i) => r.first + i));
}

/**
 * Difficulty of any passage: written bar ranges played one after the other, in the order given (a part, a trainer's question,
 * a section the loop repeats, or part A straight into part C). The jumps and hand shifts across each seam count, and the
 * bars come back with their written index and printed number; a bar given twice (a loop) is listed once in `hardest`.
 * A note tied into a range from a bar outside it counts as pressed: the passage starts there, so the player presses it.
 * Pure, like `difficultyOf`.
 */
export function difficultyOfPassage(chart: Chart, ranges: readonly BarRange[]): Difficulty {
  const joined = passageChart(chart, ranges);
  const written = passageBars(ranges);
  const leads = leadIns(chart);
  const d = scoreOf(joined, written.map((bar) => leads[bar]!));
  const printedOffset = pickupTicks(chart.bars, chart.meterMap) > 0 ? 0 : 1;
  return { ...d, bars: d.bars.map((b, i) => ({ ...b, index: written[i]!, printed: written[i]! + printedOffset })), hardest: [...new Set(d.hardest.map((i) => written[i]!))] };
}

/** Each named part of the piece (its `phrases`, core_06) with its own difficulty, in the chart's order. */
export function partDifficulties(chart: Chart): { name: string; difficulty: Difficulty }[] {
  return chart.phrases.map((p) => ({ name: p.name, difficulty: difficultyOfPassage(chart, [{ first: p.startBar, last: p.endBar }]) }));
}
