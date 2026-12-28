/**
 * What a character plays into a place's music (ft_1_82): one phrase over the chord sounding now, made of three things
 * kept apart. Its style is its tunes' own lines (`sayings.ts`) and how they move (`movesIn`); its nature is a few dials
 * (`manner.ts`); the moment, alone or in company, turns those dials a little. A figure is a line of its tunes laid over the
 * chord, a part of one developed, or a line's rhythm with new notes, so whatever it plays is kin to its call. It says which
 * notes, never when it is its turn nor how they sound. Pure: one seed gives one figure.
 */
import { pitchClass } from '../chart/pitch.ts';
import { Random } from '../random.ts';
import { scaleOver, type Phrase, type TunePlace } from '../sound/sceneVoices.ts';
import type { Cell } from '../solo/cells.ts';
import { ExactChain, leapGoesOn, type ChainModel } from '../templates/index.ts';
import { isAfter, isTouch, isUnder, type HabitNow } from './habitNames.ts';
import { dressed } from './habits.ts';
import type { Dressed, Round } from './habitRules.ts';
import { colourOver, JAZZ, jazzLine } from './jazz.ts';
import type { Manner } from './manner.ts';
import type { HeardLine, Line, LineNote, Sayings } from './sayings.ts';
import { strung } from './strings.ts';

export interface Moment {
  /** Nobody else plays: it has the music to itself and says more. */
  readonly alone: boolean;
}

export interface SceneChord {
  readonly bass: number;
  readonly notes: readonly number[];
}

export interface FigureRequest {
  readonly sayings: Sayings;
  /** Lines it has from somebody else, the student: hummed now and then as they are, so that they are known again. */
  readonly heardFrom?: readonly HeardLine[] | undefined;
  /** How often each degree goes to each other in its tunes (`movesIn`). */
  readonly moves: readonly (readonly number[])[];
  readonly manner: Manner;
  readonly moment: Moment;
  /** The phrases of a jazz player: with them it makes up its new lines, not from its tunes' moves (`jazz.ts`). */
  readonly cells?: readonly Cell[] | undefined;
  /** The chord sounding now, and all of the tune's, from which its scale is read. */
  readonly chord: SceneChord;
  readonly chords: readonly SceneChord[];
  /** The lowest and highest note of the character's instrument. */
  readonly range: { readonly low: number; readonly high: number };
  /** Whether its strings ring on (a harp, a guitar): the chord's notes then sound together, over a bass note of its own. */
  readonly rings: boolean;
  /** What this player may do round a tune just now (`habitsNow`); without any the tune is played plain. */
  readonly habits?: readonly HabitNow[] | undefined;
  /** The most lines of a tune it plays before another; as the rules have it when absent. */
  readonly verse?: number | undefined;
  /** The seconds to fill, from its first note to the end of its last; it takes no more. */
  readonly seconds: number;
  /** What it played before in this place, the latest last (`Figure.said`). */
  readonly heard: readonly string[];
  /** The tunes it took up in this place, the latest last: one does not come again so soon. */
  readonly begun?: readonly string[] | undefined;
  /** The line it played last: the tune goes on from there. */
  readonly after?: TunePlace | undefined;
  /** The phrase another has just played, for it to answer. */
  readonly answers?: Phrase | undefined;
  /** Its own phrase just before this one: a jazz player goes on from it. */
  readonly before?: Phrase | undefined;
  /** It is the student's, so it is answered wherever that fits, not now and then. */
  readonly asked?: boolean | undefined;
}

/** One note, in seconds from the figure's start; `level` 0 to 1; `slur`: joined to the note before without a new breath. */
export interface FigureNote {
  readonly at: number;
  readonly length: number;
  readonly midi: number;
  readonly level: number;
  readonly slur: boolean;
  /** Half steps it is slid or bent up from. */
  readonly slide?: number;
}

/** How a line was used: as it is, its beginning, its beginning again a step away, or its rhythm with new notes; or an answer to what another has just played. */
export type Way = 'whole' | 'head' | 'twice' | 'new' | 'answer';

export interface Figure extends TunePlace {
  readonly notes: readonly FigureNote[];
  /** The same when another plays along: what a blown or bowed instrument's habits put after the tune or under it would crowd the other, so it is left out. */
  readonly beside: readonly FigureNote[];
  /** Which of the player's habits are in it. */
  readonly did: readonly string[];
  /** And which are in `beside`. */
  readonly besideDid: readonly string[];
  /** The tune alone, without what strings play under it or a player's habits add. */
  readonly melody: readonly FigureNote[];
  /** The note it begins on, without what strings play under it. */
  readonly first: number;
  /** What was made of the line. */
  readonly way: Way;
  /** What was said, for `heard`: the same steps in the same lengths are the same text, whichever line they are of and in whatever key. */
  readonly said: string;
  /** The notes of the tune in beats, which another may take up; empty for an answer, so that a phrase is not handed to and fro. */
  readonly phrase: Phrase;
}

/** `AX-3 provisional:` all of it, by ear and by the blind boards (ft_1_82). A pair is a dial's value at 0 and at 1. */
export const FIGURE_RULES = {
  /** Seconds a beat of its tunes lasts. */
  beat: [0.9, 0.3],
  /** And a beat of the lines a jazz player makes up, whose eighths swing. */
  swung: [0.72, 0.42],
  /** How much of its time is played before its last note, where it can. */
  filled: 0.6,
  /** How much louder its notes off the beat are. */
  offBeat: 1.12,
  /** Half steps such a line goes from the middle of its range, up and down. */
  reach: 11,
  /** How far a tune in long notes and one in short notes are played equally quick: 0 as written, 1 alike. */
  even: 0.8,
  /** The fewest and the most notes that make a phrase. */
  fewest: 4,
  most: 11,
  level: [0.34, 0.6],
  /** Where the middle of a figure lies in the instrument's range. */
  middle: [0.25, 0.75],
  /** How often it makes something of a line instead of playing it, before `wander` is added. */
  develop: [0.1, 0.9],
  /** Of what it develops, how much gets new notes. */
  fresh: 0.4,
  /** The same of a jazz player, where its tune would have fitted as it is. */
  improvises: 0.75,
  /** And how many lines it makes up at most before it has one to play: each costs about a millisecond, and the game waits for it. */
  lines: 24,
  /** How often it answers the phrase another has just played, when it is its turn. */
  answer: 0.5,
  /** How much likelier such an answer's notes go the way the other's went (or all the other way about) than against it. */
  alike: 100,
  /** Alone the quietest one talks this much of all there is time for, in company the most talkative one stops this much short of it. */
  company: 0.4,
  /** How often a new tune is one it has from the student, before its call or another of its own. */
  borrows: 0.25,
  /** And how often it is the piece the student is about to learn, which fits fewer chords as it is never bent to one. */
  comes: 0.5,
  /** How often a new tune is the call's; one that does not fit the chord gives way to another. */
  call: 0.3,
  /** A tune does not come again before so many others have been taken up, the call sooner; half of its tunes where it has fewer. */
  rests: 6,
  callRests: 4,
  /** The most lines of a tune played before another. */
  verse: 6,
  /** How much quicker and slower than its nature it plays a line to fill its time. */
  fill: [0.8, 1.3],
  /** The most a figure can last over its written time, from the slowing into its last note and the unevenness of a person. */
  stretch: 1.2,
  /** The last note rests this many seconds at least, and is held on toward the next phrase for so many at most. */
  rest: 1.6,
  hold: 4,
  /** The longest silence before the next phrase that still sounds like a breath. */
  breath: 0.5,
  /** A note this long is heard against the chord; a shorter one passes. */
  long: 0.65,
  /** A note from outside the scale leans into the next for this many seconds at most, one a half step over a chord note rubs so long. */
  lean: 0.35,
  rub: 0.5,
  /** A note held this long is one of the chord's, and no other note of the chord lies a half step beside it. */
  held: 1.2,
  /** The longest wait between two notes that still sounds like one remark. */
  wait: 2.2,
  /** And the longest silence inside one. */
  hole: 0.9,
  /** A leap over this many half steps is answered by a move back. */
  leap: 7,
  /** A leap over this many splits the tune into two registers: one in a phrase at most. */
  split: 9,
  /** Two pitches make up this much of a phrase of six notes or more at most. */
  rock: 0.7,
  /** The next phrase begins within this many half steps of where the last one ended. */
  near: 9,
  /** On strings that ring a chord's note sounds this long, and the bass note under the figure this loud beside it. */
  ring: 2.8,
  under: 0.7,
  /** While the tune waits longer than this, strings pick the chord's notes under it, this far apart and this loud beside it. */
  open: 1.2,
  pick: [0.55, 0.9],
  picked: 0.55,
  /** The half steps between that bass note and the figure at least, and how far above the instrument's lowest note a tune on strings stays, so that both have room. */
  apart: 5,
  floor: 9,
  /** The same words do not come again within this many figures. */
  forget: 6,
} as const;

const between = ([a, b]: readonly [number, number], dial: number) => a + (b - a) * Math.min(1, Math.max(0, dial));

/** The notes of the instrument, the lowest first, that are in the scale of the place's music over this chord. */
export function sceneScale({ chord, chords, range }: Pick<FigureRequest, 'chord' | 'chords' | 'range'>): number[] {
  const whole = ({ bass, notes }: SceneChord) => ({ bass, notes: [bass, ...notes] });
  const scale = scaleOver({ chords: chords.map(whole) }, whole(chord));
  return Array.from({ length: range.high - range.low + 1 }, (_, i) => range.low + i).filter((m) => scale.has(pitchClass(m)));
}

/** Whether a note can be held: none of the chord's own lies a half step beside it and rubs. */
const clear = (midi: number, chord: SceneChord): boolean => !chord.notes.some((n) => Math.abs(n - midi) === 1);

/** By chord: how each of the twelve pitch classes stands to it. Asked for every note of every try, so it is worked out once. */
const strains = new WeakMap<SceneChord, readonly number[]>();

/** How a note stands to the chord: 0 its own, more the worse a long one would sound. */
function strain(midi: number, chord: SceneChord): number {
  let table = strains.get(chord);
  if (!table) {
    const own = [chord.bass, ...chord.notes].map(pitchClass);
    table = Array.from({ length: 12 }, (_, pc) => (own.includes(pc) ? 0 : own.some((o) => (pc - o + 12) % 12 === 1) ? 3 : 1));
    strains.set(chord, table);
  }
  return table[pitchClass(midi)]!;
}

/** Whether a note can end a figure: the chord's root, third or fifth. */
function rests(midi: number, chord: SceneChord): boolean {
  const over = pitchClass(midi - chord.bass);
  return [0, 3, 4, 7].includes(over) && strain(midi, chord) === 0;
}

/**
 * What makes notes no remark but a mistake or a stammer, each from the readers' boards: fewer than three pitches, one struck
 * four times, a turn that goes round and round, or rocks on two pitches, a wide leap left hanging, leaps between two registers, comes back to a note that pulls against the bass, a hole in the middle, a clash that stays, a note off the chord left by a leap.
 * In a tune that somebody knows, repeated notes are the tune and no stammer.
 */
function wrong({ notes, beat, borrowed }: Sung, midis: readonly number[], { chord, rings }: Pick<FigureRequest, 'chord' | 'rings'>, inScale: ReadonlySet<number>): boolean {
  // the bass note of strings is struck with the first, so that one is the chord's
  if (rings && strain(midis[0]!, chord) > 0) return true;
  if (new Set(midis).size < 3 || new Set(midis.map(pitchClass)).size < 3 || !rests(midis.at(-1)!, chord) || !clear(midis.at(-1)!, chord)) return true;
  const struck = [...new Set(midis)].map((m) => midis.filter((x) => x === m).length).sort((a, b) => b - a);
  if (!borrowed && midis.length >= 6 && struck[0]! + struck[1]! > FIGURE_RULES.rock * midis.length) return true;
  // the notes that pull hardest against the bass, a half step or six over it, are passed by and not dwelt on
  if (midis.filter((m) => [1, 6].includes(pitchClass(m - chord.bass)) && strain(m, chord) > 0).length > 1) return true;
  if (midis.filter((m, i) => i > 0 && Math.abs(m - midis[i - 1]!) > FIGURE_RULES.split).length > 1) return true;
  return midis.some((m, i) => {
    // to and fro between two keys, or round and round three, without an end
    if (!borrowed && i >= 4 && [0, 1, 2].every((k) => midis[i - k] === midis[i - k - 2])) return true;
    if (!borrowed && i >= 6 && [0, 1, 2, 3].every((k) => midis[i - k] === midis[i - k - 3])) return true;
    // a wide leap that never turns back
    if (i > 0 && Math.abs(m - midis[i - 1]!) > FIGURE_RULES.leap && !midis.slice(i + 1).some((later) => Math.sign(later - m) === Math.sign(midis[i - 1]! - m))) return true;
    if (i === midis.length - 1) return false;
    const seconds = (notes[i + 1]!.at - notes[i]!.at) * beat;
    const next = Math.abs(midis[i + 1]! - m);
    const silent = seconds - notes[i]!.len * beat;
    if (seconds > FIGURE_RULES.wait || silent > FIGURE_RULES.hole || (!borrowed && i >= 3 && [1, 2, 3].every((k) => midis[i - k] === m))) return true;
    if (!inScale.has(m)) return next !== 1 || seconds > FIGURE_RULES.lean || strain(midis[i + 1]!, chord) > 0;
    const off = strain(m, chord);
    const held = seconds * FIGURE_RULES.stretch >= FIGURE_RULES.held;
    if (held && !clear(m, chord)) return true;
    return off > 0 && (next > 2 || held || (off > 1 && seconds > FIGURE_RULES.rub));
  });
}

interface Sung {
  /** A tune of somebody else's, played as it is. */
  readonly borrowed: boolean;
  /** Never bent to the chord. */
  readonly exact: boolean;
  readonly notes: readonly LineNote[];
  readonly beat: number;
}

/** The parts of a line a figure, or the half of one that comes twice, may stop at: after a note no shorter than the one before it, and the whole line. */
function stops(notes: readonly LineNote[], fewest: number, most: number, beats: number): number[] {
  const fits = (k: number) => k <= most && notes[k - 1]!.at <= beats;
  const ends = notes.flatMap((n, i) => (i >= fewest - 1 && fits(i + 1) && (i === notes.length - 1 || n.len >= Math.max(1, notes[i - 1]!.len)) ? [i + 1] : []));
  return ends.length > 0 ? ends : [notes.length, most].filter((k) => k >= Math.min(fewest, notes.length) && k <= notes.length && fits(k)).slice(0, 1);
}

/** The part of its instrument a tune is played in: on strings that ring the lowest are left for what goes under it. */
const singing = ({ range, rings }: FigureRequest) => ({ low: range.low + (rings ? FIGURE_RULES.floor : 0), high: range.high });

const middleOf = (request: FigureRequest): number => {
  const { low, high } = singing(request);
  return low + (high - low) * between(FIGURE_RULES.middle, request.manner.high);
};

/** How far a phrase begins from the note the last one ended on: the nearer, the more they are one tune. */
const joined = (first: number, { after }: FigureRequest): number => (after ? ((first - after.midi) / 6) ** 2 : 0);

/** Places for a line over the chord: every half step it can stand on, and every step of the scale, each with how well it sits. */
function places(sung: Sung, request: FigureRequest, scale: readonly number[]): (readonly [number[], number])[] {
  const { notes, beat } = sung;
  const { chord } = request;
  const range = singing(request);
  const middle = middleOf(request);
  const inScale = new Set(scale);
  const weigh = (midis: number[]): (readonly [number[], number])[] => {
    if (midis.some((m) => m === undefined || m < range.low || m > range.high) || wrong(sung, midis, request, inScale)) return [];
    // a long note off the chord is a colour, not a fault, so it is only less likely
    const rub = midis.reduce((sum, m, i) => sum + (strain(m, chord) > 0 && notes[i]!.len * beat >= FIGURE_RULES.long ? 1 : 0), 0);
    const off = Math.abs(midis.reduce((a, b) => a + b, 0) / midis.length - middle);
    return [[midis, Math.exp(-rub - (off / 5) ** 2 - joined(midis[0]!, request))] as const];
  };
  const spread = Array.from({ length: range.high - range.low + 1 }, (_, i) => range.low + i);
  const exact = spread.flatMap((t) => weigh(notes.map((n) => t + n.half - notes[0]!.half)));
  if (exact.length > 0 || sung.exact) return exact;
  // moved along the scale its steps stay and some of them change size: the same tune in another colour
  return scale.flatMap((_, from) => weigh(notes.map((n) => scale[from + n.step - notes[0]!.step]!)));
}

/** A line's rhythm with new notes over the chord: its tunes' own moves, the chord's notes where one is heard long; `shape`: which way each note would rather go from the one before (1 up, -1 down). */
function fresh({ notes, beat }: Sung, request: FigureRequest, scale: readonly number[], random: Random, shape?: readonly number[]): number[] | null {
  const { chord, chords, moves } = request;
  const middle = middleOf(request);
  const { low } = singing(request);
  // the home note is the bass of the first chord; where this chord's scale lacks it, the next one up stands in its place
  const above = scale.map((m) => pitchClass(m - chords[0]!.bass));
  const home = above.indexOf(Math.min(...above));
  const degree = (place: number) => (((place - home) % 7) + 7) % 7;
  // all that stays the same through the search is worked out once: how each note sits, and where the tune may go from it
  const seats = scale.map((midi, place) => ({ place, midi, held: strain(midi, chord) === 0, ends: rests(midi, chord) })).filter(({ midi }) => midi >= low);
  const begins = seats.map((to) => ({ ...to, likely: Math.exp(-(((to.midi - middle) / 5) ** 2) - joined(to.midi, request)) }));
  const goes = scale.map((from, at) => {
    const row = moves[degree(at)]!, all = row.reduce((a, b) => a + b, 0) + 0.7, passing = strain(from, chord) > 0;
    return seats.flatMap((to) => {
      const move = to.midi - from, far = Math.abs(move);
      if (far > 12 || [6, 10, 11].includes(far) || (passing && far > 2)) return [];
      const near = Math.exp(-far / 5) * Math.exp(-(((to.midi - middle) / 8) ** 2));
      return [{ ...to, move, likely: ((row[degree(to.place)]! + 0.1) / all) * near * (to.held ? 2 : 1), state: to.place * 64 + (move + 15) * 2 + (move === 0 ? 1 : 0) }];
    });
  });
  const model: ChainModel<number> = {
    length: notes.length,
    accept: () => true,
    // a state is the last place, the move that led to it and whether it was struck twice
    each(at, state, visit) {
      const last = at === notes.length - 1;
      const sits = (to: { held: boolean; ends: boolean }) => (last ? to.ends : to.held || (at > 0 && notes[at]!.len * beat < FIGURE_RULES.long));
      if (at === 0) {
        for (const to of begins) if (sits(to)) visit(to.likely, to.place * 64 + 30, 1, () => to.place);
        return;
      }
      const came = Math.floor((state % 64) / 2) - 15, twice = state % 2 === 1;
      for (const to of goes[Math.floor(state / 64)]!) {
        if (!sits(to) || (to.move === 0 && twice) || !leapGoesOn(came, to.move)) continue;
        visit(to.likely * (shape && Math.sign(to.move) === shape[at] ? FIGURE_RULES.alike : 1), to.state, 1, () => to.place);
      }
    },
  };
  return new ExactChain(model).sample(random, 0)?.map((place) => scale[place]!) ?? null;
}

/** The same short beginning twice, the second time a step of the scale away. */
function twice(head: readonly LineNote[], step: number): LineNote[] {
  const end = head.at(-1)!;
  const start = Math.ceil(end.at + Math.max(1, end.len));
  return [...head, ...head.map((n) => ({ ...n, step: n.step + step, half: n.half + step * 2, at: n.at + start }))];
}

/** Line `line` said in way `way`, or null where it does not fit the chord, the time or the instrument. */
function say(line: Line, way: Way, request: FigureRequest, scale: readonly number[], random: Random): Figure | null {
  const { manner, moment, seconds } = request;
  // a tune in long notes goes a little quicker than one in short notes, so that a slow character is slow in both
  const natural = between(FIGURE_RULES.beat, manner.pace) / (line.notes.at(-1)!.at / (line.notes.length - 1)) ** FIGURE_RULES.even;
  const room = (seconds - FIGURE_RULES.rest) / FIGURE_RULES.stretch;
  const beats = room / natural / FIGURE_RULES.fill[0];
  const lent = request.heardFrom?.find((l) => l === line), borrowed = lent !== undefined;
  // how much of what there is time for it says, all of a tune it has from the student; an answer is as long as what it answers, however few words this one has
  const talk = manner.talk * (1 - FIGURE_RULES.company) + (moment.alone ? FIGURE_RULES.company : 0);
  const fitting = Math.min(FIGURE_RULES.most, (way === 'twice' ? twice(line.notes, 1) : line.notes).filter((n) => n.at <= beats).length);
  const most = way === 'answer' ? line.notes.length : borrowed ? fitting : Math.round(between([FIGURE_RULES.fewest, Math.max(FIGURE_RULES.fewest, fitting)], talk));
  const least = Math.round(between([FIGURE_RULES.fewest, most], talk));
  const ends = way === 'twice' ? stops(line.notes, FIGURE_RULES.fewest - 1, Math.floor(most / 2), beats / 2) : stops(line.notes, least, most, beats);
  if (ends.length === 0) return null;
  const cut = way === 'whole' || way === 'answer' ? ends.at(-1)! : random.pick(ends);
  const head = line.notes.slice(0, cut);
  const step = random.chance(0.5) ? 1 : -1;
  const notes = way === 'twice' ? twice(head, step) : head;
  if (notes.at(-1)!.at > beats) return null;
  // as quick as its nature, a little slower or quicker so that the last note comes just before the next phrase
  const beat = Math.min(natural * FIGURE_RULES.fill[1], room / notes.at(-1)!.at);
  const sung = { notes, beat, borrowed, exact: lent?.exact === true };
  let midis: number[] | null;
  if (way === 'new') midis = fresh(sung, request, scale, random);
  else if (way === 'answer') {
    const turned = random.chance(0.5) ? 1 : -1;
    midis = fresh(sung, request, scale, random, notes.map((n, i) => turned * Math.sign(n.half - (notes[i - 1] ?? n).half)));
  }
  else {
    const found = places(sung, request, scale);
    midis = found.length > 0 ? random.weighted(found) : null;
  }
  if (!midis || wrong(sung, midis, request, new Set(scale))) return null;
  const melody = timed(notes, midis, beat, request, random);
  return figureOf(line, way, notes, midis, melody, beat, request, scale, borrowed);
}

/** The figure these notes make, `melody` as they are timed. */
function figureOf({ tune, line }: Line, way: Way, notes: readonly LineNote[], midis: readonly number[], melody: FigureNote[], beat: number, request: FigureRequest, scale: readonly number[], borrowed: boolean): Figure {
  const said = notes.map((n, i) => `${midis[i]! - midis[0]!}:${n.len}`).join(' ');
  // the hands draw their own lots, so which tune is played never hangs on what is done round it
  const by = (now: readonly HabitNow[]) => {
    const { notes: made, did } = withHabits(notes, melody, beat, { ...request, habits: now }, scale, borrowed, line, Random.derive('hands', said, melody.at(-1)!.at));
    return { did, notes: made.map((n) => ({ ...n, length: Math.min(n.length, request.seconds - n.at) })) };
  };
  const { habits = [], rings } = request;
  const { notes: played, did } = by(habits);
  const crowds = !rings && habits.some(({ is }) => isAfter(is) || isUnder(is));
  const beside = crowds ? by(habits.filter(({ is }) => isTouch(is))) : { notes: played, did };
  return { notes: played, did, beside: beside.notes, besideDid: beside.did, melody, tune, line, first: midis[0]!, midi: midis.at(-1)!, way, said, phrase: way === 'answer' ? [] : notes.map(({ at, len }, i) => ({ at, len, midi: midis[i]! })) };
}

/** A line of a jazz player's own over the chord, in the room there is, or null where nothing it tried sits well there; `left`: how many it may still try. */
function improvised(cells: readonly Cell[], line: Line, request: FigureRequest, scale: readonly number[], left: { lines: number }, random: Random): Figure | null {
  const { manner, moment, chord, seconds } = request;
  const room = (seconds - FIGURE_RULES.rest) / FIGURE_RULES.stretch;
  const natural = between(FIGURE_RULES.swung, manner.pace);
  // a little quicker where the shortest line would not fit its time
  const beat = Math.max(natural / FIGURE_RULES.fill[1], Math.min(natural, room / (JAZZ.fewest + 0.01)));
  const talk = manner.talk * (1 - FIGURE_RULES.company) + (moment.alone ? FIGURE_RULES.company : 0);
  const middle = middleOf(request), { low, high } = singing(request);
  const range = { low: Math.max(low, Math.round(middle) - FIGURE_RULES.reach), high: Math.min(high, Math.round(middle) + FIGURE_RULES.reach) };
  const over = { root: pitchClass(chord.bass), colour: colourOver(chord.bass, chord.notes, scale) };
  const inScale = new Set(scale);
  let spare: Figure | null = null;
  for (let i = 0; i < TRIES / 16 && left.lines > 0; i++) {
    left.lines--;
    const made = jazzLine(cells, over, room / beat, range, talk, random, request.before);
    // no time for a line, however often it tries
    if (!made) left.lines = 0;
    if (!made) break;
    // it comes to rest on the last note that can be held over this chord
    const end = made.map(({ midi, len }, k) => rests(midi, chord) && clear(midi, chord) && (len > 0.5 || k === made.length - 1)).lastIndexOf(true);
    const kept = made.slice(0, end + 1);
    if (kept.length < FIGURE_RULES.fewest) continue;
    const midis = kept.map((n) => n.midi);
    // where a phrase ends its last note is held through the breath, as in a slow song
    const notes = kept.map(({ at, len, midi }, k) => {
      const wait = (kept[k + 1]?.at ?? at + len) - at;
      return { at, len: wait - len > 0.5 && rests(midi, chord) && clear(midi, chord) ? wait - FIGURE_RULES.breath / beat : len, half: midi, step: 0 };
    });
    if (wrong({ notes, beat, borrowed: false, exact: false }, midis, request, inScale)) continue;
    // leaning on the notes off the beat, no two alike
    const melody = timed(notes, midis, beat, request, random).map((n, k) => ({ ...n, level: n.level * (notes[k]!.at % 1 > 0.4 ? FIGURE_RULES.offBeat : 1) * (0.92 + random.next() * 0.16) }));
    const figure = figureOf(line, 'new', notes, midis, melody, beat, request, scale, false);
    if (melody.at(-1)!.at >= room * FIGURE_RULES.filled) return figure;
    spare ??= figure;
  }
  return spare;
}

/** Beats made seconds, as a person would: no two alike, slower into the last note, which is held on toward the next phrase; louder toward the top. */
function timed(notes: readonly LineNote[], midis: readonly number[], beat: number, { manner, seconds }: FigureRequest, random: Random): FigureNote[] {
  const top = Math.max(...midis), low = Math.min(...midis);
  const firm = between(FIGURE_RULES.level, manner.firm);
  const end = notes.length - 1;
  let at = 0;
  return midis.map((midi, i) => {
    const start = at;
    const gap = i < end ? (notes[i + 1]!.at - notes[i]!.at) * beat * (i === end - 1 ? 1.15 : 1) * (0.96 + random.next() * 0.08) : 0;
    at += gap;
    const length = i < end ? Math.min(gap, notes[i]!.len * beat * 1.1) : Math.min(FIGURE_RULES.hold, seconds - at);
    const shape = top === low ? 0.5 : (midi - low) / (top - low);
    // a new breath after a wait, and for a key struck again
    const slur = i > 0 && midis[i - 1] !== midi && notes[i]!.at - notes[i - 1]!.at <= notes[i - 1]!.len + 0.01;
    return { at: start, length, midi, level: firm * (0.85 + 0.25 * shape) * (i === end ? 0.92 : 1), slur };
  });
}

/** The tune on strings: each of the chord's notes rings on till another rubs against it. */
const ringsOn = (notes: readonly FigureNote[], chord: SceneChord): FigureNote[] =>
  notes.map((n, i) => {
    const rub = notes.find((later, j) => j > i && Math.abs(later.midi - n.midi) <= 1);
    const free = rub ? rub.at - n.at : Infinity;
    return { ...n, slur: false, length: strain(n.midi, chord) === 0 && clear(n.midi, chord) ? Math.min(free, Math.max(n.length, FIGURE_RULES.ring)) : n.length };
  });

/** A string struck again stops ringing. */
function struckOnce(notes: readonly FigureNote[]): FigureNote[] {
  const all = [...notes].sort((a, b) => a.at - b.at);
  return all.map((n) => ({ ...n, length: Math.min(n.length, ...all.filter((m) => m.at > n.at && m.midi === n.midi).map((m) => m.at - n.at)) }));
}

/**
 * The figure on strings: a chord note rings on, where it can be held, until a note a half step away would rub against it, the others are let go for
 * the next. A low note of the chord carries it, and where the tune waits the notes between are picked, so the strings never stop.
 */
function ringing(notes: FigureNote[], { rings, chord, range, seconds }: FigureRequest, beat: number): FigureNote[] {
  if (!rings) return notes;
  const rung = ringsOn(notes, chord);
  const lowest = Math.min(...notes.map((n) => n.midi));
  const under = Array.from({ length: Math.max(0, lowest - range.low) }, (_, i) => range.low + i).find((m) => pitchClass(m) === pitchClass(chord.bass) && clear(m, chord) && lowest - m >= FIGURE_RULES.apart);
  const bass = under === undefined ? [] : [{ ...rung[0]!, midi: under, length: FIGURE_RULES.ring, level: rung[0]!.level * FIGURE_RULES.under }];
  const inside = Array.from({ length: Math.max(0, lowest - range.low) }, (_, i) => range.low + i)
    .filter((m) => m !== under && strain(m, chord) === 0 && clear(m, chord) && lowest - m >= 2);
  // one note picked over and over is no accompaniment: the bass then takes its turn
  const inner = inside.length > 1 || under === undefined ? inside : [under, ...inside].sort((a, b) => a - b);
  const step = Math.min(FIGURE_RULES.pick[1], Math.max(FIGURE_RULES.pick[0], beat));
  let turn = 0;
  const picked = inner.length === 0 ? [] : rung.flatMap((n, i): FigureNote[] => {
    const wait = (rung[i + 1]?.at ?? seconds) - n.at;
    if (wait < FIGURE_RULES.open) return [];
    return Array.from({ length: Math.ceil(wait / step - 0.5) - 1 }, (_, k) => {
      const at = n.at + (k + 1) * step;
      // up through the chord and down again
      const round = Math.max(1, 2 * (inner.length - 1));
      const place = turn++ % round;
      return { at, length: FIGURE_RULES.ring, midi: inner[place < inner.length ? place : round - place]!, level: n.level * FIGURE_RULES.picked, slur: false };
    });
  });
  return struckOnce([...bass, ...rung, ...picked]);
}

/** The tune as its player's hands play it: with the habits it has, or plain. */
function withHabits(notes: readonly LineNote[], melody: FigureNote[], beat: number, request: FigureRequest, scale: readonly number[], borrowed: boolean, line: number, random: Random): Dressed {
  const { habits = [], rings, chord, seconds, manner } = request;
  if (habits.length === 0) return { notes: ringing(melody, request, beat), did: [] };
  const last = notes.at(-1)!;
  // where each beat falls between the notes as they are played, no two alike; the last note's go on evenly
  const when = (at: number) => {
    const i = notes.filter((n) => n.at <= at).length - 1, from = notes[i]!, to = notes[i + 1];
    return melody[i]!.at + (to ? ((at - from.at) / (to.at - from.at)) * (melody[i + 1]!.at - melody[i]!.at) : (at - from.at) * beat);
  };
  const beats = Array.from({ length: Math.ceil(last.at + (seconds - melody.at(-1)!.at) / beat) }, (_, i) => when(i)).filter((at) => at < seconds);
  const held = scale.filter((m) => strain(m, chord) === 0 && clear(m, chord)), triad = held.filter((m) => rests(m, chord));
  const round: Round = { habits, talk: manner.talk, line, scale, held, plain: new Set(triad.map(pitchClass)).size > 1 ? triad : held, bass: chord.bass, seconds, beats, borrowed };
  if (!rings) return dressed(melody, round, random);
  const { notes: played, did } = strung(ringsOn(melody, chord), round, (tune) => ringing(melody, request, beat).filter((n) => !tune.some((t) => t.at === n.at && t.midi === n.midi)), random);
  return { notes: struckOnce(played), did };
}

const TRIES = 200;

/** The lines to try, the best first: the tune's next, the one after it, how other tunes begin, and at last any line. */
function* tries({ sayings: { lines }, heardFrom = [], begun = [], manner, after, verse = FIGURE_RULES.verse }: FigureRequest, random: Random): Generator<Line> {
  const known = [...lines, ...heardFrom];
  for (const on of [1, 2]) {
    const next = after && after.line + on < verse ? known.find((l) => l.tune === after.tune && l.line === after.line + on) : undefined;
    for (let i = 0; next && i < TRIES / 16; i++) yield next;
  }
  const first = lines.filter((l) => l.line === 0);
  const rests = Math.min(FIGURE_RULES.rests, Math.floor(first.length / 2));
  const lately = [...begun].reverse();
  const rested = ({ tune, exact = false }: HeardLine) => !lately.slice(0, Math.min(rests, exact || tune === manner.call ? FIGURE_RULES.callRests : rests)).includes(tune);
  const openings = first.filter(rested), any = lines.filter(rested);
  const call = openings.filter((l) => l.tune === manner.call);
  const lent = heardFrom.filter(rested), coming = lent.filter((l) => l.exact === true), borrowed = lent.filter((l) => l.line === 0 && l.exact !== true);
  // asked once for each figure: another try would make every tune that hardly fits rarer still
  if (coming.length > 0 && random.chance(FIGURE_RULES.comes)) {
    // where its beginning does not fit the chord, another of its lines may
    for (let i = 0; i < TRIES / 16; i++) yield i < 2 ? coming.find((l) => l.line === 0) ?? coming[0]! : random.pick(coming);
  }
  if (borrowed.length > 0 && random.chance(FIGURE_RULES.borrows)) for (let i = 0; i < TRIES / 16; i++) yield random.pick(borrowed);
  for (let i = 0; i < TRIES; i++) yield random.pick(i > TRIES / 2 ? any : call.length > 0 && random.chance(FIGURE_RULES.call) ? call : openings);
}

/**
 * An answer to the phrase another has just played: its rhythm, and its shape or that turned upside down, in notes that move
 * as this one's tunes do, or null where that does not fit. Its own tune is only put off: the next phrase goes on from where it was.
 */
function answer(request: FigureRequest, scale: readonly number[], random: Random): Figure | null {
  const { answers, asked = false, after, manner } = request;
  if (!answers || answers.length < FIGURE_RULES.fewest || !(asked || random.chance(FIGURE_RULES.answer))) return null;
  const line: Line = { tune: after?.tune ?? manner.call, line: after?.line ?? -1, notes: answers.map(({ at, len, midi }) => ({ at: at - answers[0]!.at, len, half: midi, step: 0 })) };
  for (let i = 0; i < TRIES / (asked ? 4 : 16); i++) {
    const figure = say(line, 'answer', request, scale, random);
    if (figure) return figure;
  }
  return null;
}

/** What the character plays over the chord, or null where nothing of its fits: then it lets this turn go by. */
export function makeFigure(request: FigureRequest, random: Random): Figure | null {
  const scale = sceneScale(request);
  const recent = new Set(request.heard.slice(-FIGURE_RULES.forget));
  const unfit = new Set<Line>();
  // one so short that a silence would follow it, or far from where the last one ended, is played only where nothing better fits
  const runsOn = ({ melody, first }: Figure) =>
    request.seconds - Math.max(...melody.map((n) => n.at + n.length)) <= FIGURE_RULES.breath && (!request.after || Math.abs(first - request.after.midi) <= FIGURE_RULES.near);
  const taken = answer(request, scale, random);
  if (taken && !recent.has(taken.said) && runsOn(taken)) return taken;
  const left: { lines: number } = { lines: FIGURE_RULES.lines };
  let spare: Figure | null = null;
  for (const line of tries(request, random)) {
    // a line that does not fit as it is may fit in part, or with new notes
    const borrowed = request.heardFrom?.includes(line) === true;
    const develop = unfit.has(line) || (!borrowed && random.chance(between(FIGURE_RULES.develop, request.manner.wander)));
    // somebody else's tune is known again by its beginning, never by its rhythm with other notes
    const anew = request.cells && left.lines === 0 ? 0 : request.cells && !unfit.has(line) ? FIGURE_RULES.improvises : FIGURE_RULES.fresh;
    const way: Way = !develop ? 'whole' : borrowed ? 'head' : random.chance(anew) ? 'new' : random.chance(0.5) ? 'head' : 'twice';
    const figure = way === 'new' && request.cells ? improvised(request.cells, line, request, scale, left, random) : say(line, way, request, scale, random);
    if (figure && !recent.has(figure.said)) {
      if (runsOn(figure)) return figure;
      spare ??= figure;
    }
    if (way === 'whole') unfit.add(line);
  }
  return spare;
}
