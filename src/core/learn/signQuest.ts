import type { Chart, ChartNote } from '../chart';
import { tickToMs } from '../chart';
import { keyAlters, keyAt } from '../chart/key';
import { spellingToMidi, STEPS, type Step } from '../chart/pitch';
import { sliceChart } from '../chart/section';
import { Random } from '../random';
import { lineOf, tooShort, variation } from '../variation';
import { fourBars, melodyAlone, melodyTracks, once, type Bars } from './fourBars';
import type { SignStep } from './mendProgress';
import { SIDE_QUEST_RULES } from './sideQuests';

/**
 * The Mend quest's third damage, "the wrong signature" (ft_1_68 rule 6): four bars of the piece sound as written while the page
 * has another key signature, so some of its letters read a semitone off. The student plays a note as it sounded where the page has
 * it wrong; that letter is mended everywhere, and with the last one the signature. Pure: which rounds a piece can serve, how
 * the page stands at each moment, and what a key says. What sounded is the one right answer.
 */

/** How many letters a step's page has wrong: `flagged` and `sign` a sign or two, `key` a page of a far key, where nearly every note is off. */
const WRONG_LETTERS: Readonly<Record<SignStep, { readonly least: number; readonly most: number }>> = {
  flagged: { least: 1, most: 2 },
  key: { least: 3, most: 4 },
  sign: { least: 1, most: 2 },
};
/** `AX-3 provisional:` `sign` also moves the tune into other keys, so its answer is not the piece's one letter each time: this many fifths away at most, and into signatures of at most so many signs, and this many phrases of a long piece, evenly spread: the map asks for them when it opens. */
const HOMES = { away: 3, signs: 3, phrases: 12 } as const;
/** The most signs a key signature has. */
const MOST_SIGNS = 7;

/** A letter the page has wrong, and the note of the four bars that shows it. */
interface WrongLetter {
  readonly letter: Step;
  readonly note: number;
}

/** One page that can be wrong: the four bars, the signature printed over them, and the letters it has wrong, in the order they are heard. */
interface WrongPage {
  /** The four bars in the piece. */
  readonly bars: Bars;
  /** The chart they stand in here, and where: the piece, or these bars alone moved into another key. */
  readonly chart: Chart;
  readonly here: Bars;
  readonly fifths: number;
  readonly wrong: readonly WrongLetter[];
}

/** A round as the screen plays it. */
export interface SignRound {
  readonly step: SignStep;
  /** The bars of the piece on the staff. */
  readonly bars: Bars;
  /** Those bars as they sound, the melody's hand alone, under their right signature; in `sign` the tune may stand in another key. */
  readonly written: Chart;
  /** The signature on the page. */
  readonly fifths: number;
  /** The letters it has wrong, in the order they are heard, each with the note of `written` that shows it (`shownBy`). */
  readonly wrong: readonly WrongLetter[];
  /** The bars of `written` played at the end: from the first note the page had wrong to the last, two bars at least. */
  readonly play: Bars;
  /** The page's own mark, so the next round takes another (`MendProgress.last`). */
  readonly gap: string;
}

/** Each chart's pages, found once: a chart never changes. */
const found = new WeakMap<Chart, readonly WrongPage[]>();
const foundMoved = new WeakMap<Chart, readonly WrongPage[]>();

function kept(at: WeakMap<Chart, readonly WrongPage[]>, chart: Chart, make: () => readonly WrongPage[]): readonly WrongPage[] {
  const pages = at.get(chart) ?? make();
  at.set(chart, pages);
  return pages;
}

/** Every wrong page of `chart` in its own key, over every four bars of the piece. */
const pagesOf = (chart: Chart) => kept(found, chart, () => fourBars(chart).flatMap(({ bars, places }) => pagesAt(chart, bars, places, bars)));

/** The pages of its four bars moved into other keys, for `sign`. */
const movedPagesOf = (chart: Chart) => kept(foundMoved, chart, () => fourBars(chart).filter((_, i, all) => i % Math.ceil(all.length / HOMES.phrases) === 0).flatMap(({ bars, places }) => {
  const alone = once(sliceChart(chart, bars.from, bars.to)), here = { from: 0, to: bars.to - bars.from }, own = alone.keyMap[0]!.fifths;
  const placesHere = places.map(({ from, to }) => ({ from: from - bars.from, to: to - bars.from }));
  return Array.from({ length: 2 * HOMES.signs + 1 }, (_, i) => i - HOMES.signs).filter((fifths) => fifths !== own && Math.abs(fifths - own) <= HOMES.away).flatMap((arg) => {
    const moved = variation({ kind: 'key', arg }, { chart: alone, bars: here }, 'sign');
    return moved.ok ? pagesAt(moved.phrase.chart, here, placesHere, bars).filter(({ wrong }) => wrong.length <= WRONG_LETTERS.sign.most) : [];
  });
}));

/** The wrong pages of the four bars `here` of `chart`, which are `bars` of the piece. */
function pagesAt(chart: Chart, here: Bars, places: readonly Bars[], bars: Bars): WrongPage[] {
  const written = melodyAlone(chart, here);
  // one signature to mend; a grace or a trill would take its sign from it too
  if (written.keyMap.length > 1 || written.graces?.length || written.ornaments?.length) return [];
  if (!places.every(({ from, to }) => written.notes.some((n) => n.bar >= from - here.from && n.bar <= to - here.from))) return [];
  const clear = clearNotes(chart, here, written), own = written.keyMap[0]!.fifths, most = WRONG_LETTERS.key.most;
  return Array.from({ length: 2 * most + 1 }, (_, i) => own + i - most).filter((fifths) => fifths !== own && Math.abs(fifths) <= MOST_SIGNS).flatMap((fifths): WrongPage[] => {
    const letters = lettersOff(own, fifths);
    // the ear can tell only a letter that sounds one way
    const bothWays = written.notes.some((n) => letters.includes(n.spelling.step) && n.spelling.alter !== keyAlters(own)[n.spelling.step]);
    if (bothWays || crossed(written, letters, fifths)) return [];
    const wrong = letters.flatMap((letter): WrongLetter[] => {
      const note = shownBy(written, clear, letters, letter);
      return note === undefined ? [] : [{ letter, note }];
    });
    return wrong.length === letters.length ? [{ bars, chart, here, fifths, wrong: wrong.sort((a, b) => written.notes[a.note]!.tick - written.notes[b.note]!.tick) }] : [];
  });
}

/** The letters two signatures alter differently. */
const lettersOff = (a: number, b: number): Step[] => STEPS.filter((s) => keyAlters(a)[s] !== keyAlters(b)[s]);

/** Whether a note keeps a flat of its own under a page of sharps, or the other way round: a page nobody would print, with one key written two ways. */
function crossed(written: Chart, letters: readonly Step[], fifths: number): boolean {
  return written.notes.some(({ spelling: { step, alter } }) => !letters.includes(step) && alter * fifths < 0);
}

/** The notes of `written` the ear can take one by one, in the order they sound: alone in the hand, and long enough. */
function clearNotes(chart: Chart, bars: Bars, written: Chart): number[] {
  const start = chart.bars[bars.from]!.startTick;
  return lineOf({ chart, bars }, melodyTracks(chart, bars)).filter(({ note, single }) => single && !tooShort(chart, note))
    .map(({ note }) => written.notes.findIndex((n) => n.track === note.track && n.tick === note.tick - start && n.midi === note.midi)).filter((i) => i >= 0);
}

/**
 * The note that shows `letter`: the first clear one next to a note the page has right, for a semitone is heard only against
 * another note. With a sign or two wrong the right one comes first; on a far key's page few notes are right, so it may follow.
 */
function shownBy(written: Chart, clear: readonly number[], letters: readonly Step[], letter: Step): number | undefined {
  const stands = (i: number | undefined) => i !== undefined && !letters.includes(written.notes[i]!.spelling.step);
  const either = letters.length > WRONG_LETTERS.sign.most;
  return clear.find((note, k) => written.notes[note]!.spelling.step === letter && (stands(clear[k - 1]) || (either && stands(clear[k + 1]))));
}

const pagesFor = (chart: Chart, step: SignStep) => [...pagesOf(chart), ...(step === 'sign' ? movedPagesOf(chart) : [])]
  .filter(({ wrong }) => wrong.length >= WRONG_LETTERS[step].least && wrong.length <= WRONG_LETTERS[step].most);
const keyOf = ({ chart, here }: WrongPage) => keyAt(chart.keyMap, chart.bars[here.from]!.startTick).fifths;
const markOf = (page: WrongPage) => `sign@${page.bars.from}:${keyOf(page)}>${page.fifths}`;
const lettersOf = ({ wrong }: WrongPage) => wrong.map((w) => w.letter).sort().join('');
/** What a page asks and shows, wherever it stands in the piece: the same bars come again in many. */
const looks = ({ chart, here, fifths }: WrongPage) => {
  const start = chart.bars[here.from]!.startTick;
  return `${fifths}:${chart.notes.filter((n) => n.bar >= here.from && n.bar <= here.to).map((n) => `${n.tick - start},${n.midi}`).join(' ')}`;
};

/** The places in the piece, bar and tick, of the notes a page asks for. */
const placesOf = ({ chart, here, bars, wrong }: WrongPage) => wrong.map(({ note }) => {
  const { bar, tick } = melodyAlone(chart, here).notes[note]!;
  return `${bar + bars.from}:${tick - chart.bars[here.from + bar]!.startTick + chart.bars[here.from]!.startTick}`;
});

/**
 * Whether `chart` can serve `step`: enough different pages, and for `sign` no letter and no place in the tune wrong on every one,
 * which would be known without listening; the step before it shows the place, and a far key has nearly every letter wrong by nature.
 */
export function servesSign(chart: Chart, step: SignStep): boolean {
  const pages = pagesFor(chart, step);
  if (new Set(pages.map(looks)).size < SIDE_QUEST_RULES.mendChoices) return false;
  if (step !== 'sign') return true;
  const places = pages.map(placesOf);
  return STEPS.every((letter) => pages.some((p) => p.wrong.every((w) => w.letter !== letter))) && places[0]!.every((place) => places.some((its) => !its.includes(place)));
}

/** Whether the notes are lit as they sound in `step`: the first `signLitSteps` of the piece's steps with a wrong signature. */
export function signLit(steps: readonly SignStep[], step: SignStep): boolean {
  return steps.indexOf(step) < SIDE_QUEST_RULES.signLitSteps;
}

/**
 * A round of `step` on `chart`, the same for the same seed: the wrong letters are drawn first, evenly, so none is the likelier
 * answer, and never the page of the round before (`last`) while there is another. Null when the piece serves none.
 */
export function signRound(chart: Chart, step: SignStep, seed: string, last?: string): SignRound | null {
  const all = pagesFor(chart, step);
  const before = all.find((p) => markOf(p) === last), seen = before && looks(before);
  const others = seen === undefined ? all : all.filter((p) => looks(p) !== seen);
  const open = others.length > 0 ? others : all;
  if (open.length === 0) return null;
  const random = new Random(`sign-round#${chart.id}#${step}#${seed}`);
  const letters = random.pick([...new Set(open.map(lettersOf))].sort());
  const page = random.pick(open.filter((p) => lettersOf(p) === letters));
  const { bars, wrong, fifths } = page;
  const written = melodyAlone(page.chart, page.here);
  const off = written.notes.filter((n) => letters.includes(n.spelling.step)).map((n) => n.bar);
  return { step, bars, written, fifths, wrong, play: stretch(Math.min(...off), Math.max(...off)), gap: markOf(page) };
}

/** The bars from the first wrong note to the last; one bar alone takes the one before it along (the first the one after it), so the mended note is played against another. */
const stretch = (from: number, to: number): Bars => (from < to ? { from, to } : from > 0 ? { from: from - 1, to } : { from, to: to + 1 });

/**
 * The page once the letters `mended` were found: each stands as it sounds, with the sharp, flat or natural the wrong signature makes it
 * need; with the last of them the signature is right and those signs are gone. Every note keeps its index.
 */
export function signPage({ written, fifths, wrong }: Pick<SignRound, 'written' | 'fifths' | 'wrong'>, mended: ReadonlySet<Step>): Chart {
  const off = new Set(wrong.map((w) => w.letter).filter((letter) => !mended.has(letter)));
  if (off.size === 0) return written;
  const alters = keyAlters(fifths);
  const asPrinted = (n: ChartNote): ChartNote => {
    if (!off.has(n.spelling.step)) return n;
    const spelling = { ...n.spelling, alter: alters[n.spelling.step] };
    return { ...n, spelling, midi: spellingToMidi(spelling) };
  };
  const notes = written.notes.map(asPrinted), keys = notes.map((n) => n.midi);
  const range = { low: Math.min(written.range.low, ...keys), high: Math.max(written.range.high, ...keys) };
  return { ...written, keyMap: [{ ...written.keyMap[0]!, fifths }], notes, range };
}

/**
 * What a key says while the letters not in `mended` are wrong on the page: the letter it mends, when it is one of their notes as it
 * sounded; `octave`, that note in an octave the bars do not have it in; else null.
 */
export function signAnswer({ written, wrong }: Pick<SignRound, 'written' | 'wrong'>, mended: ReadonlySet<Step>, midi: number): Step | 'octave' | null {
  const open = written.notes.filter((n) => wrong.some((w) => w.letter === n.spelling.step && !mended.has(w.letter)));
  const own = open.find((n) => n.midi === midi);
  if (own) return own.spelling.step;
  return open.some((n) => (n.midi - midi) % 12 === 0) ? 'octave' : null;
}

/** The way from the key `midi`, a right letter in an octave the bars do not have it in, to the nearest note that is right: up, or down. */
export function octaveUp({ written, wrong }: Pick<SignRound, 'written' | 'wrong'>, mended: ReadonlySet<Step>, midi: number): boolean {
  const right = written.notes.map((n) => n.midi).filter((m) => (m - midi) % 12 === 0 && signAnswer({ written, wrong }, mended, m) !== null);
  return right.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a)) > midi;
}

/** When the first note that shows a wrong letter starts to sound, in ms from the start of the round. */
export function signHeardMs({ written, wrong }: Pick<SignRound, 'written' | 'wrong'>): number {
  return tickToMs(written.tempoMap, written.notes[wrong[0]!.note]!.tick, written.ppq);
}

/**
 * The help after `misses` wrong keys for the letter asked now: none, then the place of what is asked now (`place`), then its sign too
 * (`sign`), so no round stops at a note the student cannot find. The `flagged` step shows the places from the start.
 */
export function signHelp(step: SignStep, misses: number): 'none' | 'place' | 'sign' {
  const at = misses + (step === 'flagged' ? 2 : 0);
  return at < 2 ? 'none' : at === 2 ? 'place' : 'sign';
}
