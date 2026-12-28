/**
 * The song of "The last word" (ft_1_85 rule 2): lines in which each begins with the three notes the one before ended on,
 * made up from one rhythm figure and the moves a character's tunes like (ft_1_70), so that the whole is a song and not a
 * row of lines. What the readers of the blind boards called weak is a rule in `RULES`. A pitch is a white key, counted in
 * steps from middle C. Pure.
 */
import type { Random } from '../random.ts';
import type { VoicePack } from '../voices/pack.ts';

/** The notes of a line's last word. */
export const WORD = 3;

/** A line's notes, in steps from middle C. */
export type Line = readonly number[];

export interface Rhythm {
  readonly id: string;
  /** The note values it is written in, by the values ladder's names (core_22). */
  readonly values: readonly string[];
  readonly meter: { readonly num: number; readonly den: number };
  /** The lengths of a line's notes in ticks, and of the lines that vary it; all of whole bars. */
  readonly lines: readonly (readonly number[])[];
  /** Which of `lines` each line of the song has, over and over. */
  readonly order: readonly number[];
}

export interface SongRequest {
  readonly rhythm: Rhythm;
  /** The home note, and the lowest and the highest key. */
  readonly home: number;
  readonly low: number;
  readonly high: number;
  readonly moves: VoicePack['moves'];
  /** The widest step between two notes. */
  readonly widest: number;
  /** An even number: the character and the student by turns. */
  readonly lines: number;
  /** What the first line begins with, a bird's call, and line `calledAgain` too; without it the song begins as it likes. */
  readonly head?: Line;
  /** For the left hand: written, sung and played an octave lower, on the bass staff. */
  readonly left?: true;
}

/**
 * `AX-3 provisional:` what counts for a line or a song, and how much, set by blind boards of reviewer agents (ft_1_85, "How
 * good the songs are").
 */
const RULES = {
  /** How far the moves the character's tunes like count. */
  moves: 0.35,
  repeat: -0.7, thrice: -6, rocking: -2.5,
  fourth: -0.6, fifth: -0.8, wider: -4, tooWide: -20, leapOn: -2.5, leapAfterRun: -0.8,
  /** A line that turns at nearly every note; a run from the fourth degree of the white keys' scale to its seventh (F to B), or back. */
  zigzag: -2.5, tritone: -2,
  /** The same two notes as one step, in a line or from its last note to the next line's first. */
  tritoneStep: -5,
  /** At home on C: the seventh degree, which pulls up to it, left by a leap down. */
  leading: -2,
  narrow: -3, wide: -1.5, peakAgain: -0.7, fewPitches: -2,
  chord: 3, stepHome: 0.5, leapHome: -1.5,
  poorWord: -5, thinWord: -2.5, wordAgain: -6,
  /** The line ends: off the plan, off it at the half, off it at the end, the same end twice running. */
  offPlan: -1.2, offHalf: -5, offHome: -20, /** The same at the half where the call past it leaves less room. */ offHalfCalled: -11, sameEnd: -1.5,
  figure: 1.6, figuresEnough: 4, tooMany: -2, rhyme: 0.6, twin: -1.5,
  /** The first line's opening heard again late in its own rhythm, the last line's close heard at the half. */
  opening: 10, openingMoved: 2, close: 4,
  /** One high point, past the first quarter and before the last. */
  climax: 2.5, climaxAgain: -1.6, span: 1.5,
  /** The high point is held or begins a bar; it is only ever passed. */
  landed: 1.5, passed: -3,
  /** `STALL` notes running on three keys next to each other. */
  stall: -2,
} as const;

/** What a song stands on, by its home note: how its lines end, and its chords. */
interface Ground { readonly plans: readonly (readonly number[])[]; readonly chords: readonly (readonly number[])[] }
/** The degrees the lines end on, 0 the home note: away, half way home, further away, home. */
const PLANS: Ground['plans'] = [
  [4, 1, 4, 0, 4, 3, 1, 0], [2, 1, 2, 0, 4, 3, 1, 0], [4, 3, 1, 0, 4, 2, 1, 0], [1, 2, 1, 0, 4, 2, 6, 0],
  [4, 6, 2, 0, 4, 1, 2, 0], [2, 4, 1, 0, 2, 3, 1, 0], [2, 1, 6, 0, 2, 4, 1, 0],
];
/** The chords a bar can stand on, by degrees: the home chord, the one a step below, the third, the fifth, the fourth; the last two count a little less. */
const CHORDS: Ground['chords'] = [[0, 2, 4], [6, 1, 3], [2, 4, 6], [4, 6, 1], [3, 5, 0]];
/** At home on C, in major: no plan has a line rest on the fourth or the seventh degree, which pull on; the home chord, the fifth and the fourth, then the two small ones. */
const MAJOR: Ground = { plans: [[4, 1, 4, 0, 4, 2, 1, 0], [2, 1, 2, 0, 4, 2, 1, 0], [4, 2, 1, 0, 4, 1, 4, 0], [2, 4, 1, 0, 2, 4, 1, 0]], chords: [[0, 2, 4], [4, 6, 1], [3, 5, 0], [5, 0, 2], [1, 3, 5]] };
const groundOf = ({ home }: SongRequest): Ground => (home % 7 === 0 ? MAJOR : { plans: PLANS, chords: CHORDS });
const LESSER_CHORD = 0.08;
const CHORD_SHARE = 0.75;

const degreeOf = (step: number, home: number) => (((step - home) % 7) + 7) % 7;
const shapeOf = (line: Line, from: number, to: number) => {
  let out = '';
  for (let i = from + 1; i < to; i++) out += `${line[i]! - line[i - 1]!},`;
  return out;
};
/** F and B, the white keys three whole steps apart. */
const tritone = (a: number, b: number) => { const [low, high] = [Math.min(a, b), Math.max(a, b)]; return high - low === 3 && ((low % 7) + 7) % 7 === 3; };
/** The notes by which a song's beginning is known. */
const OPENING = WORD + 2;
const STALL = 6;
const HALF_NOTE = 960;
const highest = (notes: Line) => Math.max(...notes);
/** How often `STALL` notes running lie on three keys next to each other. */
const stalls = (line: Line) => line.filter((_, i) => {
  const run = line.slice(i, i + STALL);
  return run.length === STALL && highest(run) - Math.min(...run) < 3;
}).length;

/** What a line is worth by itself, whatever stands around it. */
export class LineJudge {
  private readonly likes: readonly (readonly number[])[];
  /** The scores so far by the lengths of a line, then its notes: the same notes stand on other beats in another kind of line. */
  private readonly known = new Map<readonly number[], Map<string, number>>();
  private readonly beat: number;
  private readonly bar: number;
  private readonly grounds: Ground['chords'];

  constructor(private readonly ask: SongRequest) {
    const { num, den } = ask.rhythm.meter;
    this.beat = 1920 / den;
    this.bar = num * this.beat;
    this.grounds = groundOf(ask).chords;
    this.likes = ask.moves.map((row) => {
      const all = row.reduce((sum, n) => sum + n, 0) + row.length;
      return row.map((n) => Math.log(((n + 1) / all) * row.length));
    });
  }

  score(line: Line, lengths: readonly number[]): number {
    const known = this.known.get(lengths) ?? new Map<string, number>();
    this.known.set(lengths, known);
    const key = line.join();
    let score = known.get(key);
    if (score === undefined) known.set(key, (score = this.melody(line) + this.chords(line, lengths)));
    return score;
  }

  private melody(line: Line): number {
    const { home } = this.ask;
    let score = 0, turns = 0, going = 0, from = line[0]!;
    for (let i = 1; i < line.length; i++) {
      const by = line[i]! - line[i - 1]!, wide = Math.abs(by), next = line[i + 1], before = line[i - 2];
      score += RULES.moves * this.likes[degreeOf(line[i - 1]!, home)]![degreeOf(line[i]!, home)]!;
      if (by !== 0 && Math.sign(by) !== going) {
        if (going !== 0) turns += 1;
        score += tritone(from, line[i - 1]!) ? RULES.tritone : 0;
        going = Math.sign(by);
        from = line[i - 1]!;
      }
      if (by === 0) score += before === line[i] ? RULES.repeat + RULES.thrice : RULES.repeat;
      if (i >= 3 && line[i] === before && line[i - 1] === line[i - 3]) score += RULES.rocking;
      if (tritone(line[i - 1]!, line[i]!)) score += RULES.tritoneStep;
      if (wide > this.ask.widest) score += RULES.tooWide;
      if (home % 7 === 0 && degreeOf(line[i - 1]!, home) === 6 && by < -1) score += RULES.leading;
      if (wide < 3) continue;
      score += wide === 3 ? RULES.fourth : wide === 4 ? RULES.fifth : RULES.wider;
      // after a leap a tune turns back
      if (next !== undefined && Math.sign(next - line[i]!) === Math.sign(by)) score += RULES.leapOn;
      if (before !== undefined && Math.sign(line[i - 1]! - before) === Math.sign(by)) score += RULES.leapAfterRun;
    }
    score += RULES.stall * stalls(line);
    if (turns > (line.length - 2) * 0.6) score += RULES.zigzag;
    const top = highest(line), span = top - Math.min(...line);
    if (span < 3) score += RULES.narrow;
    if (span > 6) score += RULES.wide;
    if (new Set(line).size < 4) score += RULES.fewPitches;
    score += RULES.peakAgain * (line.filter((s, i) => s === top && line[i - 1] !== top).length - 1);
    const last = Math.abs(line.at(-1)! - line.at(-2)!);
    return score + (last === 1 ? RULES.stepHome : last > 2 ? RULES.leapHome : 0);
  }

  /** How far each bar stands on one chord, the long notes and those on the beat counted most. */
  private chords(line: Line, lengths: readonly number[]): number {
    let score = 0, at = 0, all = 0;
    let on = this.grounds.map(() => 0);
    line.forEach((step, i) => {
      const degree = degreeOf(step, this.ask.home);
      const weight = lengths[i]! * (at % this.beat === 0 ? 1 : 0.4) * (at % this.bar === 0 ? 1.5 : 1);
      all += weight;
      this.grounds.forEach((chord, k) => { if (chord.includes(degree)) on[k]! += weight; });
      at += lengths[i]!;
      if (at % this.bar !== 0) return;
      score += RULES.chord * (Math.max(...on.map((sum, k) => sum / all - (k > 2 ? LESSER_CHORD : 0))) - CHORD_SHARE);
      on = this.grounds.map(() => 0);
      all = 0;
    });
    return score;
  }
}

/** The lengths of line `i` of a song in this rhythm. */
export const lengthsOf = (rhythm: Rhythm, i: number): readonly number[] => rhythm.lines[rhythm.order[i % rhythm.order.length]!]!;
export const wordOf = (line: Line): Line => line.slice(-WORD);
export const startOf = (line: Line): Line => line.slice(0, WORD);

/** Whether line `i` holds the note `top` or begins a bar with it. */
function landsOn(top: number, line: Line, i: number, rhythm: Rhythm): boolean {
  const bar = (rhythm.meter.num * 1920) / rhythm.meter.den;
  let at = 0;
  return lengthsOf(rhythm, i).some((length, k) => {
    at += length;
    return line[k] === top && (length >= HALF_NOTE || (at - length) % bar === 0);
  });
}

/** How often the commonest of `all` comes. */
function commonest(all: readonly string[]): number {
  const counts = new Map<string, number>();
  for (const x of all) counts.set(x, (counts.get(x) ?? 0) + 1);
  return Math.max(...counts.values());
}

/** What the lines are worth as one song: they go somewhere and come home, a figure comes back, there is one high point. */
function wholeScore(lines: readonly Line[], ask: SongRequest, plan: readonly number[]): number {
  const n = lines.length, half = n / 2 - 1;
  let score = 0;
  const ends = lines.map((l) => l.at(-1)!);
  ends.forEach((end, i) => {
    if (degreeOf(end, ask.home) !== plan[plan.length - n + i]) score += i === n - 1 ? RULES.offHome : i === half ? (ask.head ? RULES.offHalfCalled : RULES.offHalf) : RULES.offPlan;
    if (end === ends[i - 1]) score += RULES.sameEnd;
    if (i < n - 1 && tritone(end, lines[i + 1]![0]!)) score += RULES.tritoneStep;
  });
  const words = lines.map(wordOf);
  // the last line's word is taken up by nobody, so it may be the half's again
  const called = words.slice(0, -1).map(String);
  score += RULES.wordAgain * (called.length - new Set(called).size);
  for (const word of words) {
    const pitches = new Set(word).size;
    score += pitches < 2 ? RULES.poorWord : pitches < WORD ? RULES.thinWord : 0;
  }
  const inner = commonest(lines.map((l) => (l.length > 2 * WORD ? shapeOf(l, WORD - 1, l.length - WORD + 1) : '')).filter(Boolean));
  score += RULES.figure * Math.min(RULES.figuresEnough, inner) + (inner > RULES.figuresEnough + 1 ? RULES.tooMany * (inner - RULES.figuresEnough - 1) : 0);
  score += RULES.rhyme * Math.min(RULES.figuresEnough, commonest(words.map((w) => shapeOf(w, 0, WORD))));
  for (let i = 1; i < n; i++) if (shapeOf(lines[i]!, 0, lines[i]!.length) === shapeOf(lines[i - 1]!, 0, lines[i - 1]!.length)) score += RULES.twin;
  const head = lines[0]!.slice(0, OPENING), headShape = shapeOf(head, 0, head.length);
  const beginsAs = (i: number) => String(lengthsOf(ask.rhythm, i).slice(0, head.length)) === String(lengthsOf(ask.rhythm, 0).slice(0, head.length));
  const late = lines.map((l, i) => ({ notes: l.slice(0, head.length), same: beginsAs(i) })).slice(half + 1);
  if (late.some(({ notes, same }) => same && String(notes) === String(head))) score += RULES.opening;
  else if (late.some(({ notes }) => shapeOf(notes, 0, notes.length) === headShape)) score += RULES.openingMoved;
  if (String(lines[half]!.slice(-WORD - 1)) === String(lines[n - 1]!.slice(-WORD - 1))) score += RULES.close;
  const tops = lines.map(highest), top = highest(tops), where = tops.indexOf(top);
  if (where >= n / 4 && where < (n * 3) / 4) score += RULES.climax;
  score += RULES.climaxAgain * (tops.filter((t) => t === top).length - 1);
  score += lines.some((line, i) => landsOn(top, line, i, ask.rhythm)) ? RULES.landed : RULES.passed;
  const span = top - Math.min(...lines.flat());
  return score + (span >= Math.min(6, ask.high - ask.low) ? RULES.span : -RULES.span);
}

/** `AX-3 provisional:` the search: how many songs are begun, how many changes each gets, how far it starts from taking only better ones, how many changes a step has, and how many lines are tried for a card. */
const SEARCH = { starts: 3, changes: 6000, heat: 2.2, cold: 0.03, slope: 2, step: 50, lines: 250 } as const;

/** A song and what it is worth by the rules. */
export interface Song { readonly lines: readonly Line[]; readonly score: number }

/**
 * Makes a song: words and the notes between them drawn at random and changed one or two at a time, a worse song kept ever
 * more seldom (simulated annealing), so every rule is weighed against the others over the whole song at once. It stops after
 * every few changes, so a screen can make a song between its frames.
 */
export function* songInSteps(ask: SongRequest, random: Random): Generator<undefined, Song> {
  const judge = new LineJudge(ask);
  const plan = random.pick(groundOf(ask).plans), head = ask.head ?? [];
  const any = () => random.int(ask.low, ask.high);
  const inside = (step: number) => Math.min(ask.high, Math.max(ask.low, step));
  const lengths = Array.from({ length: ask.lines }, (_, i) => lengthsOf(ask.rhythm, i));
  const free = lengths.map((l) => l.length - 2 * WORD);
  /** Writes the first notes of a line, over its words and what is between them. */
  const call = (notes: Line, line: number, w: number[][], b: number[][]) => notes.forEach((step, i) => {
    const at = i - WORD - b[line]!.length;
    if (i < WORD) w[line]![i] = step;
    else if (at < 0) b[line]![i - WORD] = step;
    else w[line + 1]![at] = step;
  });
  // the head stays as it is, whatever is changed, and is called again past the half, for the student to find
  const again = calledAgain(ask.lines);
  const headed = (w: number[][], b: number[][]) => { for (const line of head.length > 0 ? [0, again] : []) call(head, line, w, b); };
  let best: Song | null = null;
  for (let start = 0; start < SEARCH.starts; start++) {
    let words = Array.from({ length: ask.lines + 1 }, () => [any(), any(), any()]);
    let between = free.map((n) => Array.from({ length: n }, any));
    headed(words, between);
    const sing = (w: number[][], b: number[][]) => b.map((notes, i) => [...w[i]!, ...notes, ...w[i + 1]!]);
    const worth = (lines: number[][]) => lines.reduce((sum, l, i) => sum + judge.score(l, lengths[i]!), 0) + wholeScore(lines, ask, plan);
    let now = worth(sing(words, between));
    for (let k = 0; k < SEARCH.changes; k++) {
      if (k % SEARCH.step === 0) yield;
      const w = words.map((x) => [...x]), b = between.map((x) => [...x]);
      const change = () => {
        if (random.chance(0.55)) {
          const word = random.pick(w), at = random.int(0, WORD - 1);
          word[at] = random.chance(0.5) ? inside(word[at]! + (random.chance(0.5) ? 1 : -1)) : any();
        } else {
          const notes = random.pick(b);
          if (notes.length > 0) notes[random.int(0, notes.length - 1)] = any();
        }
      };
      change();
      if (random.chance(0.35)) change();
      // a figure taken over from another line, moved to where this one goes on, or a word sung again
      if (random.chance(0.1)) {
        const from = random.int(0, b.length - 1), to = random.int(0, b.length - 1);
        if (b[from]!.length === b[to]!.length) b[to] = b[from]!.map((s) => inside(s + w[to]![WORD - 1]! - w[from]![WORD - 1]!));
      }
      if (random.chance(0.05)) w[random.int(0, w.length - 1)] = [...random.pick(w)];
      if (random.chance(0.03)) call([...w[0]!, ...b[0]!, ...w[1]!].slice(0, OPENING), again, w, b);
      headed(w, b);
      const then = worth(sing(w, b));
      const heat = SEARCH.heat * (1 - k / SEARCH.changes) ** SEARCH.slope + SEARCH.cold;
      if (then < now && !random.chance(Math.exp((then - now) / heat))) continue;
      now = then;
      words = w;
      between = b;
    }
    if (!best || now > best.score) best = { lines: sing(words, between), score: now };
  }
  return best!;
}

/** The student's line that a song's `head` calls for once more. */
export const calledAgain = (lines: number): number => lines / 2 + 1;

/** The same in one go. */
export function makeSong(ask: SongRequest, random: Random): Song {
  const steps = songInSteps(ask, random);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Other lines for the same place in the song, each beginning with one of `words`: as good a tune as the song's own, nothing else. */
export function linesBeginning(words: readonly Line[], place: number, ask: SongRequest, random: Random): Line[] {
  const judge = new LineJudge(ask);
  const lengths = lengthsOf(ask.rhythm, place);
  return words.map((word) => {
    let best: Line = word, score = -Infinity;
    for (let k = 0; k < SEARCH.lines; k++) {
      const line = [...word];
      // most steps are small, so few tries are thrown away
      while (line.length < lengths.length) line.push(Math.min(ask.high, Math.max(ask.low, line.at(-1)! + random.int(-2, 2))));
      const worth = judge.score(line, lengths);
      if (worth > score) [best, score] = [line, worth];
    }
    return best;
  });
}
