/**
 * Instantiation (core_21 rules 8 to 11, program-difficulty 4.6 items 3 to 6, slice 3.2): a question-and-answer pair made
 * from the repository's templates (a form, a rhythm cell and a figure per bar, a cadence per phrase) at a requested level of
 * one concept ladder, using nothing above the levels of the others. The rhythm and pitches of every bar are drawn at once
 * from a constrained Markov chain (rule 22, `chain.ts`): each figure placed where its notes are all readable and every move
 * between notes is an allowed step, conditioned on the local checks so they never refuse a draw. The instance is then checked as any piece is (compile and lint), its demand found on the notes must equal the request, the
 * phrase rules must read it back as exactly one sure pair, and the tune checks must hold; what fails is drawn again from
 * the same seed, so a seed always gives the same pairs. Load is read through a swappable scorer: today's estimator until
 * the fit of phase 2. Pure.
 */
import type { Chart, LevelDefinition } from '../chart';
import { homeStep, modeOf, OLD_MODES, TELLING_DEGREE, type KeyName, type ModeName, type OldMode } from '../chart/key.ts';
import { abcPitch, type Step } from '../chart/pitch.ts';
import { NOTE_TICKS, PPQ } from '../chart/time.ts';
import { bothStavesAt, levelsByThing, readingAllowed, readingBranches, type HandsThing, type Ladder } from '../concepts/index.ts';
import { difficultyOf, profileOf, type Profile } from '../difficulty/index.ts';
import { abcKey } from '../editor/key.ts';
import { melodiesOf, sharesWindow } from '../generate/similarity.ts';
import { checkPiece } from '../piece/check.ts';
import { pairsForPlay, type Pair } from '../phrases/index.ts';
import type { StyleList } from '../properties/styles.ts';
import { Random } from '../random.ts';
import { ExactChain, FAILED, type ChainModel, type ChainVisit } from './chain.ts';
import type { TemplateRepository } from './reflect.ts';
import type { Cadence, Figure, Form, HandCell, RhythmCell } from './schema.ts';
import { BAND_LEAST, BAND_TRIES, bandFor, type FoundLoads } from './bands.ts';
import { DRAFTS, IdeaComposer, MORE_DRAFTS, ideaMemory, type IdeaNotes, type IdeaRequest } from './ideas.ts';
import { fitsLevels, marksOf, pulseOf, TRIPLET_EIGHTH, type StatingTemplate } from './requirements.ts';
import { handNotes, tonalNumbers, tonalProblem, type TonalModel, type TonalNumbers } from './tonal.ts';

/** A rhythm cell read from music, or entered by hand for a ladder level (rule 14). */
type Cell = RhythmCell | HandCell;
/** AX-3 provisional: a cell entered by hand is drawn as often as one met in this many pieces. */
const HAND_CELL_PIECES = 3;
const piecesOf = (c: Cell): number => ('from' in c ? c.from.pieces : HAND_CELL_PIECES);
/**
 * AX-3 provisional (core_21 rule 35): inside a phrase a cell's chance grows with this power of the notes that sound in
 * it (one tied in counts too). By the pieces they were met in alone, long bare bars crowd the draw: 3.8 notes a bar
 * where the books have 4.9.
 */
const NOTES_POWER = 2;
/** How often a cell is drawn inside a phrase against the others; a phrase's last bar goes by `piecesOf` alone, so it still comes to rest on a long note. */
export const cellWeight = (c: Cell): number => piecesOf(c) * Math.max(1, c.lengths.filter((l) => !l.rest).length) ** NOTES_POWER;

/** The kinds of ladder a made pair is held to (the reading ladder in all its branches, core_22 rule 19); the ear ladder is asked by ear, never read from notes. */
export const MADE_LADDERS = ['reading', 'values', 'intervals', 'hands'] as const;

/**
 * AX-3 provisional: the company of a ladder when no student is known (program-difficulty 4.2): five
 * notes of the treble staff (C4 to G4, the first position; no other reading branch but those the asked one grows from), the quarter, half and whole notes, and the same note, a step and a skip; on the
 * hands ladder, the left hand holding a note under the tune (core_22 rule 18), the second hand of the first made pairs.
 */
export const DEFAULT_COMPANY: Readonly<Record<string, number>> = { 'reading-c4': 4, values: 3, intervals: 3, hands: 5 };

/** The student's levels as a made pair takes them: two hands from the first pair on (core_21 rule 9), so a hands level below the company's is not read. */
export const companyOf = (levels: Readonly<Record<string, number>>): Record<string, number> => ({ ...levels, hands: Math.max(DEFAULT_COMPANY['hands']!, levels['hands'] ?? 0) });

/** AX-3 provisional: a made phrase is played at this tempo. */
export const MADE_BPM = 72;

/** How hard a passage is for one who knows all in it. Swappable: today's estimator until phase 2 fits the load. */
export interface LoadScorer {
  readonly id: string;
  readonly fitted: boolean;
  load(chart: Chart): number;
}


/** Today's estimator, on the 1 to 100 points of d157. */
export const ESTIMATOR_SCORER: LoadScorer = { id: 'estimator', fitted: false, load: (chart) => difficultyOf(chart).points };

/** The repository a pair is made from: reflection's cells and figures, with the beat figures, forms and cadences. */
export interface MakingRepository extends TemplateRepository {
  /** Cells entered by hand for ladder levels no piece shows (rule 14). */
  readonly handCells?: readonly HandCell[];
  readonly beatFigures: readonly Figure[];
  readonly forms: readonly Form[];
  readonly cadences: readonly Cadence[];
}

export interface PoolRequest {
  /** The ladder whose level the pairs show (a reading branch, values, intervals or hands). */
  readonly ladder: string;
  readonly level: number;
  /** The student's levels on the other ladders; a ladder not given keeps `DEFAULT_COMPANY`. */
  readonly levels?: Readonly<Record<string, number>>;
  readonly count: number;
  readonly seed: string;
}

export interface PoolContext {
  readonly ladders: readonly Ladder[];
  readonly repo: MakingRepository;
  /** The level table and the style list, for the check every piece passes. */
  readonly levels: readonly LevelDefinition[];
  readonly styles: StyleList;
  /** A made pair never repeats eight notes of these (`referenceWindows` of the hand-written pieces). */
  readonly avoid?: ReadonlySet<string>;
  readonly scorer?: LoadScorer;
  /** Keep only pairs whose load is inside this band (program-difficulty 4.5). */
  readonly band?: { readonly low: number; readonly high: number };
  /** The phrases found in the books (core_21 rule 25): when `band` is not given, the band of their loads at the asked level and the levels the pair is made to (`raisedLevels`, `bandFor`), read with this scorer. */
  readonly found?: FoundLoads;
  /** The books' move counts and tails (rule 31, `content/bank/tonal-model.json`): a pair beyond the tails is refused, and every pair's surprise is read against it. */
  readonly tonal?: TonalModel;
  /** The signatures a pair may be written in, by their fifths (-7 to 7). Default `MADE_KEYS`; First sight gives the key asked (ft_1_49). */
  readonly keys?: readonly number[];
  /** The tempo written, in quarters a minute. Default `MADE_BPM`. */
  readonly bpm?: number;
  /** Draws tried per pair before giving up. Default 400. */
  readonly maxAttempts?: number;
  /**
   * Where neither `band` nor the books' found phrases give a band: hold the load inside the level by drawing
   * `SELF_BAND_DRAW` times the count and keeping the pairs nearest their median load (core_21 rule 27). Default on.
   */
  readonly selfBand?: boolean;
  /** What a character's voice likes beside its templates (rule 37); none draws as the books do. */
  readonly taste?: Taste;
  /** Where the pairs hold their own band: keep those nearest these loads, by `playedBy`, in place of their own median (rule 37). */
  readonly near?: ReadonlyMap<string, number>;
}

/**
 * A liking the templates' counts cannot hold (core_21 rule 37, ft_1_70): how often a key of each mode is drawn where the
 * levels read more than one, `weight` of the way from the usual share to the mode's own in `shares`; and which move from one degree of the scale to the
 * next it likes.
 */
export interface Taste {
  readonly modes: { readonly shares: Partial<Readonly<Record<ModeName, number>>>; readonly weight: number };
  /** The chance of each degree (1 the home note, at 0) after each other, and how strongly the motif's choice among tunes (rule 29) heeds it. */
  readonly moves: { readonly chances: readonly (readonly number[])[]; readonly weight: number };
  /** How many times likelier a phrase ends on a long note than in a plain draw; a phrase never ends on a short note off the beat (`settles`). */
  readonly rest: number;
}

/** What a made pair is made of (4.6 item 6): enough to make it again, or again with one argument changed. */
export interface Derivation {
  readonly seed: string;
  readonly attempt: number;
  readonly form: string;
  readonly meter: string;
  readonly key: string;
  readonly hand: 'RH' | 'LH';
  /** The levels it was made to: the company, the student's, the asked one, reading raised where the asked thing needs it. */
  readonly levels: Readonly<Record<string, number>>;
  /**
   * Per bar: its rhythm cell and the figures placed in it (a bar figure, or one per beat; none for a single note), and its
   * notes (a diatonic index per slot of the cell, null for a rest; the half steps away from the key's note; tied from the bar before), so it is made again (rule 30).
   */
  readonly bars: readonly DerivedBar[];
  readonly cadences: readonly [string, string];
  /** Its tune was made from an idea (rule 40); without it the chain drew it. */
  readonly idea?: true;
  /** How a second hand joins: `held-home` (the left hand holds the home note), `home-fifth` (it moves to the fifth under the question's last bar), or none. */
  readonly texture: TextureKind | null;
  /** The key by its signature, as the notes are placed in it. */
  readonly signature: { readonly fifths: number; readonly minor: boolean; readonly harmonic: boolean; readonly colour?: OldMode };
  /** A pair made again: the pair it was made from and the one argument changed (rule 30). */
  readonly remade?: { readonly from: string; readonly change: RemakeChange };
}

/** One bar of a derivation. */
export interface DerivedBar {
  readonly cell: string;
  readonly figures: readonly string[];
  readonly pitches: readonly (number | null)[];
  readonly alters?: readonly number[];
  readonly tiedIn?: boolean;
}

/** A made pair: the exchange takes `pair` and `chart` as it takes a pair of a learned piece. */
export interface MadePair {
  readonly id: string;
  readonly chart: Chart;
  readonly pair: Pair;
  readonly abc: string;
  /** Its meta file: a draft exercise, licence CC0, its seed named; with `abc`, a piece folder (ft_1_69 rule 7). */
  readonly meta: string;
  readonly profile: Profile;
  readonly load: { readonly scorer: string; readonly fitted: boolean; readonly value: number };
  /** Its melody's fit to a key and its surprise against the books (rule 31). */
  readonly tonal: TonalNumbers;
  readonly derivation: Derivation;
}

export interface PoolResult {
  readonly pairs: readonly MadePair[];
  /**
   * How the pairs' load is held inside the level (rule 27): by the band given, by the books' band (rule 25), by their own
   * (`selfBand`, drawn in full), or not at all (a thin level, or `selfBand: false` with no band).
   */
  readonly held: 'given' | 'books' | 'self' | 'none';
  /** Why draws were refused, most frequent first: what the repository lacks at this level. */
  readonly refused: readonly { reason: string; count: number }[];
}

/** A request the ladders cannot serve (an unknown ladder, the ear ladder, a level it does not have). */
export class PoolRequestError extends Error {
  override name = 'PoolRequestError';
}

const LETTERS = 'CDEFGAB';
/** A seed as it may stand in an id and in the ABC text. */
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
/**
 * AX-3 provisional: the major keys a pair may be made in, by their fifths. C is drawn three times
 * as often as each other; another key only where a note it alters is readable, and a pair in it must play one.
 */
export const MADE_KEYS: readonly number[] = [0, 1, -1, 2, -2];
const KEY_WEIGHT_C = 3;
/** The readable notes a key other than C needs; one brought in only to write a new note (rule 36) makes do with fewer. */
const KEY_NOTES = 5;
const WIDER_KEY_NOTES = 4;
/** The signature with the most sharps or flats. */
const MOST_FIFTHS = 7;
/** The 15 signatures, seven flats to seven sharps, by their major and their minor home note. */
const KEY_NAMES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR_NAMES = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
/**
 * AX-3 provisional (core_21 rule 18): the natural minor key on the same signature is drawn as often as a
 * major key other than C, where its home note and five notes are readable.
 */
const KEY_WEIGHT_MINOR = 1;
/** A key as a pair is made in it; `colour` where it is an old mode, `minor` then saying which third it has (rule 43). */
interface MadeKey { readonly fifths: number; readonly minor: boolean; readonly harmonic?: boolean; readonly colour?: OldMode | undefined }
const C_MAJOR: MadeKey = { fifths: 0, minor: false };
const chartKey = ({ fifths, minor, colour }: MadeKey): KeyName => ({ fifths, mode: minor ? 'minor' : 'major', ...(colour ? { colour } : {}) });
/** The letter of a key's home note (0 C ... 6 B). */
const homeLetter = (key: MadeKey) => LETTERS.indexOf(homeStep(chartKey(key)));
/** A key as a derivation keeps it. */
const signatureIn = ({ fifths, minor, harmonic = false, colour }: MadeKey): Derivation['signature'] => ({ fifths, minor, harmonic, ...(colour ? { colour } : {}) });
/** The degree on which the major of the same signature is at home: 1 in the major itself, 3 in the minor. */
const majorHome = (key: MadeKey) => ((homeLetter({ fifths: key.fifths, minor: false }) - homeLetter(key) + 7) % 7) + 1;
/** The degree whose chord is diminished: 7 in the major, 2 in the minor. */
const diminished = (key: MadeKey) => ((majorHome(key) + 5) % 7) + 1;
const keyName = (a: MadeKey) => (a.colour ? abcKey(a.fifths, a.minor ? 'minor' : 'major', a.colour) : a.minor ? `${MINOR_NAMES[a.fifths + 7]}m` : KEY_NAMES[a.fifths + 7]!);
/** The key as the derivation names it: "A harmonic minor", "D minor", "F major", "D dorian". */
const keyLabel = (a: MadeKey) =>
  a.colour ? `${keyName(a).slice(0, -3)} ${a.colour}` : a.minor ? `${MINOR_NAMES[a.fifths + 7]} ${a.harmonic ? 'harmonic ' : ''}minor` : `${KEY_NAMES[a.fifths + 7]} major`;
const SHARPS = 'FCGDAEB';
const FLATS = 'BEADGCF';
/** The alteration a major key's signature gives a letter: 1 sharp, -1 flat, 0 none. */
const alterIn = (letter: string, fifths: number) =>
  fifths > 0 && SHARPS.slice(0, fifths).includes(letter) ? 1 : fifths < 0 && FLATS.slice(0, -fifths).includes(letter) ? -1 : 0;
const letterOf = (d: number) => LETTERS[((d % 7) + 7) % 7]!;
const octaveOf = (d: number) => Math.floor(d / 7);
/** A diatonic index (octave * 7 + letter) spelled with an alteration, as content writes notes: "F#4", "Bb3". */
const spellWith = (d: number, alter: number) => `${letterOf(d)}${alter > 0 ? '#' : alter < 0 ? 'b' : ''}${octaveOf(d)}`;
/** A diatonic index spelled in a major key's signature. */
const spellIn = (d: number, fifths: number) => spellWith(d, alterIn(letterOf(d), fifths));
interface Allowed {
  hand: 'RH' | 'LH';
  /** The key, by its fifths. */
  fifths: number;
  /** The natural minor on that signature (home note a sixth above the major's). */
  minor: boolean;
  /** The minor with its raised seventh (rule 36). */
  harmonic: boolean;
  /** The old mode it is in, `minor` then saying which third it has (rule 43). */
  colour?: OldMode;
  /** No tune moves between the sixth and the raised seventh, three half steps written as one step (rule 36). */
  smooth?: boolean;
  /** The alteration the key gives a note: its signature's, and harmonic minor's raised seventh. */
  base(d: number): number;
  /** Readable notes on the hand's staff in this key, as diatonic indices (octave * 7 + letter). */
  notes: number[];
  steps: Set<number>;
  lengths: Set<number>;
  rests: Set<number>;
  /** The values ladder's marks the levels allow: tie, syncopation, triplet. */
  marks: Set<string>;
  /** The degree of the key's scale, 1 the home note. */
  degree(d: number): number;
  /** Whether the key's signature alters this note. */
  altered(d: number): boolean;
  /** Whether the levels hold everything a template states it adds (its requirement, core_21 rule 26). */
  fits(template: StatingTemplate): boolean;
}

function levelOf(ladders: readonly Ladder[], id: string): Ladder {
  const ladder = ladders.find((l) => l.id === id);
  if (!ladder) throw new PoolRequestError(`no ladder ${id}`);
  return ladder;
}

/** What the levels allow in a key, read from the ladders up to each level. */
function allowedAt(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH', { fifths, minor, harmonic = false, colour }: MadeKey = C_MAJOR): Allowed {
  const clef = hand === 'LH' ? 'bass' : 'treble';
  const readable = new Set<string>();
  for (const branch of readingBranches(ladders)) {
    for (const at of branch.levels) {
      if (at.level <= (levels[branch.id] ?? 0) && at.rule.kind === 'reading' && at.rule.clef === clef) for (const n of at.rule.notes ?? []) readable.add(n);
    }
  }
  const tonic = homeLetter({ fifths, minor, colour });
  // harmonic minor raises the seventh of the scale (rule 36)
  const raised = minor && harmonic ? (tonic + 6) % 7 : -1;
  const base = (d: number) => alterIn(letterOf(d), fifths) + ((((d % 7) + 7) % 7) === raised ? 1 : 0);
  const notes = Array.from({ length: 10 * 7 }, (_, d) => d).filter((d) => readable.has(spellWith(d, base(d))));
  const steps = new Set<number>();
  const lengths = new Set<number>();
  const rests = new Set<number>();
  const marks = new Set<string>();
  for (const ladder of ['values', 'intervals']) {
    for (const at of levelOf(ladders, ladder).levels) {
      if (at.level > (levels[ladder] ?? 0)) continue;
      const rule = at.rule;
      if (rule.kind === 'intervals') for (const s of rule.steps) steps.add(s);
      if (rule.kind === 'values') {
        for (const l of rule.notes ?? []) lengths.add(NOTE_TICKS[l]);
        for (const l of rule.rests ?? []) rests.add(NOTE_TICKS[l]);
        for (const m of rule.marks ?? []) marks.add(m);
      }
    }
  }
  return {
    hand, fifths, minor, harmonic: raised >= 0, ...(colour ? { colour } : {}), base, notes, steps, lengths, rests, marks,
    degree: (d) => (((d - tonic) % 7) + 7) % 7 + 1,
    altered: (d) => alterIn(letterOf(d), fifths) !== 0,
    fits: (template) => fitsLevels(template, ladders, levels),
  };
}

/**
 * The readable notes a tune can stay among: branches far apart on the staff leave gaps no allowed step crosses, so only the
 * notes joined by allowed steps to a new note count, or the largest such group where the level adds no note (rule 33).
 */
function inOnePlace(allowed: Allowed, fresh: NewThing): Allowed {
  const widest = Math.max(0, ...allowed.steps);
  const groups: number[][] = [];
  for (const d of allowed.notes) {
    const last = groups.at(-1);
    if (last && d - last.at(-1)! <= widest) last.push(d);
    else groups.push([d]);
  }
  const isNew = (d: number) => fresh.notes.has(spellWith(d, allowed.base(d)));
  const shown = groups.filter((g) => g.some(isNew));
  const [first = [], ...rest] = shown.length > 0 ? shown : groups;
  return { ...allowed, notes: rest.reduce((best, g) => (g.length > best.length ? g : best), first) };
}

/** The keys a pair may be made in at these levels: C, and each other whose altered notes are partly readable and holds a scale's home note. */
function keysAt(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH', fresh: NewThing, signatures: readonly number[], least = KEY_NOTES, colours: readonly OldMode[] = []): Allowed[] {
  const keys = signatures.flatMap((fifths) => [{ fifths, minor: false }, { fifths, minor: true }, ...colours.map((colour) => ({ fifths, minor: OLD_MODES[colour] === 'minor', colour }))].map((key) => inOnePlace(allowedAt(ladders, levels, hand, key), fresh))).filter(
    (a) => (a.fifths === 0 && !a.minor && !a.colour) || ((a.fifths === 0 || a.notes.some((d) => a.altered(d))) && a.notes.some((d) => a.degree(d) === 1) && a.notes.length >= least),
  );
  // a new note of the reading ladder is shown in a key that spells it
  return fresh.notes.size === 0 ? keys : keys.filter((a) => spells(a, fresh));
}

/** Whether the key writes one of the level's new notes. */
const spells = (a: Allowed, fresh: NewThing) => a.notes.some((d) => fresh.notes.has(spellWith(d, a.base(d))));

/** In a smooth harmonic minor the raised seventh is heard as altered, as the notes its signature alters are. */
const heardBy = ({ altered, degree }: Pick<Allowed, 'altered' | 'degree'>) => (d: number) => altered(d) || degree(d) === 7;

/**
 * The keys for a new note none of `MADE_KEYS` writes (G#, D#, A#, A flat, D flat, G flat): those with the fewest sharps or
 * flats that do, by their signature or, where the new note is that, as a minor's raised seventh (rule 36).
 */
function widerKeysAt(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH', fresh: NewThing): Allowed[] {
  for (let far = 0; far <= MOST_FIFTHS; far++) {
    const signatures = far === 0 ? [0] : [far, -far];
    const harmonic = signatures
      .map((fifths) => allowedAt(ladders, levels, hand, { fifths, minor: true, harmonic: true }))
      // the raised seventh is what the signature is heard by, where no note it alters is readable
      .map((a) => inOnePlace({ ...a, smooth: true, altered: heardBy(a) }, fresh))
      .filter((a) => a.notes.length >= WIDER_KEY_NOTES && a.notes.some((d) => a.degree(d) === 1) && a.notes.some((d) => a.degree(d) === 7 && fresh.notes.has(spellWith(d, a.base(d)))));
    const keys = [...keysAt(ladders, levels, hand, fresh, signatures, WIDER_KEY_NOTES), ...harmonic];
    if (keys.length > 0) return keys;
  }
  return [];
}

/** The hand a level is shown in: the staff a reading level's new notes are on, else the left where the student given reads the bass staff only. */
function handFor(ladders: readonly Ladder[], request: PoolRequest): 'RH' | 'LH' {
  if (handsThingOf(ladders, request) === 'left hand') return 'LH';
  const level = levelOf(ladders, request.ladder).levels.find((l) => l.level === request.level);
  if (level?.rule.kind === 'reading' && !level.rule.bothStaves) return level.rule.clef === 'bass' ? 'LH' : 'RH';
  if (!readingGiven(request, ladders)) return 'RH';
  const { treble, bass } = readingAllowed(readingBranches(ladders), request.levels ?? {});
  return treble.size === 0 && bass.size > 0 ? 'LH' : 'RH';
}

/** Whether two notes the hand reads stand as far apart as a step an intervals level adds; true at a level of another ladder. */
function holdsStep(context: PoolContext, levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH', fresh: NewThing): boolean {
  if (fresh.steps.size === 0) return true;
  return keysAt(context.ladders, levels, hand, fresh, context.keys ?? MADE_KEYS, KEY_NOTES, coloursOf(context.taste)).some(({ notes }) => notes.some((d) => [...fresh.steps].some((s) => notes.includes(d + s))));
}

/** The thing a hands level asks (core_22 rule 18), or null for another ladder. */
function handsThingOf(ladders: readonly Ladder[], request: PoolRequest): HandsThing | null {
  const rule = levelOf(ladders, request.ladder).levels.find((l) => l.level === request.level)?.rule;
  return rule?.kind === 'hands' ? rule.things[0]! : null;
}

/** The texture a hands level is shown by, or null where it asks one hand alone (rule 28). */
function forcedTexture(ladders: readonly Ladder[], request: PoolRequest): TextureKind | null {
  const thing = handsThingOf(ladders, request);
  return thing === null ? null : (SHOWS[thing] ?? null);
}

/**
 * What a hands level asks of a pair (rule 28): one hand alone (`oneHand`, no second hand drawn), or the texture that holds
 * its thing (`forced`); `never` says why no draw can serve the request (the student's levels
 * leave out the hand or the staff it needs), `noTexture` why one draw got no second hand.
 */
function handsPlan(ladders: readonly Ladder[], request: PoolRequest, levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH'): { forced: TextureKind | null; oneHand: boolean; never: string | null; noTexture: string } {
  const asked = handsThingOf(ladders, request);
  const forced = forcedTexture(ladders, request);
  const oneHand = asked === 'right hand' || asked === 'left hand';
  const neverServed = () => {
    const hands = ladders.find((l) => l.kind === 'hands');
    if (hands && hand === 'LH' && (levelsByThing(hands).get('left hand') ?? 0) > (levels[hands.id] ?? 0)) return 'the hands level plays no left hand';
    const reads = allowedAt(ladders, levels, 'RH');
    if ((asked === 'hands two rhythms' || asked === 'two voices') && !reads.lengths.has(NOTE_TICKS.half)) return 'the note values read hold no note while the other hand plays';
    if (asked === 'two voices' && !reads.steps.has(3)) return 'the steps read are too narrow for a second voice over a held note';
    if (forced && !readingAllowed(readingBranches(ladders), levels).bothStaves) return 'the reading level reads one staff at a time';
    return null;
  };
  return {
    forced,
    oneHand,
    never: neverServed(),
    noTexture: forced ? `the left hand cannot play ${forced} under this tune` : 'no home note to hold in the left hand',
  };
}

/** The hand a request is made in, and what its hands level asks (`handsPlan`): a step the treble notes read are too few to hold goes to the left hand where its notes hold it, and is refused where neither hand's do (rule 34). */
function planFor(request: PoolRequest, context: PoolContext, levels: Readonly<Record<string, number>>, fresh: NewThing): { hand: 'RH' | 'LH' } & ReturnType<typeof handsPlan> {
  const own = handFor(context.ladders, request), holds = (side: 'RH' | 'LH') => holdsStep(context, levels, side, fresh);
  const hand = !holds(own) && holds('LH') ? 'LH' : own;
  const plan = handsPlan(context.ladders, request, levels, hand);
  return { hand, ...plan, never: plan.never ?? (holds(hand) ? null : 'the notes read hold no step that wide') };
}

/** Whether the request gives the student's level on any reading branch: then the branches it leaves out are not read. */
const readingGiven = (request: PoolRequest, ladders: readonly Ladder[]) => readingBranches(ladders).some((l) => request.levels?.[l.id] !== undefined);

/**
 * The levels a pair at this request is made to: the company, the student's levels, the asked one, and every reading branch
 * (0 where it is not read). Where the student's reading is not given, the branches the asked one grows from are read.
 */
export function levelsFor(request: PoolRequest, ladders: readonly Ladder[]): Record<string, number> {
  const branches = readingBranches(ladders);
  const none = Object.fromEntries(branches.map((l) => [l.id, 0]));
  const given = readingGiven(request, ladders);
  const company = given ? Object.fromEntries(Object.entries(DEFAULT_COMPANY).filter(([id]) => !(id in none))) : DEFAULT_COMPANY;
  const levels: Record<string, number> = { ...none, ...company };
  if (!given) raiseTo(levels, branches.find((l) => l.id === request.ladder)?.branch?.after ?? {});
  return { ...levels, ...(request.levels ?? {}), [request.ladder]: request.level };
}

/** Raises each level named to at least the one given. */
function raiseTo(levels: Record<string, number>, to: Readonly<Record<string, number>>): void {
  for (const [id, level] of Object.entries(to)) levels[id] = Math.max(levels[id] ?? 0, level);
}

export interface Slot {
  ticks: number;
  rest: boolean;
  tick: number;
  /** Tied to the next slot. */
  tie: boolean;
  /** Tied from the slot before: it sounds on, at the same pitch, and takes no pitch of its own. */
  tiedFrom: boolean;
}

/** The cells of a meter whose stated values the levels hold. */
function cellsFor(repo: MakingRepository, allowed: Allowed, meter: string): Cell[] {
  // the writer sets no rest inside a triplet
  const writable = (c: Cell) => c.lengths.every((l) => !(l.rest && l.ticks === TRIPLET_EIGHTH));
  return [...repo.cells, ...(repo.handCells ?? [])].filter((c) => `${c.meter.num}-${c.meter.den}` === meter && writable(c) && allowed.fits(c));
}

const slotsOf = (cell: Cell): Slot[] => {
  let tick = 0;
  return cell.lengths.map((l, i) => {
    const slot = { ticks: l.ticks, rest: l.rest, tick, tie: l.tie === true, tiedFrom: cell.lengths[i - 1]?.tie === true };
    tick += l.ticks;
    return slot;
  });
};

/** A phrase's last bar ends on a note of two pulses or more with no rest; a bar inside a phrase ends on neither (no cut). */
function endsLong(cell: Cell): boolean {
  const last = cell.lengths.at(-1)!;
  return !last.rest && last.ticks >= 2 * pulseOf(cell.meter) && cell.lengths.every((l) => !l.rest);
}
/** Whether a bar's last note can end a song: it starts on a beat and lasts one or more (rule 37). */
function settles(cell: Pick<Cell, 'meter' | 'lengths'>): boolean {
  const last = cell.lengths.at(-1)!;
  const pulse = pulseOf(cell.meter);
  const starts = cell.lengths.slice(0, -1).reduce((sum, l) => sum + l.ticks, 0);
  return !last.rest && last.ticks >= pulse && starts % pulse === 0;
}
function flowsOn(cell: Cell): boolean {
  const last = cell.lengths.at(-1)!;
  const long = last.ticks >= 2 * pulseOf(cell.meter);
  return !last.rest && !long;
}

export interface PlacedBar {
  cell: Cell;
  /** Diatonic index per slot; null for a rest. */
  pitches: (number | null)[];
  /** Half steps per slot away from the key's note of that letter (rule 30); none or 0 for the key's own. */
  alters?: number[];
  figures: string[];
  /** The bar's first note is tied from the last of the bar before (rule 16). */
  tiedIn?: boolean;
}

/** Whether a cell's last note is tied into the next bar. */
const endsTied = (cell: Cell) => cell.lengths.at(-1)!.tie === true;
/** The slots of a placed bar, its first tied from the bar before where it is. */
const placedSlots = (bar: { cell: Cell; tiedIn?: boolean }) => slotsOf(bar.cell).map((s, i) => (i === 0 && bar.tiedIn ? { ...s, tiedFrom: true } : s));


/**
 * What a leap (a fourth or more) allows next (core_21 rule 10, loosened by rule 29 to what the books do): any move but
 * another leap the same way, which the books' phrases take after one leap in ten. `move` is the leap, `next` the move after it.
 */
export const leapGoesOn = (move: number, next: number) => Math.abs(move) < 3 || !(Math.abs(next) >= 3 && Math.sign(next) === Math.sign(move));

/** The tune checks of 4.6 item 5: no leap followed by another the same way (`leapGoesOn`), no note four times in a row. */
export function tuneProblems(notes: readonly number[]): string | null {
  for (let i = 1; i < notes.length; i++) {
    const move = notes[i]! - notes[i - 1]!;
    if (i + 1 < notes.length && !leapGoesOn(move, notes[i + 1]! - notes[i]!)) return 'a leap followed by another the same way';
    if (i >= 3 && notes[i] === notes[i - 1] && notes[i] === notes[i - 2] && notes[i] === notes[i - 3]) return 'a note four times in a row';
  }
  return null;
}

/**
 * Whether a tune stands still: two bars in a row that each sound one note or none (the by-ear board refused such pairs;
 * AX-3 provisional, core_21 rule 15). `perBar` counts the sounding notes of each bar.
 */
export function standsStill(perBar: readonly number[]): boolean {
  return perBar.some((n, i) => i > 0 && n <= 1 && perBar[i - 1]! <= 1);
}

/** AX-3 provisional (core_21 rule 19): the share of bars that may hold one pitch only. */
export const ONE_PITCH_BAR_SHARE = 1 / 4;
/** AX-3 provisional (core_21 rule 23): the share of bars that may not all keep to the same two notes. */
export const SAME_TWO_SHARE = 3 / 4;
/** AX-3 provisional (core_21 rule 23): below this many readable notes a level is too narrow for the same-two rule. */
export const SAME_TWO_READABLE = 4;
/** AX-3 provisional (core_21 rule 29): the share of bars that may play the bar before again, one in a pair of eight bars (the books' phrases: one pair in fifteen holds one or more). */
export const PLAYED_TWICE_SHARE = 1 / 8;
/** AX-3 provisional (core_21 rule 19): the different notes a pair of four bars plays at least, and one of eight. */
export const MIN_PITCHES: Readonly<Record<number, number>> = { 4: 4, 8: 5 };

/**
 * What makes a tune dull (core_21 rule 19, from the reviews of the second and third by-ear boards): more bars on one
 * pitch than `ONE_PITCH_BAR_SHARE`, more than half the bars on one pitch or rocking on two, more bars playing the bar before again than `PLAYED_TWICE_SHARE`, or fewer different notes
 * than `MIN_PITCHES` where that many are readable. `bars` holds each bar's sounding pitches.
 */
export function dullProblem(bars: readonly (readonly number[])[], readable: number): string | null {
  const onePitch = bars.filter((b) => new Set(b).size <= 1).length;
  if (onePitch > Math.floor(bars.length * ONE_PITCH_BAR_SHARE)) return 'too many bars on one pitch';
  // a bar of three notes or more on two pitches rocks back and forth; with the bars on one pitch, at most half the tune
  const rocking = bars.filter((b) => b.length >= 3 && new Set(b).size === 2).length;
  if (onePitch + rocking > bars.length / 2) return 'a tune that rocks on two notes';
  // bars that keep to the same two notes, however few a bar holds (rule 23, from the fifth board)
  const pairsOf = bars.filter((b) => new Set(b).size === 2).map((b) => [...new Set(b)].sort((x, y) => x - y).join());
  const within = (b: readonly number[], pair: string) => b.length > 0 && b.every((n) => pair.split(',').includes(String(n)));
  if (readable >= SAME_TWO_READABLE && pairsOf.some((pair) => bars.filter((b) => within(b, pair)).length >= Math.ceil(bars.length * SAME_TWO_SHARE))) return 'a tune that rocks on two notes';
  // one pitch that ends a bar, fills the next and opens the third (rule 23, from the fifth board)
  if (bars.some((b, i) => i > 0 && i + 1 < bars.length && b.length > 0 && new Set(b).size === 1 && bars[i - 1]!.at(-1) === b[0] && bars[i + 1]![0] === b[0])) return 'one note held across three bars';
  if (bars.filter((b, i) => i > 0 && b.length > 0 && b.join() === bars[i - 1]!.join()).length > Math.floor(bars.length * PLAYED_TWICE_SHARE)) return 'a bar played twice in a row';
  // three bars in a row on the same two notes, or a bar rocking on two played twice (2.5 % and 0.9 % of the books' phrases)
  if (readable >= SAME_TWO_READABLE && bars.some((_, i) => i + 3 <= bars.length && bars.slice(i, i + 3).every((b) => b.length > 0) && new Set(bars.slice(i, i + 3).flat()).size <= 2)) return 'a tune that rocks on two notes';
  if (bars.some((b, i) => i > 0 && b.length >= 3 && new Set(b).size === 2 && b.join() === bars[i - 1]!.join())) return 'a tune that rocks on two notes';
  const want = Math.min(MIN_PITCHES[bars.length] ?? MIN_PITCHES[4]!, readable);
  if (new Set(bars.flat()).size < want) return 'too few different notes';
  return null;
}

const VALUE_ABC = (ticks: number) => {
  // a triplet's eighth is written as an eighth under (3
  const sixteenths = ticks === TRIPLET_EIGHTH ? 2 : ticks / 120;
  return sixteenths === 1 ? '' : String(sixteenths);
};

/** How the second hand joins (core_21 rules 9, 17, 20, 21 and 28), each stating what it adds on the hands ladder. */
export const TEXTURE_KINDS = ['hands-by-turns', 'unison', 'held-home', 'home-fifth', 'moving-bass', 'open-fifth', 'two-of-chord', 'broken-fifth', 'broken-chord', 'chords', 'bass-and-chord', 'full-chords', 'bass-and-voice'] as const;
export type TextureKind = (typeof TEXTURE_KINDS)[number];

/**
 * What each texture adds on the hands ladder (core_22 rule 18), so its level there is the highest of them (rule 28). AX-3
 * provisional: textures are code; d358 has them as content (IDEA in core_21).
 */
export const TEXTURE_HANDS: Readonly<Record<TextureKind, readonly HandsThing[]>> = {
  'hands-by-turns': ['left hand', 'hands by turns'],
  unison: ['left hand', 'hands parallel'],
  'held-home': ['left hand', 'hands parallel', 'hands over held'],
  'home-fifth': ['left hand', 'hands parallel', 'hands over held'],
  'moving-bass': ['left hand', 'hands parallel', 'hands over held'],
  'open-fifth': ['left hand', 'hands parallel', 'hands over held', 'two at once'],
  'two-of-chord': ['left hand', 'hands parallel', 'hands over held', 'two at once'],
  'broken-fifth': ['left hand', 'hands parallel', 'hands over held', 'hands contrary'],
  'broken-chord': ['left hand', 'hands parallel', 'hands over held', 'hands contrary'],
  chords: ['left hand', 'hands parallel', 'hands over held', 'three at once'],
  'bass-and-chord': ['left hand', 'hands parallel', 'hands over held', 'hands contrary', 'two at once', 'hands two rhythms'],
  'full-chords': ['left hand', 'hands parallel', 'hands over held', 'three at once', 'four at once'],
  'bass-and-voice': ['left hand', 'hands parallel', 'hands over held', 'hands contrary', 'two voices'],
};
/** The textures before the hands ladder: where the ladders hold no hands ladder, these are drawn as before. */
const FIRST_TEXTURES: readonly TextureKind[] = ['hands-by-turns', 'held-home', 'home-fifth', 'broken-fifth'];

/** The textures the hands level allows: each whose things are all at or below it. */
export function texturesAllowed(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>): Set<TextureKind> {
  const hands = ladders.find((l) => l.kind === 'hands');
  if (!hands) return new Set(FIRST_TEXTURES);
  const at = levelsByThing(hands);
  return new Set(TEXTURE_KINDS.filter((kind) => TEXTURE_HANDS[kind].every((thing) => (at.get(thing) ?? Infinity) <= (levels[hands.id] ?? 0))));
}

/** The textures of the last hands levels, whose chords all fit and lead home. */
const WHOLE_CHORDS: readonly TextureKind[] = ['bass-and-chord', 'full-chords', 'bass-and-voice'];

/** The texture that shows a thing of the hands ladder, where one does; `right hand` and `left hand` are one hand alone. */
const SHOWS: Readonly<Partial<Record<HandsThing, TextureKind>>> = {
  'hands by turns': 'hands-by-turns',
  'hands parallel': 'unison',
  'hands over held': 'held-home',
  'two at once': 'open-fifth',
  'hands contrary': 'broken-fifth',
  'three at once': 'chords',
  'hands two rhythms': 'bass-and-chord',
  'four at once': 'full-chords',
  'two voices': 'bass-and-voice',
};

/**
 * The left hand under the tune. `held-home` holds the home note under every bar, each bar filled with the longest allowed
 * lengths; `home-fifth` moves to the fifth under the question's last bar, so the question ends open; `broken-fifth` plays
 * the home note and the fifth above it by turns on every beat and holds the home note under the last bar (rule 20);
 * `open-fifth` holds the home note and its fifth together, and the fifth's own fifth under an open question; `chords`
 * holds a chord of three notes under each bar. `moving-bass` holds one note of the bar's chord, `two-of-chord` two, and
 * `broken-chord` plays its notes one a beat; `bass-and-chord` strikes the chord's lowest note and then the others together,
 * `full-chords` holds four notes, `bass-and-voice` holds the lowest under a second voice; these six and `chords` go where the
 * tune goes (rule 41).
 */
export interface HeldTexture {
  readonly kind: TextureKind;
  /** The left hand's notes in each bar: diatonic indices sounding together and a length in ticks. */
  readonly bars: readonly (readonly Stroke[])[];
  /** A second voice over them in each bar, none in a bar left empty. */
  readonly voice?: readonly (readonly Stroke[])[];
}
/** Notes struck together, or a rest where there are none. */
interface Stroke {
  readonly notes: readonly number[];
  readonly ticks: number;
}

/** How the second hand joins a drawn pair: under the tune (`held`), by turns from bar `turnAt`, an octave under it (`unison`), or not. */
interface Hands {
  readonly kind: TextureKind | null;
  readonly held: HeldTexture | null;
  readonly turnAt: number;
}
const ONE_HAND: Hands = { kind: null, held: null, turnAt: -1 };

/** Whether the hands take turns: the right hand asks the question, the left hand answers an octave lower (rule 21). */
export const HANDS_TURN_SHARE = 1 / 4;

function abcOf(bars: readonly PlacedBar[], meter: { num: number; den: number }, hand: 'RH' | 'LH', id: string, key: MadeKey & { base?: (d: number) => number }, hands: Hands = ONE_HAND, bpm: number = MADE_BPM): string {
  const { held, turnAt } = hands;
  const pitch = (p: number) => abcPitch(letterOf(p) as Step, octaveOf(p));
  const rest = `z${VALUE_ABC((1920 * meter.num) / meter.den)}`;
  const write = (b: PlacedBar, shift: number) => {
    // a note outside the key writes its accidental, which holds for its pitch to the bar line; a note tied in keeps its own
    const written = new Map<number, number>();
    return placedSlots(b)
      .map((s, i, all) => {
        const p = b.pitches[i];
        const triplet = s.ticks === TRIPLET_EIGHTH && all.slice(0, i).filter((x) => x.ticks === TRIPLET_EIGHTH).length % 3 === 0 ? '(3' : '';
        let sign = '';
        if (p !== null && p !== undefined) {
          const total = (key.base?.(p + shift) ?? alterIn(letterOf(p), key.fifths)) + (b.alters?.[i] ?? 0);
          const now = written.get(p + shift) ?? alterIn(letterOf(p), key.fifths);
          if (total !== now && !s.tiedFrom) sign = total > 0 ? '^' : total < 0 ? '_' : '=';
          written.set(p + shift, total);
        }
        return triplet + sign + (p === null || p === undefined ? 'z' : pitch(p + shift)) + VALUE_ABC(s.ticks) + (s.tie ? '-' : '');
      })
      .join(' ');
  };
  const head = `X:1\nT:${id}\nM:${meter.num}/${meter.den}\nL:1/16\nQ:1/4=${bpm}\nK:${keyName(key)}\n`;
  if (turnAt >= 0) {
    const right = bars.map((b, i) => (i < turnAt ? write(b, 0) : rest)).join(' | ');
    const left = bars.map((b, i) => (i < turnAt ? rest : write(b, -7))).join(' | ');
    return `${head}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${right} |]\nV:LH\n${left} |]\n`;
  }
  const body = bars.map((b) => write(b, 0)).join(' | ');
  if (hands.kind === 'unison') {
    const left = bars.map((b) => write(b, -7)).join(' | ');
    return `${head}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${body} |]\nV:LH\n${left} |]\n`;
  }
  if (held) {
    // a held note the key's scale raises writes its accidental, as the tune's do
    const signed = (p: number) => {
      const by = (key.base?.(p) ?? alterIn(letterOf(p), key.fifths)) - alterIn(letterOf(p), key.fifths);
      return (by === 0 ? '' : ['_', '=', '^'][alterIn(letterOf(p), key.fifths) + by + 1]!) + pitch(p);
    };
    const sound = (notes: readonly number[]) => (notes.length === 0 ? 'z' : notes.length === 1 ? signed(notes[0]!) : `[${notes.map(signed).join('')}]`);
    const line = (bar: readonly Stroke[]) => bar.map((n) => sound(n.notes) + VALUE_ABC(n.ticks)).join(' ');
    const left = held.bars.map((bar, b) => (held.voice?.[b]?.length ? `${line(held.voice[b])} & ${line(bar)}` : line(bar))).join(' | ');
    return `${head}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${body} |]\nV:LH\n${left} |]\n`;
  }
  const voice = hand === 'LH' ? 'V:LH clef=bass\n' : '';
  return `${head}${voice}${body} |]\n`;
}

/** The longest allowed lengths that fill a bar, longest first; null where none do. */
function fillBar(barTicks: number, allowed: Allowed): number[] | null {
  const lengths = [...allowed.lengths].sort((a, b) => b - a);
  const out: number[] = [];
  let left = barTicks;
  while (left > 0) {
    const next = lengths.find((l) => l <= left);
    if (next === undefined) return null;
    out.push(next);
    left -= next;
  }
  return out;
}

/** AX-3 provisional: the share of pairs with a held left hand where both staves are readable and not asked. */
export const TWO_HANDS_SHARE = 1 / 3;
/** The held note sits at or below G3 where it can (diatonic index of G3). */
export const HELD_TOP = 3 * 7 + 4;

/** AX-3 provisional: the share of two-hand pairs whose left hand moves to the fifth where it can. */
export const HOME_FIFTH_SHARE = 1 / 2;
/** The question's last notes a fifth in the bass sounds well under: the second, fifth and seventh of the scale. */
const OVER_FIFTH = new Set([2, 5, 7]);

/** AX-3 provisional: the share of two-hand pairs in 2/4, 3/4 or 4/4 whose left hand breaks the fifth where it can. */
export const BROKEN_FIFTH_SHARE = 1 / 3;

/** AX-3 provisional: the share of two-hand pairs whose left hand doubles the tune an octave lower, where it can. */
export const UNISON_SHARE = 1 / 4;
/** AX-3 provisional: the share of two-hand pairs whose left hand holds notes together, where the hands level allows. */
export const CHORD_SHARE = 1 / 3;

/** AX-3 provisional: the share of two-hand pairs whose left hand follows the tune's chords, where it can (rule 41). */
export const FOLLOWS_SHARE = 9 / 10;
/** AX-3 provisional: draws refused in a row before a tune whose chords the left hand cannot follow gets a held or broken fifth after all. */
const FOLLOW_MISSES = 12;
/** The same where notes are to be held together, whose fit is stricter. */
const TOGETHER_MISSES = 36;
const missesOf = (focus: { readonly together: boolean | null }, forced: TextureKind | null) => (forced === 'open-fifth' || focus.together ? TOGETHER_MISSES : FOLLOW_MISSES);

/** The textures that follow the tune's chords (rule 41). */
type Following = 'moving-bass' | 'two-of-chord' | 'broken-chord' | 'chords' | 'bass-and-chord' | 'full-chords' | 'bass-and-voice';
/** The one that may stand in for each older texture a hands level asks. */
const FOLLOWS: Readonly<Partial<Record<TextureKind, Following>>> = {
  'held-home': 'moving-bass', 'open-fifth': 'two-of-chord', 'broken-fifth': 'broken-chord',
  'moving-bass': 'moving-bass', 'two-of-chord': 'two-of-chord', 'broken-chord': 'broken-chord', chords: 'chords',
  'bass-and-chord': 'bass-and-chord', 'full-chords': 'full-chords', 'bass-and-voice': 'bass-and-voice',
};

/** The texture that follows the tune's chords (rule 41) a pair is to have, or null for one of the others: `only` asks for a texture, which a hands level (not `exact`) lets a following one stand in for; a chord is broken only in bars of `quarters`; `together` asks notes held together. */
function followingKind(random: Random, quarters: boolean, kinds: ReadonlySet<TextureKind>, only: TextureKind | null, exact: boolean, together: boolean): Following | null {
  if (only !== null) {
    const kind = FOLLOWS[only] ?? null;
    if (kind === only) return kind;
    return kind && !exact && kinds.has(kind) && (quarters || kind !== 'broken-chord') && random.chance(FOLLOWS_SHARE) ? kind : null;
  }
  const one = (of: readonly Following[]) => { const may = of.filter((k) => kinds.has(k)); return may.length > 1 ? random.pick(may) : may[0]!; };
  const kind = together ? one(kinds.has('chords') ? ['chords', 'full-chords'] : ['two-of-chord'])
    : quarters && kinds.has('broken-chord') && random.chance(BROKEN_FIFTH_SHARE) ? one(['broken-chord', 'bass-and-chord', 'bass-and-voice']) : 'moving-bass';
  return kinds.has(kind) && random.chance(FOLLOWS_SHARE) ? kind : null;
}

/** The left hand that follows the tune's chords, what it holds or plays in each bar; null where it cannot. */
function followingTexture(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, kind: Following, contrary: boolean): HeldTexture | null {
  const lengths = fillBar((1920 * drawn.meter.num) / drawn.meter.den, allowed);
  if (!lengths) return null;
  const holding = (notes: readonly number[]) => lengths.map((ticks) => ({ notes, ticks }));
  if (kind === 'bass-and-voice') { const two = bassAndVoice(ladders, levels, allowed, drawn, holding); return two && { kind, ...two }; }
  const bars = kind === 'moving-bass' ? movingBass(ladders, levels, allowed, drawn, contrary)?.map((n) => holding([n]))
    : kind === 'broken-chord' ? brokenChords(ladders, levels, allowed, drawn, holding)
      : kind === 'bass-and-chord' ? bassAndChord(ladders, levels, allowed, drawn, holding)
        : chordsUnder(ladders, levels, allowed, drawn, kind === 'chords' ? voicingsOf : kind === 'full-chords' ? fullOf : twoOf)?.map(holding);
  return bars ? { kind, bars } : null;
}

/** The texture under the tune for a drawn pair, of those allowed (`only` forces one); null where none can be made. */
function heldTextureOf(random: Random, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, kinds: ReadonlySet<TextureKind>, only: TextureKind | null): HeldTexture | null {
  const may = (kind: TextureKind, share: number) => (only === null ? kinds.has(kind) && random.chance(share) : only === kind);
  const home = heldNote(ladders, levels, allowed);
  const lengths = fillBar((1920 * drawn.meter.num) / drawn.meter.den, allowed);
  if (home === null || !lengths) return null;
  const holding = (notes: readonly number[]) => lengths.map((ticks) => ({ notes, ticks }));
  const above = fifthFrom(ladders, levels, allowed, home, (d) => d > home);
  if (above !== null && drawn.meter.den === 4 && allowed.lengths.has(PPQ) && may('broken-fifth', BROKEN_FIFTH_SHARE)) {
    const broken = Array.from({ length: drawn.meter.num }, (_, beat) => ({ notes: [beat % 2 === 0 ? home : above], ticks: PPQ }));
    return { kind: 'broken-fifth', bars: drawn.bars.map((_, b) => (b === drawn.bars.length - 1 ? holding([home]) : broken)) };
  }
  if (only === 'broken-fifth') return null;
  // a texture asked by name is that one only (a remake asks one with the hands ladder open, rule 30)
  if (may('open-fifth', CHORD_SHARE)) {
    const bars = openFifths(ladders, levels, allowed, drawn, home);
    if (bars) return { kind: 'open-fifth', bars: bars.map(holding) };
    if (only !== null) return null;
  }
  if (only !== null && only !== 'held-home' && only !== 'home-fifth') return null;
  if (only === null && !kinds.has('held-home')) return null;
  const notes = drawn.bars.map(() => home);
  const fifth = fifthFrom(ladders, levels, allowed, home);
  const questionEnd = lastNoteOf(drawn.bars[drawn.form.bars - 1]!);
  if (fifth !== null && questionEnd !== null && OVER_FIFTH.has(allowed.degree(questionEnd)) && (random.chance(HOME_FIFTH_SHARE) || only === 'home-fifth')) {
    notes[drawn.form.bars - 1] = fifth;
    return { kind: 'home-fifth', bars: notes.map((n) => holding([n])) };
  }
  return { kind: 'held-home', bars: notes.map((n) => holding([n])) };
}

/**
 * The home note and its fifth held together under each bar, and the fifth with the second above it (the open fifth on the
 * fifth, or the fourth below it) under the question's last bar, which must end open on the second, fifth or seventh;
 * null where the bass staff cannot read them or a long note of the tune grinds against them (rule 28, board g3).
 */
function openFifths(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, home: number): (readonly number[])[] | null {
  const left = new Set(allowedAt(ladders, levels, 'LH', allowed).notes);
  const questionEnd = lastNoteOf(drawn.bars[drawn.form.bars - 1]!);
  const open = [[home + 4, home + 8], [home - 3, home + 1], [home + 1, home + 4]].find((pair) => pair.every((d) => left.has(d)));
  if (!left.has(home + 4) || !open || questionEnd === null || !OVER_FIFTH.has(allowed.degree(questionEnd))) return null;
  const bars: (readonly number[])[] = drawn.bars.map((_, i) => (i === drawn.form.bars - 1 ? open : [home, home + 4]));
  return bars.some((notes, i) => grinds(drawn.bars[i]!, notes, allowed)) ? null : bars;
}

/** AX-3 provisional (board g3): a note of the tune this long, in bars, must not lie a half or whole step from a note the left hand holds, in any octave. */
export const GRIND_SHARE = 1 / 2;

/** Whether a long note of the bar's tune lies a second, or a second plus octaves, from a note the left hand holds under it. */
function grinds(bar: PlacedBar, held: readonly number[], allowed: Allowed): boolean {
  const slots = placedSlots(bar);
  const total = slots.reduce((sum, slot) => sum + slot.ticks, 0);
  const classes = held.map((d) => semitoneIn(d, allowed) % 12);
  return bar.pitches.some((p, i) => {
    if (p === null || p === undefined || slots[i]!.ticks < total * GRIND_SHARE) return false;
    const pc = semitoneIn(p, allowed) % 12;
    return classes.some((c) => [1, 2].includes(Math.min((pc - c + 12) % 12, (c - pc + 12) % 12)));
  });
}

/** The highest note of a chord in the left hand: B3, a step above where a held note sits (`HELD_TOP`). */
const CHORD_TOP = HELD_TOP + 2;
/** The same for four notes, which reach an octave: C4. */
const FOUR_TOP = HELD_TOP + 3;
/** AX-3 provisional: what a chord of three costs among chords of four. */
const THREE_OF_FOUR = 1.5;
/** AX-3 provisional: a chord is put under a bar only where its notes are at least this share of the bar's tune, its first and strong notes weighing most. */
export const CHORD_FIT = 1 / 2;
/** AX-3 provisional: the same where notes are held together, which rub on every note outside them; what each share of the bar outside costs there; and how much dearer another chord than the fifth's is before the end. */
export const HELD_CHORD_FIT = 5 / 8;
const HELD_OUT = 3;
const HELD_LEADS = 2;
/** The same where the left hand plays a whole chord of four or takes one apart: no other chord stands there, for with nothing leading home the readers heard no end. */
const ONLY_FIFTH = Infinity;

/** The chord on a degree in close position from each of its notes upwards, where the bass staff reads it. */
function voicingsOf(left: Allowed, root: number): number[][] {
  const readable = new Set(left.notes);
  const from = (d: number) => (((left.degree(d) - root) % 7) + 7) % 7;
  // the next note of the chord is a third above, or a fourth above its fifth
  const up = (d: number) => d + (from(d) === 4 ? 3 : 2);
  return left.notes
    .filter((d) => [0, 2, 4].includes(from(d)))
    .map((d) => [d, up(d), up(up(d))])
    .filter((v) => v.every((d) => readable.has(d)) && v[2]! <= CHORD_TOP);
}

/** Two notes of the chord on a degree, its root among them, no more than an octave apart. */
function twoOf(left: Allowed, root: number): number[][] {
  const inChord = left.notes.filter((d) => d <= CHORD_TOP && [0, 2, 4].includes((((left.degree(d) - root) % 7) + 7) % 7));
  return inChord
    .flatMap((a) => inChord.filter((b) => b > a && b - a < 7).map((b) => [a, b]))
    .filter((v) => v.some((d) => left.degree(d) === root));
}

/** Four notes of the chord on a degree: its three with the lowest again an octave higher, or, on the fifth, with its seventh. */
function fourOf(left: Allowed, root: number): number[][] {
  const readable = new Set(left.notes);
  const from = (d: number) => (((left.degree(d) - root) % 7) + 7) % 7;
  const next = (d: number, of: readonly number[]) => { let up = d + 1; while (!of.includes(from(up))) up++; return up; };
  const built = (of: readonly number[]) => left.notes.filter((d) => of.includes(from(d))).map((d) => { const v = [d]; while (v.length < 4) v.push(next(v.at(-1)!, of)); return v; });
  return [...built([0, 2, 4]), ...(root === 5 ? built([0, 2, 4, 6]) : [])].filter((v) => v.every((d) => readable.has(d)) && v[3]! <= FOUR_TOP);
}

/** Four notes of the chord, or three, dearer, where the staff does not read a fourth (`chordsUnder`). */
const fullOf = (left: Allowed, root: number): number[][] => [...fourOf(left, root), ...voicingsOf(left, root)];

/** AX-3 provisional: the chords the left hand may follow, by the degree of their root, and what each costs; the third's and the seventh's are the natural minor's own. */
const FOLLOWED: readonly (readonly [root: number, cost: number])[] = [[1, 0], [5, 0], [4, 0], [6, 0.6], [2, 0.6], [3, 0.6], [7, 0.6]];

/** In an old mode whose seventh is low its chord leads home better than the fifth's, which has no leading note. */
const lowSeventh = (key: MadeKey) => key.colour === 'mixolydian' || key.colour === 'dorian' || key.colour === 'phrygian';
const leadsHome = (key: MadeKey) => (lowSeventh(key) ? 7 : 5);
/** What the chord on a degree costs in a key. */
const followedCost = (key: MadeKey, root: number) => (lowSeventh(key) && root === 7 ? 0 : (FOLLOWED.find(([r]) => r === root)?.[1] ?? 1));

/** Whether a chord may stand under a bar by its place: the last at home, the question's last and one that `leads` home not, the first not on a chord far from home; the second's is diminished in the minor, the third's and seventh's belong to the natural minor. An old mode's bass says the home at once, for another first chord makes it the plain key of its signature; its third's chord is left out, and its seventh's where that is not low. */
function chordStands(allowed: Allowed, root: number, place: { readonly first: boolean; readonly asks: boolean; readonly leads: boolean; readonly last: boolean }): boolean {
  if (place.last) return root === 1;
  if (root === 1) return !place.asks && !place.leads;
  if (allowed.colour) return !place.first && root !== diminished(allowed) && root !== 3 && (root !== 7 || lowSeventh(allowed));
  if (root === 2) return !place.first && !allowed.minor;
  return (root !== 3 && root !== 7) || (!place.first && allowed.minor && allowed.harmonic !== true);
}

/** The share of a bar's tune that lies outside the chord on a degree, its first and strong notes weighing most. */
function outside(allowed: Allowed, bar: PlacedBar, beat: number, root: number): number {
  const slots = placedSlots(bar);
  let all = 0, out = 0;
  bar.pitches.forEach((p, i) => {
    if (p === null || p === undefined) return;
    const { tick, ticks } = slots[i]!;
    const weight = ticks * (tick === 0 ? 2 : tick % beat === 0 ? 1.25 : 0.75);
    all += weight;
    if (![0, 2, 4].includes((((allowed.degree(p) - root) % 7) + 7) % 7)) out += weight;
  });
  return out / Math.max(1, all);
}

/**
 * AX-3 provisional: what a draft of a tune costs for each bar no chord may stand under where the left hand is to hold notes together, so the maker looks
 * for one it can: under whole chords the fifth's leads home (`ONLY_FIFTH`), under two or three notes any the hand has under its fingers (`roots`).
 */
const UNCHORDED = 3;
const unchorded = (allowed: Allowed, bars: readonly PlacedBar[], half: number, beat: number, roots: ReadonlySet<number> | null): number =>
  UNCHORDED * bars.filter((b, bar) => !FOLLOWED.some(([root]) =>
    chordStands(allowed, root, { first: bar === 0, asks: bar === half - 1, leads: bar === bars.length - 2, last: bar === bars.length - 1 })
    && (roots ? roots.has(root) : bar !== bars.length - 2 || root === leadsHome(allowed)) && outside(allowed, b, beat, root) <= 1 - HELD_CHORD_FIT)).length;

/**
 * What it costs to put a chord of the key under a bar of the tune (rule 41), Infinity where it may not: more than half of
 * the bar lies outside it, its first and strong notes weighing most; the last bar is at home, the first best so and never on the second's chord (which in the minor is diminished and left out), the question's last is not, and
 * the bar before the end leads home; notes held `together` ask a better fit, and never are at home before the end. The chord the bar was made over (rule 40) is liked a little.
 */
function chordCost(allowed: Allowed, drawn: Draw, bar: number, root: number, leads: number): number {
  const together = leads > 0;
  const last = drawn.bars.length - 1, asked = drawn.form.bars - 1;
  if (!chordStands(allowed, root, { first: bar === 0, asks: bar === asked, leads: together && bar === last - 1, last: bar === last })) return Infinity;
  const out = outside(allowed, drawn.bars[bar]!, pulseOf(drawn.meter), root);
  if (out > 1 - (together ? HELD_CHORD_FIT : CHORD_FIT)) return Infinity;
  return followedCost(allowed, root)
    - (drawn.chords?.[bar] === root ? 0.5 : 0)
    + (bar === 0 && root !== 1 ? 3 : 0)
    + (bar === last - 1 ? (root === leadsHome(allowed) ? 0 : (root === 1 ? 1 : 0.5) * (leads || 1)) : 0)
    + (together ? HELD_OUT * out + (bar === asked && root !== leadsHome(allowed) ? 1 : 0) : 0);
}

/** The cheapest way through one option a bar, or null where there is none. */
function cheapestWay<T>(options: readonly (readonly T[])[], cost: (option: T, bar: number) => number, step: (from: T, to: T, bar: number) => number): T[] | null {
  let ways = options[0]!.map((o) => ({ way: [o], cost: cost(o, 0) }));
  for (const [i, next] of options.entries()) {
    if (i === 0) continue;
    ways = next.flatMap((o) => {
      const best = ways.map((w) => ({ way: [...w.way, o], cost: w.cost + step(w.way.at(-1)!, o, i) + cost(o, i) })).sort((a, b) => a.cost - b.cost)[0];
      return best && best.cost < Infinity ? [best] : [];
    });
  }
  return ways.filter((w) => w.cost < Infinity).sort((a, b) => a.cost - b.cost)[0]?.way ?? null;
}

/** What it costs that a bar's tune starts a step from the left hand's note, in any octave. */
const rubs = (bar: PlacedBar, low: number): number => {
  const first = bar.pitches[0];
  return first !== null && first !== undefined && [1, 6].includes((((first - low) % 7) + 7) % 7) ? 2 : 0;
};

/** A left hand's bar that follows the tune: its notes in order, over the chord on a root. */
interface Followed {
  readonly root: number;
  readonly notes: readonly number[];
  readonly cost: number;
}

/** The left hand's way through the tune's chords, one bar's notes of `of` at a time; null where there is none or it never changes. */
function followChords(allowed: Allowed, drawn: Draw, of: (bar: number, root: number) => readonly { readonly notes: readonly number[]; readonly cost: number }[], step: (from: readonly number[], to: readonly number[], bar: number) => number, leads = 0): (readonly number[])[] | null {
  const options = drawn.bars.map((_, bar) => FOLLOWED.flatMap(([root]): Followed[] => {
    const chord = chordCost(allowed, drawn, bar, root, leads);
    return chord === Infinity ? [] : of(bar, root).map(({ notes, cost }) => ({ root, notes, cost: chord + cost + rubs(drawn.bars[bar]!, notes[0]!) }));
  }));
  const way = cheapestWay(options, (o) => o.cost, (from, to, bar) => step(from.notes, to.notes, bar) + (from.root === to.root ? 0.4 : 0));
  return way && new Set(way.map((o) => o.root)).size > 1 && new Set(way.slice(0, -1).map((o) => o.notes.join())).size > 1 ? way.map((o) => o.notes) : null;
}

/** One held note a bar out of its chord (rule 41): the root where it can, moving little; `contrary` where the hands may move against each other. */
function movingBass(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, contrary: boolean): number[] | null {
  const left = allowedAt(ladders, levels, 'LH', allowed).notes.filter((d) => d <= HELD_TOP);
  const last = drawn.bars.length - 1;
  const way = followChords(allowed, drawn, (bar, root) => left.flatMap((d) => {
    const place = (((allowed.degree(d) - root) % 7) + 7) % 7;
    if (![0, 2, 4].includes(place) || ((bar === last || bar === 0) && place !== 0) || grinds(drawn.bars[bar]!, [d], allowed)) return [];
    return [{ notes: [d], cost: place / 1.5 }];
  }), ([from], [to], bar) => {
    if (from === to) return 0.5;
    if (!canMove(allowed, from!, to!)) return Infinity;
    const before = lastNoteOf(drawn.bars[bar - 1]!), first = drawn.bars[bar]!.pitches.find((p): p is number => p !== null);
    if (!contrary && before !== null && first !== undefined && Math.sign(first - before) === -Math.sign(to! - from!)) return Infinity;
    return 0.2 * Math.abs(to! - from!);
  });
  return way && way.map(([d]) => d!);
}

/** The chord of each bar played one note a beat, low, high, middle, high (low, middle, high in three), its root held under the last bar (rule 41). */
function brokenChords(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, holding: (notes: readonly number[]) => HeldTexture['bars'][number]): HeldTexture['bars'] | null {
  const { num, den } = drawn.meter;
  if (den !== 4 || !allowed.lengths.has(PPQ)) return null;
  const left = allowedAt(ladders, levels, 'LH', allowed);
  const played = ([low, middle, high]: readonly number[]) => Array.from({ length: num }, (_, beat) => (beat === 0 ? low! : num === 3 && beat === 1 ? middle! : beat % 2 === 0 && num !== 3 ? middle! : high!));
  // its root and another note of it by turns, dearer than the whole chord: for a hand that does not read all of it, or a smoother way
  const two = (root: number) => twoOf(left, root).map(([a, b]) => (num === 3 ? [a!, b!, b!] : [a!, a!, b!]));
  const last = drawn.bars.length - 1;
  const low = (notes: readonly number[]) => Math.min(...notes);
  const way = followChords(allowed, drawn, (bar, root) => {
    if (bar === last) return left.notes.filter((d) => d <= HELD_TOP && allowed.degree(d) === root).map((d) => ({ notes: [d], cost: 0 }));
    return [...voicingsOf(left, root), ...two(root)].map(played)
      .filter((notes) => (bar > 0 || allowed.degree(low(notes)) === root) && notes.every((d, i) => i === 0 || canMove(allowed, notes[i - 1]!, d)))
      .map((notes) => ({ notes, cost: (allowed.degree(low(notes)) === root ? 0 : 0.8) + (new Set(notes).size < 3 && num > 2 ? 1 : 0) + (grinds(drawn.bars[bar]!, notes, allowed) ? 1.5 : 0) }));
  }, (from, to) => (canMove(allowed, from.at(-1)!, to[0]!) ? 0.2 * Math.abs(low(from) - low(to)) : Infinity));
  return way && way.map((notes, bar) => (bar === last ? holding(notes) : notes.map((d) => ({ notes: [d], ticks: PPQ }))));
}

/** A bass note and two notes of its chord above it, within an octave, or, dearer, one: the ways a chord on a degree is taken apart, the root lowest or, dearer, another note. */
function apartOf(left: Allowed, root: number): { notes: readonly number[]; cost: number }[] {
  const from = (d: number) => (((left.degree(d) - root) % 7) + 7) % 7;
  const inChord = left.notes.filter((d) => d <= CHORD_TOP && [0, 2, 4].includes(from(d)));
  return inChord.filter((d) => d <= HELD_TOP).flatMap((low) => {
    const above = inChord.filter((d) => d > low && d - low <= 7 && from(d) !== from(low));
    const cost = from(low) === 0 ? 0 : 0.8;
    return above.flatMap((a) => [{ notes: [low, a], cost: cost + 1 }, ...above.filter((b) => b > a && b - a < 7).map((b) => ({ notes: [low, a, b], cost }))]);
  });
}

/** The left hand's way through the tune's chords taken apart, its lowest notes stepping or near; the last bar the home note alone. */
function apartUnder(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw): (readonly number[])[] | null {
  const left = allowedAt(ladders, levels, 'LH', allowed);
  const last = drawn.bars.length - 1;
  return followChords(allowed, drawn, (bar, root) => {
    if (bar === last) return left.notes.filter((d) => d <= HELD_TOP && allowed.degree(d) === root).map((d) => ({ notes: [d], cost: 0 }));
    return apartOf(left, root).filter((o) => (bar > 0 || allowed.degree(o.notes[0]!) === root) && !reaches(drawn.bars[bar]!, o.notes)).map(({ notes, cost }) => ({ notes, cost: cost + (grinds(drawn.bars[bar]!, notes, allowed) ? 1.5 : 0) }));
  }, (from, to) => 0.2 * Math.abs(from[0]! - to[0]!) + (0.1 * moved(from.slice(1), to.slice(1))), ONLY_FIFTH);
}

/** The bar's strokes, in beats, as a bass note and its chord by turns: one of these all through the pair. */
const APART_BEATS: Readonly<Record<number, readonly (readonly number[])[]>> = { 2: [[1, 1]], 3: [[1, 1, 1], [1, 2]], 4: [[2, 2], [1, 1, 1, 1]] };

/** Whether in a bar each hand starts a note while the other holds one (the hands ladder's two rhythms). */
function twoRhythms(tune: readonly Slot[], strokes: readonly number[]): boolean {
  let at = 0;
  const left = new Set(strokes.map((ticks) => (at += ticks) - ticks));
  const sung = tune.filter((s) => !s.rest);
  return sung.some((s) => !s.tiedFrom && !left.has(s.tick)) && [...left].some((t) => sung.some((s) => s.tick < t && t < s.tick + s.ticks));
}

/** The strokes a bar of the meter may take (`APART_BEATS`) in the lengths that are read. */
const strokesOf = ({ num, den }: { readonly num: number; readonly den: number }, allowed: Allowed): number[][] =>
  (den === 4 ? (APART_BEATS[num] ?? []) : []).map((beats) => beats.map((b) => b * PPQ)).filter((beats) => beats.every((t) => allowed.lengths.has(t)));

/** The chord of each bar as a bass note and the others together after it (rule 41), in the strokes that give two rhythms in most bars; null where none gives them in two. */
function bassAndChord(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, holding: (notes: readonly number[]) => readonly Stroke[]): HeldTexture['bars'] | null {
  const inner = drawn.bars.slice(0, -1);
  const [best] = strokesOf(drawn.meter, allowed).map((beats) => ({ beats, bars: inner.filter((b) => twoRhythms(placedSlots(b), beats)).length })).sort((a, b) => b.bars - a.bars);
  if (!best || best.bars < 2) return null;
  const way = apartUnder(ladders, levels, allowed, drawn);
  return way && way.map((notes, bar) => (bar === way.length - 1 ? holding(notes) : best.beats.map((ticks, i) => ({ notes: (drawn.meter.num === 3 ? i > 0 : i % 2 === 1) ? notes.slice(1) : notes.slice(0, 1), ticks }))));
}

/** The chord's lowest note held under a second voice that plays the others one a beat after it (rule 41), or, where no rest is read, from the first beat on. */
function bassAndVoice(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, holding: (notes: readonly number[]) => readonly Stroke[]): Pick<HeldTexture, 'bars' | 'voice'> | null {
  const { num, den } = drawn.meter;
  // the lowest note is one note the whole bar, never struck again under the voice
  if (den !== 4 || !allowed.lengths.has(PPQ) || !allowed.lengths.has(num * PPQ)) return null;
  const rests = allowed.rests.has(PPQ);
  const way = apartUnder(ladders, levels, allowed, drawn);
  if (!way) return null;
  const beat = (notes: readonly number[]): Stroke => ({ notes, ticks: PPQ });
  // one note alone is held after the first beat, not struck again on each
  const after = (num - 1) * PPQ;
  const over = ([, middle, high]: readonly number[]): Stroke[] => {
    const first = beat(rests ? [] : [high ?? middle!]);
    if (high === undefined && allowed.lengths.has(after)) return [first, { notes: [middle!], ticks: after }];
    return [first, ...Array.from({ length: num - 1 }, (_, i) => beat([i % 2 === 0 ? middle! : high ?? middle!]))];
  };
  const voice = way.map((notes, bar) => (bar === way.length - 1 ? [] : over(notes)));
  return { bars: way.map((notes) => holding(notes.slice(0, 1))), voice };
}

const moved = (a: readonly number[], b: readonly number[]) => a.slice(0, b.length).reduce((sum, d, i) => sum + Math.abs(d - b[i]!), 0);

/** Whether the left hand's notes reach up to the lowest of the bar's tune or over it. */
const reaches = (bar: PlacedBar, notes: readonly number[]) => bar.pitches.some((p) => p !== null && p <= Math.max(...notes));

/** The chord of each bar held together (rule 41), as much of it as `voiced` gives, on its root best and moving little; the last on its root, so the answer sounds finished. */
function chordsUnder(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, voiced: (left: Allowed, root: number) => number[][]): (readonly number[])[] | null {
  const left = allowedAt(ladders, levels, 'LH', allowed);
  const last = drawn.bars.length - 1;
  const most = voiced === fullOf ? 4 : 0;
  const way = followChords(allowed, drawn, (bar, root) => voiced(left, root).flatMap((notes) => {
    const onRoot = allowed.degree(notes[0]!) === root;
    if ((!onRoot && bar === last) || (most > 0 && reaches(drawn.bars[bar]!, notes)) || grinds(drawn.bars[bar]!, notes, allowed)) return [];
    return [{ notes, cost: (onRoot ? 0 : bar === 0 ? 1 : 0.4) + (notes.length < most ? THREE_OF_FOUR : 0) }];
  }), (from, to) => (0.2 * moved(from, to)) / from.length, most ? ONLY_FIFTH : HELD_LEADS);
  return way && way.filter((notes) => notes.length >= most).length >= Math.min(most, 2) ? way : null;
}

/** How the second hand joins, where `both`: by turns, an octave under, or under the tune, of the textures the hands level allows (`forced` the one a hands level asks, `exact` that one alone; `insists` gives up a tune whose chords the left hand is to follow and cannot, `together` asks notes held together, `contrary` says whether it may move against the tune, by the hands level where not given); null where it cannot. */
function handsOf(random: Random, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw, both: boolean, forced: TextureKind | null, { exact = false, insists = false, together = false, contrary = null as boolean | null } = {}): Hands | null {
  if (!both && forced === null) return ONE_HAND;
  const kinds = texturesAllowed(ladders, levels);
  /** Those free to be drawn: none where one is forced or notes together are asked. */
  const free = forced !== null || together ? new Set<TextureKind>() : kinds;
  if (forced === 'hands-by-turns' || (free.has('hands-by-turns') && random.chance(HANDS_TURN_SHARE))) {
    const turnAt = turnOf(ladders, levels, allowed, drawn);
    if (turnAt >= 0) return { kind: 'hands-by-turns', held: null, turnAt };
    if (forced !== null) return null;
  }
  const unison = unisonFits(ladders, levels, allowed, drawn);
  if (forced === 'unison' || (unison && free.has('unison') && random.chance(UNISON_SHARE))) return unison ? { kind: 'unison', held: null, turnAt: -1 } : null;
  const following = followingKind(random, drawn.meter.den === 4 && allowed.lengths.has(PPQ), kinds, forced, exact, together);
  const follows = following && followingTexture(ladders, levels, allowed, drawn, following, contrary ?? kinds.has('broken-chord'));
  if (follows) return { kind: follows.kind, held: follows, turnAt: -1 };
  if (following && (insists || following === forced)) return null;
  const held = heldTextureOf(random, ladders, levels, allowed, drawn, kinds, forced);
  if (held) return { kind: held.kind, held, turnAt: -1 };
  return unison && free.has('unison') ? { kind: 'unison', held: null, turnAt: -1 } : null;
}

/** Whether the left hand can double the tune an octave lower: every note of it readable on the bass staff. */
function unisonFits(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw): boolean {
  const left = new Set(allowedAt(ladders, levels, 'LH', allowed).notes);
  return drawn.bars.every((b) => b.pitches.every((p) => p === null || left.has(p - 7)));
}

/** The first bar the left hand plays when the hands take turns: the answer's, an octave lower, where the whole rest is allowed and every note of it is readable on the bass staff; -1 where not. */
function turnOf(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, drawn: Draw): number {
  // the resting hand writes a whole-bar rest, which reads as the whole rest in any meter
  if (!allowed.rests.has(NOTE_TICKS.whole)) return -1;
  const left = new Set(allowedAt(ladders, levels, 'LH', allowed).notes);
  const answer = drawn.bars.slice(drawn.form.bars);
  return answer.every((b) => b.pitches.every((p) => p === null || left.has(p - 7))) ? drawn.form.bars : -1;
}

/** The fifth of the key nearest the held home note on the bass staff (where `where` allows it), reached by an allowed step; null where none is. */
function fifthFrom(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, allowed: Allowed, home: number, where: (d: number) => boolean = () => true): number | null {
  const left = allowedAt(ladders, levels, 'LH', allowed);
  const fifths = left.notes.filter((d) => left.degree(d) === 5 && where(d) && allowed.steps.has(Math.abs(d - home)));
  return fifths.sort((a, b) => Math.abs(a - home) - Math.abs(b - home))[0] ?? null;
}

/** Whether the melody goes down to the left hand's notes or under them in a bar (rule 24, from the sixth by-ear board). */
function crosses(bars: readonly PlacedBar[], held: HeldTexture): boolean {
  return bars.some((b, i) => {
    const left = [...(held.bars[i] ?? []), ...(held.voice?.[i] ?? [])].flatMap((n) => n.notes);
    const right = b.pitches.filter((p): p is number => p !== null);
    return left.length > 0 && right.length > 0 && Math.min(...right) <= Math.max(...left);
  });
}

/** AX-3 provisional: a clash lasting this share of a bar over a held note counts wherever it stands in the bar. */
const LEAN_SHARE = 1 / 2;

/** A bar as heard: the tune's notes in order, a rest without a pitch, and what each stroke of the left hand under them holds. */
export interface HeardBar {
  readonly tune: readonly { readonly midi: number | null; readonly ticks: number; readonly tiedFrom?: boolean }[];
  readonly under: readonly (readonly number[])[];
}

/**
 * Whether a bar of the tune leans on a clash with notes the left hand holds all through it, struck once or again (rule 38): a
 * half step or a major seventh, in any octave, that starts the bar or fills half of it and does not go on to the held note by
 * half step. A note tied in from the bar before does not start the bar.
 */
export function leansOnClash(bars: readonly HeardBar[]): boolean {
  const next = (bar: number, slot: number) => bars.slice(bar).flatMap((b, i) => (i === 0 ? b.tune.slice(slot + 1) : b.tune)).find((n) => n.midi !== null && !n.tiedFrom)?.midi ?? null;
  return bars.some(({ tune, under }, b) => {
    const held = under[0] ?? [];
    if (under.some((stroke) => stroke.join() !== held.join())) return false; // the left hand moves in the bar
    const leans = tune.map(({ midi }, i) => {
      if (midi === null) return false;
      const onto = next(b, i);
      return held.some((low) => [1, 11].includes((midi - low) % 12) && !(onto !== null && Math.abs(onto - midi) === 1 && (onto - low) % 12 === 0));
    });
    const ticks = (of: typeof tune) => of.reduce((sum, n) => sum + n.ticks, 0);
    return (leans[0] === true && !tune[0]!.tiedFrom) || ticks(tune.filter((_, i) => leans[i])) >= ticks(tune) * LEAN_SHARE;
  });
}

/** What is wrong between the tune and the left hand under it, or null (rules 24 and 38). */
function handsProblem(drawn: Draw, held: HeldTexture, allowed: Allowed): string | null {
  if (crosses(drawn.bars, held)) return 'the hands cross';
  const heard = drawn.bars.map((bar, b): HeardBar => ({
    tune: placedSlots(bar).map((slot, i) => {
      const p = bar.pitches[i] ?? null;
      return { ...slot, midi: p === null ? null : semitoneIn(p, allowed) + (bar.alters?.[i] ?? 0) };
    }),
    under: held.bars[b]!.map((stroke) => stroke.notes.map((d) => semitoneIn(d, allowed))),
  }));
  return leansOnClash(heard) ? 'a bar leans on a clash with the held left hand' : null;
}

/** The held home note for the left hand in this key, or null where the bass staff holds none readable. */
function heldNote(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, key: MadeKey): number | null {
  const left = allowedAt(ladders, levels, 'LH', key);
  const homes = left.notes.filter((d) => left.degree(d) === 1);
  return homes.filter((d) => d <= HELD_TOP).at(-1) ?? homes[0] ?? null;
}

/** The notes of a made pair, for doubles: two pairs with the same are the same pair. */
const signatureOf = (bars: readonly PlacedBar[]) => bars.map((b) => `${b.cell.id}:${b.pitches.join(',')}${b.alters?.some((a) => a !== 0) ? `:${b.alters.join(',')}` : ''}`).join('|');

interface Draw {
  bars: PlacedBar[];
  form: Form;
  meter: { num: number; den: number };
  cadences: [string, string];
  /** The chord each bar was made over, by the degree of its root (rule 40). */
  chords?: readonly number[];
}

/** What the asked level adds, to show it: its note lengths or rests (ticks), its steps, its readable notes. */
export interface NewThing {
  readonly lengths: ReadonlySet<number>;
  readonly rests: ReadonlySet<number>;
  readonly steps: ReadonlySet<number>;
  /** The values ladder's marks it adds: tie, syncopation, triplet. */
  readonly marks: ReadonlySet<string>;
  /** Spelled, as the ladder writes them. */
  readonly notes: ReadonlySet<string>;
  /** The level adds reading both staves at once. */
  readonly bothStaves: boolean;
}

function newThingOf(ladders: readonly Ladder[], request: PoolRequest): NewThing {
  const rule = levelOf(ladders, request.ladder).levels.find((l) => l.level === request.level)!.rule;
  return {
    lengths: new Set(rule.kind === 'values' ? (rule.notes ?? []).map((l) => NOTE_TICKS[l]) : []),
    rests: new Set(rule.kind === 'values' ? (rule.rests ?? []).map((l) => NOTE_TICKS[l]) : []),
    steps: new Set(rule.kind === 'intervals' ? rule.steps : []),
    marks: new Set(rule.kind === 'values' ? (rule.marks ?? []) : []),
    notes: new Set(rule.kind === 'reading' ? (rule.notes ?? []) : []),
    bothStaves: rule.kind === 'reading' && rule.bothStaves === true,
  };
}

/** One new thing of the level, which a pair is drawn to show, and the keys that can write it. */
interface Focus {
  readonly name: string;
  readonly fresh: NewThing;
  readonly keys: readonly Allowed[];
  /** Its keys are brought in to write it (`widerKeysAt`): their tunes are refused more often. */
  readonly wide: boolean;
  /** Pairs made for it, and draws refused since the last. */
  made: number;
  misses: number;
  /** Whether its next pair is to have two hands, chosen once and kept while draws are refused, so a tune the left hand cannot follow costs no two-hand pair; null for not chosen. */
  both: boolean | null;
  /** The same for a left hand that holds notes together. */
  together: boolean | null;
  /** Whether a bass and its chord are asked, which need a tune in a rhythm that goes against them. */
  readonly crossed: boolean;
  /** Whether a left hand of whole chords is asked, and whether one may be drawn: its tune is to have a chord under every bar. */
  readonly chorded: boolean;
  readonly wholeChords: boolean;
  /** Where two or three notes together are asked: the chords the left hand can hold in a key, by their roots, for its tune to be made over; else null. */
  readonly holds: ((allowed: Allowed) => ReadonlySet<number>) | null;
}

/** Whether the next pair of a focus is to have two hands: chosen once, and anew at every draw after too many are refused. */
function wantsBoth(focus: Focus, random: Random): boolean {
  if (focus.both === null || focus.misses >= missesOf(focus, null)) focus.both = random.chance(TWO_HANDS_SHARE);
  return focus.both;
}

/** Whether its left hand is to hold notes together, where the hands level has them: chosen as `wantsBoth` is, or the easier textures would take the place of every tune no chords fit. */
function wantsTogether(focus: Focus, random: Random, kinds: ReadonlySet<TextureKind>): boolean {
  if (focus.together === null || focus.misses >= missesOf(focus, null)) focus.together = kinds.has('two-of-chord') && random.chance(CHORD_SHARE);
  return focus.together;
}

/** In a wider key this many tunes in a row are drawn on one key, meter, form and cadences: summing the ways through a new choice of them is what takes the time. */
const WIDE_REDRAWS = 4;

/** AX-3 provisional: a new thing refused this many draws in a row is left to the level's others. */
const FOCUS_MISSES = 300;

/** Every note a signature writes without a sign of its own, spelled. */
const writtenIn = (fifths: number): ReadonlySet<string> => new Set(Array.from({ length: 10 * 7 }, (_, d) => spellIn(d, fifths)));

/** A level's new things one by one, so each is asked (rule 36); a level that adds one thing or none is one. */
function eachNewThing(fresh: NewThing): { name: string; fresh: NewThing }[] {
  const none: NewThing = { lengths: new Set(), rests: new Set(), steps: new Set(), marks: new Set(), notes: new Set(), bothStaves: fresh.bothStaves };
  const parts = (['lengths', 'rests', 'steps', 'marks', 'notes'] as const).flatMap((kind) => [...fresh[kind]].map((thing) => ({ name: `${kind} ${thing}`, fresh: { ...none, [kind]: new Set([thing]) } })));
  return parts.length > 1 ? parts : [{ name: '', fresh }];
}

/**
 * The new thing the next draw shows: of the first `count` (as many as pairs are asked, since each has chains of its own to
 * sum), the one with the fewest pairs so far, the earlier on a tie; one that keeps failing gives way to the next.
 */
function nextFocus(focuses: readonly Focus[], count: number): Focus {
  const able = focuses.filter((f) => f.misses < FOCUS_MISSES).slice(0, Math.max(1, count));
  return (able.length > 0 ? able : focuses).reduce((best, f) => (f.made < best.made ? f : best));
}

/** Whether a cell writes the level's new thing: its note or rest length, or its mark (tie, syncopation, triplet). */
const showsLength = (cell: Cell, fresh: NewThing) =>
  cell.lengths.some((l) => (l.rest ? fresh.rests.has(l.ticks) : fresh.lengths.has(l.ticks))) || [...marksOf(cell)].some((m) => fresh.marks.has(m));

/** AX-3 provisional: how much likelier a cell or figure is drawn where it fits its place in the phrase, or shows the new thing. */
const FIT_WEIGHT = 4;
const SHOW_WEIGHT = 12;

/**
 * AX-3 provisional (core_21 rule 29, measured by `motif-cli` against the books): how many tunes a draw samples to choose
 * its motif from, and how much likelier a tune grows for each bar on the rhythm of the bar before and each bar playing a
 * figure an earlier bar played (moved or not).
 */
export const MOTIF_SAMPLES = 16;
export const MOTIF_RHYTHM_BONUS = 3;
export const MOTIF_FIGURE_BONUS = 30;

/** A tune's motif (rule 29): its bars on the rhythm of the bar before, and its bars playing a figure an earlier bar played (moved or not). */
export function motifBarsOf(bars: readonly { cell: { id: string }; figures: readonly string[] }[]): { rhythm: number; figure: number } {
  const seen = new Set<string>();
  let rhythm = 0;
  let figure = 0;
  bars.forEach((bar, i) => {
    if (i > 0 && bar.cell.id === bars[i - 1]!.cell.id) rhythm++;
    const id = bar.figures.join('+');
    if (id === '') return;
    if (seen.has(id)) figure++;
    seen.add(id);
  });
  return { rhythm, figure };
}

/** AX-3 provisional (rule 37): how many tunes a taste chooses among, and the moves its say is counted over, so a long tune is not liked less. */
const TASTE_SAMPLES = 48;
const TASTE_MOVES = 20;

/** How well a tune's moves suit a taste: the mean chance of its moves, as if it had `TASTE_MOVES` of them. */
function suits(bars: readonly PlacedBar[], degree: (d: number) => number, { chances, weight }: Taste['moves']): number {
  const notes = bars.flatMap((b) => { const slots = placedSlots(b); return b.pitches.filter((p, i): p is number => p !== null && !slots[i]!.tiedFrom); });
  if (notes.length < 2) return 1;
  const sum = notes.slice(1).reduce((total, n, i) => total + Math.log(chances[degree(notes[i]!) - 1]![degree(n) - 1]!), 0);
  return Math.exp((weight * TASTE_MOVES * sum) / (notes.length - 1));
}

/** Of `MOTIF_SAMPLES` tunes of one chain, one drawn by the weight its motif bars give it (generate and score, rule 29), and a taste (rule 37). */
function sampleWithMotif(random: Random, chain: ExactChain<TuneChoice>, cells: readonly Cell[], degree: Allowed['degree'], taste?: Taste): TuneChoice[] | null {
  const tunes: TuneChoice[][] = [];
  for (let i = 0; i < (taste ? TASTE_SAMPLES : MOTIF_SAMPLES); i++) {
    const tune = chain.sample(random, TUNE_START);
    if (!tune) return null;
    tunes.push(tune);
  }
  return random.weighted(tunes.map((t) => {
    const bars = barsOf(t, cells);
    const { rhythm, figure } = motifBarsOf(bars);
    return [t, MOTIF_RHYTHM_BONUS ** rhythm * MOTIF_FIGURE_BONUS ** figure * (taste ? suits(bars, degree, taste.moves) : 1)] as const;
  }));
}

/**
 * The question's cadence where the mined ones cannot be read at this level (the first levels hold two or three notes and
 * no written tune ends a question on them): the question ends on any readable note but the home note. AX-3 provisional
 * (core_21 rule 9).
 */
export const FREE_QUESTION_CADENCE = 'cad-q-free';

const lastNoteOf = (bar: PlacedBar): number | null => [...bar.pitches].reverse().find((p) => p !== null) ?? null;
/** The cadences of the two phrases, readable at these levels; the question's free where no mined one is (rule 9). */
function chooseCadences(random: Random, repo: MakingRepository, allowed: Allowed): { question: Cadence | null; answer: Cadence; questionId: string } | string {
  const letters = new Set(allowed.notes.map((d) => allowed.degree(d)));
  // the last two notes are readable and an allowed step apart: a cadence no tune can close on would only be refused
  const closes = new Set(allowed.notes.flatMap((a) => allowed.notes.filter((b) => canMove(allowed, a, b)).map((b) => `${allowed.degree(a)}-${allowed.degree(b)}`)));
  const readable = (c: Cadence) => closes.has(c.degrees.join('-'));
  const questionCad = repo.cadences.filter((c) => c.role === 'question' && readable(c) && !(c.degrees[1] !== 1 && c.degrees[1] === majorHome(allowed))); // rule 19
  const answerCad = repo.cadences.filter((c) => c.role === 'answer' && c.degrees[1] === 1 && readable(c));
  if (answerCad.length === 0) return 'no answer cadence is readable at this level';
  const free = [...letters].filter((d) => d !== 1);
  const question: Cadence | null = questionCad.length > 0 ? random.weighted(questionCad.map((c) => [c, c.from.pieces] as const)) : null;
  const answer = random.weighted(answerCad.map((c) => [c, c.from.pieces] as const));
  if (!question && free.length === 0) return 'no question cadence is readable at this level';
  const questionId = question ? question.id : FREE_QUESTION_CADENCE;
  return { question, answer, questionId };
}

/*
 * The tune between two choices of the exact draw (rule 22), as one whole number: all that the checks still to come need of
 * what was chosen. The last note (a diatonic index, NO_NOTE before the first), after a leap its direction, which the next
 * move may not leap in again, how many times in a row the last note sounded, four flags (a note the signature alters has sounded,
 * the level's new note or step has sounded, the bar before sounded one note or none, the bar before ends tied into this
 * one) and the bar being placed beat by beat, by its shape (-1 between bars).
 */
const NO_NOTE = 70;
const ALTERED = 1;
const SHOWN = 2;
const FEW = 4;
const TIED = 8;
const FLAG_SPAN = 16;
interface TuneState {
  last: number | null;
  pend: number;
  run: number;
  flags: number;
  shape: number;
}
/** The flags a bar's end keeps for the bars after it. */
const KEPT = ALTERED | SHOWN;
const encodeOf = (shape: number, flags: number, run: number, pend: number, last: number) => ((((shape + 1) * FLAG_SPAN + flags) * 4 + run) * 3 + (pend + 1)) * (NO_NOTE + 1) + last;
const encode = (s: TuneState) => encodeOf(s.shape, s.flags, s.run, s.pend, s.last ?? NO_NOTE);
function decode(x: number): TuneState {
  const last = x % (NO_NOTE + 1);
  x = Math.floor(x / (NO_NOTE + 1));
  const pend = (x % 3) - 1;
  x = Math.floor(x / 3);
  const run = x % 4;
  x = Math.floor(x / 4);
  return { last: last === NO_NOTE ? null : last, pend, run, flags: x % FLAG_SPAN, shape: Math.floor(x / FLAG_SPAN) - 1 };
}
const TUNE_START = encode({ last: null, pend: 0, run: 0, flags: 0, shape: -1 });

/** Notes placed by one figure (or a single note), with what the tune checks need of them, read once. */
interface Placement {
  readonly notes: readonly number[];
  readonly figure: { readonly id: string } | null;
  readonly pieces: number;
  /** No leap inside is followed by another the same way and no note sounds four times in a row inside. */
  readonly ok: boolean;
  /** How many notes open on the first note's pitch, and close on the last's. */
  readonly lead: number;
  readonly tail: number;
  /** After a last move inside that leaps, its direction, which the next may not leap in again; 0 for none or a single note. */
  readonly pendTail: number;
  readonly altered: boolean;
  /** A new note or a new step inside. */
  readonly shows: boolean;
}

/** Whether a move of a smooth harmonic minor goes between its sixth and its raised seventh. */
const widened = (allowed: Allowed, a: number, b: number) => allowed.smooth === true && Math.abs(a - b) === 1 && allowed.degree(Math.max(a, b)) === 7;

/** Whether the levels hold the step from one note to another. */
const canMove = (allowed: Allowed, from: number, to: number) => allowed.steps.has(Math.abs(to - from)) && !widened(allowed, from, to);

function placementOf(notes: readonly number[], figure: Figure | null, allowed: Allowed, fresh: NewThing): Placement {
  let ok = true;
  for (let i = 1; i < notes.length; i++) {
    const move = notes[i]! - notes[i - 1]!;
    const next = notes[i + 1] === undefined ? null : notes[i + 1]! - notes[i]!;
    if (next !== null && !leapGoesOn(move, next)) ok = false;
    if (i >= 3 && notes[i] === notes[i - 1] && notes[i] === notes[i - 2] && notes[i] === notes[i - 3]) ok = false;
    if (widened(allowed, notes[i - 1]!, notes[i]!)) ok = false;
  }
  let lead = 1;
  while (lead < notes.length && notes[lead] === notes[0]) lead++;
  let tail = 1;
  while (tail < notes.length && notes[notes.length - 1 - tail] === notes.at(-1)) tail++;
  const lastMove = notes.length >= 2 ? notes.at(-1)! - notes.at(-2)! : 0;
  return {
    notes, figure, pieces: figure ? figure.from.pieces : 1, ok, lead, tail,
    pendTail: Math.abs(lastMove) >= 3 ? Math.sign(lastMove) : 0,
    altered: allowed.fifths !== 0 && notes.some((n) => allowed.altered(n)),
    shows: notes.some((n, i) => fresh.notes.has(spellWith(n, allowed.base(n))) || (i > 0 && fresh.steps.has(Math.abs(n - notes[i - 1]!)))),
  };
}

/** Every placement of each figure on readable notes, by its number of notes; single notes under 1. */
function placementsOf(figures: readonly Figure[], allowed: Allowed, fresh: NewThing): Map<number, Placement[]> {
  const readable = new Set(allowed.notes);
  const out = new Map<number, Placement[]>([[1, allowed.notes.map((n) => placementOf([n], null, allowed, fresh))]]);
  const add = (o: Placement) => out.set(o.notes.length, [...(out.get(o.notes.length) ?? []), o]);
  for (const figure of figures) {
    if (!allowed.fits(figure)) continue;
    for (const s of allowed.notes) {
      const notes = figure.steps.map((x) => s + x);
      if (notes.every((n) => readable.has(n))) add(placementOf(notes, figure, allowed, fresh));
    }
  }
  return out;
}

const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
/** The semitone of a diatonic index in a key, 0 the lowest C. */
const semitoneIn = (d: number, allowed: Allowed) => octaveOf(d) * 12 + LETTER_SEMITONES[((d % 7) + 7) % 7]! + allowed.base(d);

/** What a placement does to the tune after a note: all the checks to come need of it. */
interface Move {
  readonly last: number;
  /** The direction it leaps in from the note before (0 for no leap). */
  readonly leap: number;
  /** How many of its opening notes sound the note before again. */
  readonly lead: number;
  /** All its notes are one pitch. */
  readonly all: boolean;
  /** How many of its closing notes are on its last pitch. */
  readonly run: number;
  /** After a last move that leaps, its direction. */
  readonly pend: number;
  readonly flags: number;
  /** The new step is shown by the move in alone, not inside it. */
  readonly onlyIn: boolean;
}
/** The placements of a list that may follow a note, with their chances; `any` whether one fits before the checks inside it. */
interface ValidMoves {
  readonly any: boolean;
  readonly each: readonly { readonly o: Placement; readonly move: Move; readonly p: number }[];
  readonly together: readonly { readonly move: Move; readonly p: number }[];
}

/** A cell as one bar places it: tied in from the bar before or not. */
interface BarShape {
  readonly cell: Cell;
  readonly tiedIn: boolean;
  readonly slots: readonly Slot[];
  /** The notes that take a pitch of their own. */
  readonly k: number;
  /** The slots that sound (rule 15 counts a tied note too). */
  readonly sounding: number;
  /** The notes of each beat that holds one, in order. */
  readonly beats: readonly number[];
}

interface TuneChoice {
  readonly bar: number;
  readonly shape: number;
  readonly notes: readonly number[];
  readonly figure: string | null;
  readonly fixed?: PlacedBar;
}

/** The question's first bar where it is fixed: its shape, its notes as a placement (none for a bar of rests), its choice. */
interface FixedBar {
  readonly index: number;
  readonly o: Placement | null;
  /** All of it that the sums read: two bars that lead on alike share them. */
  readonly leadsOn: string;
  readonly choice: TuneChoice;
}
/** The chains of one form, with the question's first bar free or fixed. */
interface TuneModel {
  /** Steps in a bar. */
  readonly width: number;
  model(opening: PlacedBar | null): ChainModel<TuneChoice> & { readonly leadsOn: string };
}

/** The sums never make a choice. */
const NO_CHOICE = (): never => {
  throw new Error('a sum has no choice');
};

/**
 * The two passes of a draw as one constrained chain (rule 22): a bar's cell and its figure, or its figures beat by beat,
 * drawn with the weights `draw` gives them, conditioned on the checks that look at a few notes or bars: the cadences, the
 * question ending away from home (and off the major's home note in minor), no leap after a leap the same way, no note four times in a row,
 * no two bars in a row on one note or none, a tie into a note, a note the signature alters, the level's new note or step.
 * Its `model` takes the question's first bar where that is fixed, which a repeated opening plays again.
 */
function tuneModel(repo: MakingRepository, allowed: Allowed, fresh: NewThing, cells: readonly Cell[], form: Form, cadences: { question: Cadence | null; answer: Cadence }, showAt: number, taste?: Taste): TuneModel {
  const pulse = pulseOf(cells[0]!.meter);
  const shapes: BarShape[] = [];
  const wholeBy = placementsOf(repo.figures, allowed, fresh);
  const beatBy = placementsOf(repo.beatFigures, allowed, fresh);
  for (const cell of cells) {
    for (const tiedIn of [false, true]) {
      const slots = placedSlots({ cell, tiedIn });
      const own = slots.filter((s) => !s.rest && !s.tiedFrom);
      const groups = new Map<number, number>();
      for (const s of own) groups.set(Math.floor(s.tick / pulse), (groups.get(Math.floor(s.tick / pulse)) ?? 0) + 1);
      shapes.push({ cell, tiedIn, slots, k: own.length, sounding: slots.filter((s) => !s.rest).length, beats: [...groups.values()] });
    }
  }
  const width = Math.max(1, ...shapes.map((s) => s.beats.length));
  const needShown = fresh.steps.size > 0 || (fresh.notes.size > 0 && !fresh.bothStaves);
  const half = form.bars;
  const degreeOf = allowed.notes.reduce<number[]>((a, n) => ((a[n] = allowed.degree(n)), a), []);
  const stepOk = (n: number, before: number | null) => before === null || canMove(allowed, before, n);
  const targetOf = (bar: number): readonly [number, number] | null => (bar % half !== half - 1 ? null : bar >= half ? cadences.answer.degrees : (cadences.question?.degrees ?? null));
  const endsOn = (target: readonly [number, number] | null, o: Placement, before: number | null) => {
    if (!target) return true;
    const pen = o.notes.length >= 2 ? o.notes.at(-2)! : before;
    return pen !== null && degreeOf[pen] === target[0] && degreeOf[o.notes.at(-1)!] === target[1];
  };
  const weightOf = (o: Placement, before: number | null) => o.pieces * (o.shows || (before !== null && fresh.steps.has(Math.abs(o.notes[0]! - before))) ? SHOW_WEIGHT : 1);
  /** What a placement does to the tune after a note (null before the first), or null where a check inside it fails. */
  const moveOf = (o: Placement, before: number | null): Move | null => {
    if (!o.ok) return null;
    const k = o.notes.length;
    const first = o.notes[0]!;
    const move = before === null ? 0 : first - before;
    if (before !== null && k >= 2 && !leapGoesOn(move, o.notes[1]! - first)) return null;
    const leap = Math.abs(move) >= 3 ? Math.sign(move) : 0;
    const byStepIn = before !== null && fresh.steps.has(Math.abs(move));
    const shows = needShown && (o.shows || byStepIn);
    return {
      last: o.notes.at(-1)!, leap, lead: before !== null && move === 0 ? o.lead : 0, all: o.lead === k, run: o.tail,
      pend: k >= 2 ? o.pendTail : leap, flags: (o.altered ? ALTERED : 0) | (shows ? SHOWN : 0),
      onlyIn: shows && !o.shows,
    };
  };
  // the end of a bar: the question's end away from home (and off the major's home note in minor), and what the next bar needs
  const endFlags = shapes.map((h) => (h.sounding <= 1 ? FEW : 0) | (endsTied(h.cell) ? TIED : 0));
  const badEnd = (last: number) => (!cadences.question && degreeOf[last] === 1) || (degreeOf[last] !== 1 && degreeOf[last] === majorHome(allowed));
  const barEnd = (s: TuneState, bar: number, shape: number): number => {
    if (bar === half - 1 && s.last !== null && badEnd(s.last)) return FAILED;
    return encodeOf(-1, (s.flags & KEPT) | endFlags[shape]!, s.run, s.pend, s.last ?? NO_NOTE);
  };
  /** The state after a move from `s`, inside the bar or at its end, or FAILED where a tune check fails. */
  const after = (s: TuneState, m: Move, bar: number, shape: number, ends: boolean): number => {
    // no leap after a leap the same way, no note four times in a row
    if (s.pend !== 0 && m.leap === s.pend) return FAILED;
    const lead = m.lead > 0 ? s.run + m.lead : 0;
    if (lead >= 4) return FAILED;
    const run = lead > 0 && m.all ? lead : m.run;
    // the student plays the answer: the new note or step counts there, and a step in from the question's last note does not
    const flags = bar < half || (bar === half && s.shape < 0 && m.onlyIn) ? m.flags & ~SHOWN : m.flags;
    if (!ends) return encodeOf(shape, s.flags | flags, run, m.pend, m.last);
    if (bar === half - 1 && badEnd(m.last)) return FAILED;
    return encodeOf(-1, ((s.flags | flags) & KEPT) | endFlags[shape]!, run, m.pend, m.last);
  };
  // a bar leads on the same for every cell with these alike: the sums read one shape for all of them
  const alikeBy = new Map<string, number>();
  const alikeOf = shapes.map((h, i) => {
    const key = [h.tiedIn, h.slots[0]!.rest, h.sounding <= 1, endsTied(h.cell), h.beats.join()].join('/');
    if (!alikeBy.has(key)) alikeBy.set(key, i);
    return alikeBy.get(key)!;
  });
  // the shapes a bar may take, with the first pass's chances: by whether it is tied in, each shape or the ones alike together
  const cellChances = Array.from({ length: 2 * half }, (_, bar) => {
    const closing = bar % half === half - 1;
    const fitting = cells.map((c, i) => [i, c] as const).filter(([, c]) => (bar % half !== showAt || showsLength(c, fresh)) && !(closing && endsTied(c)));
    const settled = taste && closing ? fitting.filter(([, c]) => settles(c)) : [];
    const options = settled.length > 0 ? settled : fitting;
    const weights = options.map(([i, c]) => [i, closing ? closingWeight(c, taste?.rest) : insideWeight(c)] as const);
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    return [0, 1].map((tied) => {
      const each = weights.map(([i, w]) => [2 * i + tied, w / total] as const);
      const together = new Map<number, number>();
      for (const [i, p] of each) together.set(alikeOf[i]!, (together.get(alikeOf[i]!) ?? 0) + p);
      return { each, together: [...together] };
    });
  });
  // the options of a list that may follow a note and end on a target, with their base chances: read once per note and target;
  // `together` adds the chances of those that move the tune on alike, for the sums
  const valid = new Map<number, ValidMoves>();
  const validOf = (id: number, list: readonly Placement[], before: number | null, target: readonly [number, number] | null): ValidMoves => {
    const key = (id * (NO_NOTE + 1) + (before ?? NO_NOTE)) * 3 + (target === null ? 0 : target === cadences.answer.degrees ? 1 : 2);
    let found = valid.get(key);
    if (!found) {
      const kept = list.filter((o) => stepOk(o.notes[0]!, before) && endsOn(target, o, before));
      const total = kept.reduce((sum, o) => sum + weightOf(o, before), 0);
      const each = kept.flatMap((o) => {
        const move = moveOf(o, before);
        return move ? [{ o, move, p: weightOf(o, before) / total }] : [];
      });
      const together = new Map<string, { move: Move; p: number }>();
      for (const { move, p } of each) {
        const as = Object.values(move).join();
        const same = together.get(as);
        if (same) same.p += p;
        else together.set(as, { move, p });
      }
      valid.set(key, (found = { any: kept.length > 0, each, together: [...together.values()] }));
    }
    return found;
  };
  /** Visits the options of a list after `s` as part of a shape's bar, or those alike together (for the sums). */
  const place = (moves: ValidMoves, s: TuneState, scale: number, at: { bar: number; shape: number; ends: boolean; skip: number }, together: boolean, visit: ChainVisit<TuneChoice>) => {
    const { bar, shape, ends, skip } = at;
    if (together) for (const { move, p } of moves.together) visit(scale * p, after(s, move, bar, shape, ends), skip, NO_CHOICE);
    else {
      for (const { o, move, p } of moves.each) {
        visit(scale * p, after(s, move, bar, shape, ends), skip, () => ({ bar, shape, notes: o.notes, figure: o.figure?.id ?? null }));
      }
    }
  };
  /** A bar placed beat by beat: its next beat. */
  const nextBeat = (s: TuneState, bar: number, sub: number, target: readonly [number, number] | null, together: boolean, visit: ChainVisit<TuneChoice>) => {
    const shape = shapes[s.shape];
    if (!shape) return;
    const ends = sub === shape.beats.length - 1;
    const beat = shape.beats[sub]!;
    place(validOf(100 + beat, beatBy.get(beat) ?? [], s.last, ends ? target : null), s, 1, { bar, shape: s.shape, ends, skip: ends ? width - sub : 1 }, together, visit);
  };
  /** A bar that is fixed (the question's first, played again by a repeated opening), read once. */
  const readFixed = (placed: PlacedBar): FixedBar => {
    const index = shapes.findIndex((h) => h.cell === placed.cell && !h.tiedIn);
    const slots = placedSlots(placed);
    const own = placed.pitches.map((_, i) => i).filter((i) => placed.pitches[i] !== null && !slots[i]!.tiedFrom);
    const notes = own.map((i) => placed.pitches[i]!);
    const o = notes.length === 0 ? null : placementOf(notes, null, allowed, fresh);
    const leap = notes.length >= 2 && Math.abs(notes[1]! - notes[0]!) >= 3 ? Math.sign(notes[1]! - notes[0]!) : 0;
    const leadsOn = [shapes[index]!.sounding <= 1, endFlags[index], ...(o ? [o.ok, notes[0], leap, o.lead, notes.length === 1, o.lead === notes.length, o.tail, notes.at(-1), o.pendTail, o.altered, o.shows] : [])].join();
    return { index, o, leadsOn, choice: { bar: 0, shape: index, notes, figure: null, fixed: placed } };
  };
  const fixedBar = (s: TuneState, bar: number, fixed: FixedBar, visit: ChainVisit<TuneChoice>) => {
    const { index, o } = fixed;
    let next: number = FAILED;
    if ((s.flags & TIED) === 0 && !((s.flags & FEW) !== 0 && shapes[index]!.sounding <= 1)) {
      if (!o) next = barEnd(s, bar, index);
      else if (stepOk(o.notes[0]!, s.last)) {
        const move = moveOf(o, s.last);
        if (move) next = after(s, move, bar, index, true);
      }
    }
    visit(1, next, width, () => ({ ...fixed.choice, bar }));
  };
  /** Visits every option of a step: the bar's shapes each on its own, or the ones alike together (for the sums). */
  const options = (at: number, x: number, fixed: FixedBar | null, together: boolean, visit: ChainVisit<TuneChoice>) => {
    const s = decode(x);
    const bar = Math.floor(at / width);
    const sub = at % width;
    const target = targetOf(bar);
    const closing = bar % half === half - 1;
    if (sub > 0) return nextBeat(s, bar, sub, target, together, visit);
    if (fixed && (bar === 0 || (bar === half && form.opening === 'repeated'))) return fixedBar(s, bar, fixed, visit);
    const chances = cellChances[bar]![(s.flags & TIED) !== 0 ? 1 : 0]!;
    for (const [index, pc] of together ? chances.together : chances.each) {
      const shape = shapes[index]!;
      if (shape.tiedIn && (shape.slots[0]!.rest || s.last === null)) continue;
      if ((s.flags & FEW) !== 0 && shape.sounding <= 1) continue;
      if (shape.k === 0) {
        if (!closing) visit(pc, barEnd(s, bar, index), width, () => ({ bar, shape: index, notes: [], figure: null }));
        continue;
      }
      const whole = shape.k >= 2 ? (wholeBy.get(shape.k) ?? []) : [];
      const byWhole = whole.length > 0 && validOf(shape.k, whole, s.last, target).any;
      const ends = byWhole || shape.k === 1 || shape.beats.length === 1;
      const beat = shape.k === 1 ? 1 : shape.beats[0]!;
      const moves = byWhole ? validOf(shape.k, whole, s.last, target) : validOf(100 + beat, beatBy.get(beat) ?? [], s.last, ends ? target : null);
      place(moves, s, pc, { bar, shape: index, ends, skip: ends ? width : 1 }, together, visit);
    }
  };
  const length = 2 * half * width;
  const accept = (x: number) => {
    const { flags } = decode(x);
    return (allowed.fifths === 0 || (flags & ALTERED) !== 0) && (!needShown || (flags & SHOWN) !== 0);
  };
  // a state inside a bar stands for every cell with the same beats
  const standsFor = (x: number) => {
    const s = decode(x);
    return s.shape < 0 ? x : encode({ ...s, shape: alikeOf[s.shape]! });
  };
  return {
    width,
    model: (opening) => {
      const fixed = opening && readFixed(opening);
      return {
        leadsOn: fixed?.leadsOn ?? '',
        length,
        accept,
        each: (at, x, visit) => options(at, x, fixed, false, visit),
        alike: { each: (at, x, visit) => options(at, x, fixed, true, visit), of: standsFor },
      };
    },
  };
}

/** The bars a chain's choices make. */
function barsOf(choices: readonly TuneChoice[], cells: readonly Cell[]): PlacedBar[] {
  const bars: PlacedBar[] = [];
  let prev: number | null = null;
  for (let i = 0; i < choices.length; ) {
    const first = choices[i]!;
    if (first.fixed) {
      bars.push(first.fixed);
      prev = lastNoteOf(first.fixed) ?? prev;
      i++;
      continue;
    }
    const mine = [];
    while (i < choices.length && choices[i]!.bar === first.bar) mine.push(choices[i++]!);
    const tiedIn = first.shape % 2 === 1;
    const cell = cells[Math.floor(first.shape / 2)]!;
    const slots = placedSlots({ cell, tiedIn });
    const notes = mine.flatMap((c) => c.notes);
    const pitches: (number | null)[] = slots.map(() => null);
    let j = 0;
    slots.forEach((s, at) => {
      if (!s.rest && !s.tiedFrom) pitches[at] = notes[j++]!;
      else if (s.tiedFrom) pitches[at] = at === 0 ? prev : pitches[at - 1]!;
    });
    const bar: PlacedBar = { cell, pitches, figures: mine.flatMap((c) => (c.figure ? [c.figure] : [])), ...(tiedIn ? { tiedIn } : {}) };
    bars.push(bar);
    prev = lastNoteOf(bar) ?? prev;
  }
  return bars;
}

/** The chains of one pool with the first bar free, by what fixes them, and the sums of their steps, by what the steps from there on hold. */
interface ChainCache {
  readonly chains: Map<string, { readonly tune: TuneModel; readonly free: ExactChain<TuneChoice> }>;
  readonly layers: Map<string, Map<number, number>>;
  readonly ideas: Map<string, IdeaStock>;
}

/** AX-3 provisional: after this many draws refused in a row a level is too narrow for an idea, and the chain alone draws (rule 40). */
const IDEA_MISSES = 40;
/** The same where whole chords are asked: the chain does not look for the tunes and rhythms they need. */
const CHORDED_MISSES = 200;

/** What the tunes from ideas (rule 40) are made of in one key, meter and new thing. */
type IdeaStock = Pick<IdeaRequest, 'beat' | 'bar' | 'cells' | 'whole' | 'beats' | 'placed' | 'degree' | 'canMove' | 'asks' | 'jars' | 'memory'>;

/** How often a rhythm is drawn for a bar inside a phrase (rule 35), and for its last bar. */
export const insideWeight = (cell: Cell): number => cellWeight(cell) * (flowsOn(cell) ? FIT_WEIGHT : 1);
export const closingWeight = (cell: Cell, rest = 1): number => piecesOf(cell) * (endsLong(cell) ? FIT_WEIGHT * rest : 1);

/** AX-3 provisional: how much more often a rhythm is drawn that a bass and its chord go against, where that is asked. */
const CROSSED_WEIGHT = 12;

function ideaStock({ repo, taste }: Pick<PoolContext, 'repo' | 'taste'>, allowed: Allowed, fresh: NewThing, cells: readonly Cell[], twoHanded: boolean): IdeaStock {
  const { meter } = cells[0]!;
  const crossed = twoHanded ? strokesOf(meter, allowed) : [];
  const whole = placementsOf(repo.figures, allowed, fresh);
  const readable = new Set(allowed.notes);
  const names = new Map(repo.figures.filter((f) => allowed.fits(f)).map((f) => [f.steps.join(), f]));
  const seen = new Map<string, IdeaNotes | null>();
  const settled = taste && cells.some(settles);
  return {
    memory: ideaMemory(),
    beat: pulseOf(meter),
    bar: (4 * PPQ * meter.num) / meter.den,
    cells: cells.map((cell) => ({
      cell, slots: slotsOf(cell), shows: showsLength(cell, fresh), tied: endsTied(cell),
      inside: insideWeight(cell) * (crossed.some((strokes) => twoRhythms(slotsOf(cell), strokes)) ? CROSSED_WEIGHT : 1),
      closing: settled && !settles(cell) ? 0 : closingWeight(cell, taste?.rest),
    })),
    whole,
    beats: placementsOf(repo.beatFigures, allowed, fresh),
    placed: (notes) => {
      const key = notes.join();
      let found = seen.get(key);
      if (found === undefined) {
        const reads = notes.every((n, i) => readable.has(n) && (i === 0 || canMove(allowed, notes[i - 1]!, n)));
        seen.set(key, (found = reads ? placementOf(notes, names.get(notes.map((n) => n - notes[0]!).join()) ?? null, allowed, fresh) : null));
      }
      return found;
    },
    degree: allowed.degree,
    canMove: (from, to) => canMove(allowed, from, to),
    asks: (from, to) => fresh.steps.has(Math.abs(to - from)),
    jars: (from, to) => Math.abs(to - from) === 6 || Math.abs(semitoneIn(to, allowed) - semitoneIn(from, allowed)) === 6,
  };
}

/**
 * What the steps of a chain from a bar to its end depend on, so chains that differ only before that bar share their sums:
 * a repeated opening changes the bars up to its second playing and nothing after, a question's cadence nothing past the
 * question, and the bars that show the new value nothing past themselves. The answer is counted from the end, so forms of
 * another length share it too, all but its first bar, where a step in from the question does not count as shown.
 */
function layerKey(bar: number, left: number, half: number, c: { base: string; question: string; answer: string; showAt: number; opening: string }): string {
  const shown = c.showAt < 0 ? 0 : (c.showAt >= bar ? 2 * half - c.showAt : 0) * 100 + (half + c.showAt >= bar ? half - c.showAt : 0);
  return [c.base, left, c.answer, shown, ...(bar < half ? [half, c.question] : []), ...(bar === half ? ['first'] : []), bar <= half ? c.opening : ''].join('/');
}

/** What a draft costs where a left hand of notes together is to follow it (`unchorded`), and how many drafts a rhythm gets. */
function carriedBy(focus: Pick<Focus, 'chorded' | 'both' | 'wholeChords' | 'holds'>, allowed: Allowed, half: number, beat: number): { cost: (bars: readonly PlacedBar[]) => number; drafts: number } {
  const roots = focus.holds?.(allowed) ?? null;
  const asked = roots !== null || focus.chorded || (focus.both && focus.wholeChords);
  return { cost: (bars) => (asked ? unchorded(allowed, bars, half, beat, roots) : 0), drafts: roots ? MORE_DRAFTS : DRAFTS };
}

/**
 * One draw as the constrained chain of rule 22: the first pass's meter, form, cadences and the bar that shows the new value
 * (the same one in question and answer, rule 39) as `draw` takes them, then the cells and pitches of every bar drawn at
 * once from the chain, so the checks it holds never refuse. `random` picks what the chain is made for, `tuneRandom` the tune. A repeated opening draws the question's first
 * bar first, then the rest with that bar fixed in both places.
 */
function drawExact(random: Random, tuneRandom: Random, { repo, taste }: Pick<PoolContext, 'repo' | 'taste'>, allowed: Allowed, fresh: NewThing, cache: ChainCache, focus: Pick<Focus, 'name' | 'misses' | 'crossed' | 'chorded' | 'both' | 'wholeChords' | 'holds'>): Draw | string {
  const meters = [...new Set([...repo.cells, ...(repo.handCells ?? [])].map((c) => `${c.meter.num}-${c.meter.den}`))];
  const readable = meters.map((m) => [m, cellsFor(repo, allowed, m)] as const).filter(([, cs]) => cs.length > 0);
  const crossable = focus.crossed ? readable.filter(([m]) => m.endsWith('-4')) : readable;
  // 6/8 before its dotted quarter is read has no bar a song can end on
  const resting = taste ? crossable.filter(([, cs]) => cs.some(settles)) : [];
  const usable = resting.length > 0 ? resting : crossable;
  if (usable.length === 0) return 'no rhythm cell fits these note values';
  const showing = fresh.lengths.size + fresh.rests.size + fresh.marks.size > 0;
  const withNew = usable.filter(([, cs]) => !showing || cs.some((c) => showsLength(c, fresh)));
  if (withNew.length === 0) return 'no rhythm cell shows the new value';
  const [meterId, cells] = random.weighted(withNew.map((u) => [u, u[1].reduce((s, c) => s + piecesOf(c), 0)] as const));
  const [num, den] = meterId.split('-').map(Number) as [number, number];
  const form = random.weighted(repo.forms.map((f) => [f, f.from.pieces] as const));
  const chosen = chooseCadences(random, repo, allowed);
  if (typeof chosen === 'string') return chosen;
  const { question, answer, questionId } = chosen;
  const showAt = showing ? random.int(0, form.bars - (fresh.marks.has('tie') ? 2 : 1)) : -1;
  const base = [allowed.fifths, allowed.colour ?? allowed.minor, allowed.harmonic, meterId, focus.name].join('/');
  const chainOf = (tune: TuneModel, opening: PlacedBar | null) => {
    const model = tune.model(opening);
    return new ExactChain(model, (at) => {
      const layer = layerKey(Math.floor(at / tune.width), model.length - at, form.bars, { base, question: questionId, answer: answer.id, showAt, opening: model.leadsOn });
      let sums = cache.layers.get(layer);
      if (!sums) cache.layers.set(layer, (sums = new Map<number, number>()));
      return sums;
    });
  };
  if (focus.misses <= (focus.chorded || focus.holds ? CHORDED_MISSES : IDEA_MISSES)) {
    let stock = cache.ideas.get(base);
    if (!stock) cache.ideas.set(base, (stock = ideaStock({ repo, ...(taste ? { taste } : {}) }, allowed, fresh, cells, focus.crossed)));
    const carried = carriedBy(focus, allowed, form.bars, stock.beat);
    const as = (bars: readonly PlacedBar[]): Draw => ({ bars: [...bars], form, meter: { num, den }, cadences: [questionId, answer.id] });
    const tune = new IdeaComposer({
      ...stock, diminished: diminished(allowed), leads: leadsHome(allowed), half: form.bars, repeated: form.opening === 'repeated', question: question?.degrees ?? null, answer: answer.degrees,
      // a phrase closes on a long note: a new value no such bar writes is shown before it
      showAt: showAt === form.bars - 1 && !cells.some((c) => showsLength(c, fresh) && endsLong(c)) ? tuneRandom.int(0, form.bars - 2) : showAt,
      problem: (bars) => notesProblem(as(bars), allowed) ?? shownProblem(bars.slice(form.bars), allowed, fresh),
      dislike: (bars) => (taste ? -Math.log(suits(bars, allowed.degree, taste.moves)) : 0) + carried.cost(bars),
      drafts: carried.drafts,
    }, tuneRandom).compose();
    if (tune) {
      // a folk form decides itself how the answer opens (rule 40), so the pair is named for the tune made
      const [asked, answered] = [tune.bars[0]!, tune.bars[form.bars]!];
      const opening = asked.cell.id === answered.cell.id && asked.pitches.join() === answered.pitches.join() ? 'repeated' : 'new';
      return { ...as(tune.bars), form: repo.forms.find((f) => f.bars === form.bars && f.opening === opening) ?? form, chords: tune.chords };
    }
  }
  const key = [base, form.id, questionId, answer.id, showAt].join('/');
  let chains = cache.chains.get(key);
  if (!chains) {
    const tune = tuneModel(repo, allowed, fresh, cells, form, { question, answer }, showAt, taste);
    cache.chains.set(key, (chains = { tune, free: chainOf(tune, null) }));
  }
  let choices = sampleWithMotif(tuneRandom, chains.free, cells, allowed.degree, taste);
  if (!choices) return 'no tune keeps the checks';
  if (form.opening === 'repeated') {
    choices = sampleWithMotif(tuneRandom, chainOf(chains.tune, barsOf(choices, cells)[0]!), cells, allowed.degree, taste);
    if (!choices) return 'the repeated opening cannot follow the question';
  }
  return { bars: barsOf(choices, cells), form, meter: { num, den }, cadences: [questionId, answer.id] };
}

/** Why an answer does not show the level's new note or step (rule 39), or null. */
function shownProblem(answer: readonly PlacedBar[], allowed: Allowed, fresh: NewThing): string | null {
  if (fresh.steps.size === 0 && (fresh.notes.size === 0 || fresh.bothStaves)) return null;
  return placementOf(answer.flatMap(struckNotes), null, allowed, fresh).shows ? null : 'the answer does not show the new thing';
}

/** A bar's notes as struck: a tied note is one note to the ear. */
function struckNotes(bar: PlacedBar): number[] {
  const slots = placedSlots(bar);
  return bar.pitches.filter((p, i): p is number => p !== null && !slots[i]!.tiedFrom);
}

/** Whether the asked thing can show at all with these levels: the thing is in reach of the readable notes. */
function reachable(request: PoolRequest, allowed: Allowed, ladders: readonly Ladder[]): boolean {
  const level = levelOf(ladders, request.ladder).levels.find((l) => l.level === request.level)!;
  const rule = level.rule;
  if (rule.kind === 'intervals') return rule.steps.some((s) => allowed.notes.some((n) => allowed.notes.includes(n + s)));
  if (rule.kind === 'reading') return (rule.notes ?? []).some((n) => MADE_KEYS.some((k) => Array.from({ length: 70 }, (_, d) => spellIn(d, k)).includes(n)));
  return true;
}

/** The white keys of the first bass branch that grows from reading both staves (the position from C3 to G3): its id and level. */
function leftHandPosition(branches: readonly Ladder[], both: { readonly ladder: string; readonly level: number }): Record<string, number> {
  const bass = branches.find((l) => (l.branch?.after[both.ladder] ?? 0) >= both.level && l.levels[0]?.rule.kind === 'reading' && l.levels[0].rule.clef === 'bass');
  if (!bass) return {};
  const white = bass.levels.filter((l) => l.rule.kind === 'reading' && (l.rule.notes ?? []).every((n) => /^[A-G]\d$/u.test(n)));
  return { [bass.id]: Math.max(...white.map((l) => l.level)) };
}

/**
 * The company raised where the asked thing needs it (AX-3 provisional): an interval wider than the readable notes take
 * reading up the treble staff until it fits. Never above what the student is given explicitly.
 */
export function raisedLevels(request: PoolRequest, ladders: readonly Ladder[]): Record<string, number> {
  const levels = levelsFor(request, ladders);
  const branches = readingBranches(ladders);
  const explicit = readingGiven(request, ladders) || branches.some((l) => l.id === request.ladder);
  const raiseReading = (ladder: Ladder, level: number) => raiseTo(levels, { ...(ladder.branch?.after ?? {}), [ladder.id]: level });
  // the white keys of the treble staff the levels do not read yet, in teaching order
  const treble = branches.flatMap((ladder) => ladder.levels.filter((l) => l.rule.kind === 'reading' && l.rule.clef === 'treble' && (l.rule.notes ?? []).every((n) => /^[A-G]\d$/u.test(n))).map((l) => ({ ladder, level: l.level })));
  while (!explicit && !reachable(request, allowedAt(ladders, levels, 'RH'), ladders)) {
    const next = treble.find((t) => t.level > (levels[t.ladder.id] ?? 0));
    if (!next) break;
    raiseReading(next.ladder, next.level);
  }
  // a hands level beyond the right hand reads the bass staff, and two hands read both at once (rule 28)
  const thing = handsThingOf(ladders, request);
  const both = bothStavesAt(ladders);
  if (!explicit && thing !== null && thing !== 'right hand' && both) raiseTo(levels, { [both.ladder]: both.level });
  // two hands need the left hand's own position under the tune: the bass branch that grows from both staves
  if (!readingGiven(request, ladders) && both && (levels[both.ladder] ?? 0) >= both.level) raiseTo(levels, { ...leftHandPosition(branches, both), [request.ladder]: request.level });
  // the hands by turns rest a whole bar, the broken fifth and the second voice leap a fifth
  const raise = (id: string, holds: (rule: Ladder['levels'][number]['rule']) => boolean) => {
    const at = ladders.find((l) => l.id === id)?.levels.find((l) => holds(l.rule));
    if (at && request.levels?.[id] === undefined) levels[id] = Math.max(levels[id] ?? 0, at.level);
  };
  if (thing === 'hands by turns') raise('values', (rule) => rule.kind === 'values' && (rule.rests ?? []).includes('whole'));
  // four notes together reach from the lowest note of the left hand's position over an octave: it goes down to G2
  if (thing === 'four at once' && !readingGiven(request, ladders)) {
    const low = branches.find((l) => l.levels.some((at) => at.rule.kind === 'reading' && at.rule.notes?.includes('G2')));
    if (low) raiseTo(levels, { ...low.branch?.after, [low.id]: low.levels.find((at) => at.rule.kind === 'reading' && at.rule.notes?.includes('G2'))!.level });
  }
  if (thing === 'hands contrary' || thing === 'two voices') raise('intervals', (rule) => rule.kind === 'intervals' && rule.steps.includes(4));
  return levels;
}

/** What the drawn notes break: a key signature none of them uses, a tune that stands still, or a tune check. */
function notesProblem(drawn: Draw, allowed: Allowed): string | null {
  // a tied note is one note to the ear
  const notes = drawn.bars.flatMap((b) => {
    const slots = placedSlots(b);
    return b.pitches.filter((p, i): p is number => p !== null && !slots[i]!.tiedFrom);
  });
  if (allowed.fifths !== 0 && !notes.some((d) => allowed.altered(d))) return 'a key signature with no note it alters';
  if (notes.some((d, i) => i > 0 && widened(allowed, notes[i - 1]!, d))) return 'a step over the gap below the raised seventh';
  if (standsStill(drawn.bars.map((b) => b.pitches.filter((p) => p !== null).length))) return 'a tune that stands still';
  const dull = dullProblem(drawn.bars.map((b) => b.pitches.filter((p): p is number => p !== null)), allowed.notes.length);
  if (dull) return dull;
  // a minor question ending on the major's home note sounds major (rule 19)
  const questionEnd = lastNoteOf(drawn.bars[drawn.form.bars - 1]!);
  const other = majorHome(allowed);
  if (other !== 1 && questionEnd !== null && allowed.degree(questionEnd) === other) return 'a minor question ending on the major home note';
  return oldModeProblem(drawn, allowed) ?? tuneProblems(notes);
}

/** `AX-3 provisional:` how much of an old mode's tune before its last bar must lie on the home note's chord (`homeWeight`): on 32 tunes read blind this left out most of the weak ones and few of the fine. */
const OLD_MODE_HOME = 1 / 3;

/**
 * How far the bars before the last speak for the home chord, 0 to 1: each note weighs its length, twice on a bar's first beat and half
 * off the beat, and counts whole on the home note, 0.7 on its fifth and half on its third.
 */
function homeWeight(drawn: Draw, allowed: Allowed): number {
  const beat = pulseOf(drawn.meter);
  let all = 0, home = 0;
  for (const bar of drawn.bars.slice(0, -1)) {
    const slots = placedSlots(bar);
    for (const [i, p] of bar.pitches.entries()) {
      if (p === null) continue;
      const { tick, ticks } = slots[i]!;
      const weight = ticks * (tick === 0 ? 2 : tick % beat === 0 ? 1 : 0.5);
      all += weight;
      home += weight * ({ 1: 1, 3: 0.5, 5: 0.7 }[allowed.degree(p)] ?? 0);
    }
  }
  return all > 0 ? home / all : 0;
}

/** What keeps an old mode from being heard: a tune that speaks for another home, or the note that tells the mode never on a beat or never moving on by step, where the levels read it. */
function oldModeProblem(drawn: Draw, allowed: Allowed): string | null {
  if (!allowed.colour) return null;
  if (homeWeight(drawn, allowed) < OLD_MODE_HOME) return 'an old mode whose tune speaks for another home';
  const telling = TELLING_DEGREE[allowed.colour] + 1, beat = pulseOf(drawn.meter);
  const told = drawn.bars.some((b) => placedSlots(b).some(({ tick, tiedFrom }, i) => !tiedFrom && tick % beat === 0 && b.pitches[i] !== null && allowed.degree(b.pitches[i]!) === telling));
  if (!allowed.notes.some((d) => allowed.degree(d) === telling)) return null;
  const line = drawn.bars.flatMap((b) => { const slots = placedSlots(b); return b.pitches.filter((p, i): p is number => p !== null && !slots[i]!.tiedFrom); });
  const steps = line.some((d, i) => allowed.degree(d) === telling && Math.abs((line[i + 1] ?? d) - d) === 1);
  return told && steps ? null : 'an old mode without the note that tells it';
}

/** The checks of an instance written out (rule 10): the piece check, its demand, and the pair the phrase rules read back. */
function checkMade(
  made: { abc: string; meta: string; id: string; half: number; hand: 'RH' | 'LH'; request: PoolRequest | null; levels: Readonly<Record<string, number>>; ladders: readonly Ladder[] },
  context: PoolContext,
): { chart: Chart; profile: Profile; pair: Pair; tonal: TonalNumbers } | string {
  const { request, levels, half } = made;
  const check = checkPiece({ folder: null, abc: made.abc, meta: made.meta, levels: context.levels, styles: context.styles });
  const chart = check.compiled.chart;
  const error = check.diagnostics.find((d) => d.severity === 'error');
  if (!chart || error) return `the check: ${error?.message.replace(/^bar \d+, beat [\d.]+: /, '') ?? 'did not compile'}`;
  const profile = profileOf(chart, made.ladders);
  // a remake (no request) is not held to a level: its demand is what it finds (rule 30)
  if (request && profile.demand[request.ladder] !== request.level) return `does not show ${request.ladder} ${request.level}`;
  const above = request ? Object.entries(profile.demand).find(([l, d]) => l !== request.ladder && d > (levels[l] ?? 0)) : undefined;
  if (above || profile.beyond.length > 0) return 'needs more than the company';
  const read = pairsForPlay(chart, made.id);
  const pair = read[0];
  if (read.length !== 1 || !pair || pair.question.endsHome || !pair.answer.endsHome || pair.question.bars.from !== 0 || pair.question.bars.to !== half - 1 || pair.answer.bars.to !== 2 * half - 1) {
    return 'the phrase rules do not read one sure pair';
  }
  // rule 31: as tonal and as expected as the books' phrases, where their model is given
  const tonal = tonalNumbers(handNotes(chart, made.hand), context.tonal);
  const off = context.tonal ? tonalProblem(context.tonal, tonal) : null;
  return off ?? { chart, profile, pair, tonal };
}

/** Refuses a request no ladder can serve: an unknown ladder or level, or the ear ladder. */
function checkRequest(request: PoolRequest, ladders: readonly Ladder[]): void {
  const target = levelOf(ladders, request.ladder);
  if (!(MADE_LADDERS as readonly string[]).includes(target.kind)) throw new PoolRequestError(`the ${target.kind} ladder is asked by ear, not with written pairs`);
  if (!target.levels.some((l) => l.level === request.level)) throw new PoolRequestError(`${request.ladder} has no level ${request.level}`);
}

/** How likely a key is drawn: C three times as likely as another, a minor key as a major one other than C. */
const keyWeight = (k: Allowed) => (k.minor ? KEY_WEIGHT_MINOR : k.fifths === 0 ? KEY_WEIGHT_C : 1);

/** The old modes a taste asks for; without one a pair is in plain major or minor. */
const coloursOf = (taste: Taste | undefined): OldMode[] => (Object.keys(OLD_MODES) as OldMode[]).filter((m) => m !== 'locrian' && (taste?.modes.shares[m] ?? 0) > 0);

/**
 * The keys with their weights; where a taste is given each mode moves from its plain share towards the one asked, and what is asked
 * of an old mode no key can hold at these levels goes to the plain mode with its third.
 */
function keyChances(keys: readonly Allowed[], taste: Taste | undefined): (readonly [Allowed, number])[] {
  const modeOfKey = (k: Allowed): ModeName => modeOf(chartKey(k));
  const plain = keys.map((k) => [k, keyWeight(k)] as const);
  const among = new Map<ModeName, number>();
  for (const [k, w] of plain) among.set(modeOfKey(k), (among.get(modeOfKey(k)) ?? 0) + w);
  if (!taste || among.size < 2) return plain;
  const asked = new Map<ModeName, number>();
  for (const [name, share] of Object.entries(taste.modes.shares) as [ModeName, number][]) {
    const to = among.has(name) || name === 'major' || name === 'minor' ? name : OLD_MODES[name];
    asked.set(to, (asked.get(to) ?? 0) + share);
  }
  const usual = (among.get('major') ?? 0) + (among.get('minor') ?? 0);
  return plain.map(([k, w]) => {
    const name = modeOfKey(k), sum = among.get(name)!, before = k.colour || usual === 0 ? 0 : sum / usual;
    return [k, (w / sum) * (before + ((asked.get(name) ?? 0) - before) * taste.modes.weight)] as const;
  }).filter(([, w]) => w > 0);
}

/** The meta file of a made pair: a draft exercise of two phrases, its seed named. */
function madeMeta(id: string, level: number, play: { twoHands: readonly unknown[]; hand: string }, half: number, seed: string): string {
  return JSON.stringify({
    // a held left hand or a turn to it makes a two-hand piece
    id, title: id, level, status: 'draft', hands: play.twoHands.some(Boolean) ? ['RH', 'LH'] : [play.hand],
    phrases: [{ name: 'question', bars: [1, half] }, { name: 'answer', bars: [half + 1, 2 * half] }],
    styles: ['exercise'], tags: [],
    source: `made by the Pianor phrase generator (seed ${slug(seed)}); original`, license: 'CC0-1.0',
    generator: { kind: 'phrase-pair', seed: slug(seed) },
  });
}

/** What tells a pair from another: its tune and what the second hand plays. */
function pairSignature(drawn: Draw, { kind, held, turnAt }: Hands): string {
  const left = held ? [...held.bars, ...(held.voice ?? [])].map((b) => b.map((n) => n.notes.join('+')).join(',')).join('/') : '';
  return `${signatureOf(drawn.bars)}|${left}|${turnAt}|${kind ?? ''}`;
}

/**
 * `count` made pairs at the requested level (program-difficulty 4.2's `poolFor`), each checked; fewer when the
 * repository cannot make enough, with the reasons. The same request and context always give the same pairs.
 */
export function poolFor(request: PoolRequest, context: PoolContext): PoolResult {
  checkRequest(request, context.ladders);
  const levels = raisedLevels(request, context.ladders);
  const fresh = newThingOf(context.ladders, request);
  const ladders = context.ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind));
  const scorer = context.scorer ?? ESTIMATOR_SCORER;
  const band = bandOf(context, request, levels, scorer.id);
  const { hand, forced, oneHand, never, noTexture } = planFor(request, context, levels, fresh);
  if (never) return { pairs: [], held: 'none', refused: [{ reason: never, count: 1 }] };
  const focuses = focusesFor(request, context, levels, hand, fresh);
  const bothAllowed = hand === 'RH' && readingAllowed(readingBranches(context.ladders), levels).bothStaves;
  const mayJoin = bothAllowed && !oneHand;
  const kinds = texturesAllowed(context.ladders, levels);
  const tableLevel = Math.max(...context.levels.map((l) => l.level));
  const refused = new Map<string, number>();
  const refuse = (reason: string) => refused.set(reason, (refused.get(reason) ?? 0) + 1);
  const seen = new Set<string>();
  const pairs: MadePair[] = [];
  const shownBy: string[] = [];
  const { selfBand, wanted } = drawPlan(band, context, request.count);
  const maxAttempts = (context.maxAttempts ?? 400) * wanted;
  const cache: ChainCache = { chains: new Map(), layers: new Map(), ideas: new Map() };
  for (let attempt = 0; attempt < maxAttempts && pairs.length < wanted; attempt++) {
    const random = Random.derive(request.seed, 'made-pair', request.ladder, request.level, attempt);
    if (focuses.length === 0) {
      refuse('no key spells the new note');
      break;
    }
    const focus = nextFocus(focuses, request.count);
    const frame = focus.wide ? Random.derive(request.seed, 'made-wide', focus.name, focus.made, Math.floor(focus.misses / WIDE_REDRAWS)) : random;
    focus.misses++;
    const allowed = frame.weighted(keyChances(focus.keys, context.taste));
    const drawn = drawExact(frame, random, context, allowed, focus.fresh, cache, focus);
    if (typeof drawn === 'string') {
      refuse(drawn);
      continue;
    }
    const tune = notesProblem(drawn, allowed);
    if (tune) {
      refuse(tune);
      continue;
    }
    const hands = handsOf(random, context.ladders, levels, allowed, drawn, fresh.bothStaves || (mayJoin && wantsBoth(focus, random)), forced, { together: wantsTogether(focus, random, kinds), insists: focus.misses < missesOf(focus, forced) });
    if (!hands) {
      refuse(noTexture);
      continue;
    }
    const { held } = hands;
    const clash = held && handsProblem(drawn, held, allowed);
    if (clash) {
      refuse(clash);
      continue;
    }
    const signature = pairSignature(drawn, hands);
    if (seen.has(signature)) {
      refuse('a double');
      continue;
    }
    const id = `made-${request.ladder}-${request.level}-${slug(request.seed)}-${pairs.length + 1}`;
    const abc = abcOf(drawn.bars, drawn.meter, hand, id, allowed, hands, context.bpm ?? MADE_BPM);
    const meta = madeMeta(id, tableLevel, { twoHands: [hands.kind !== null], hand }, drawn.form.bars, request.seed);
    const checked = checkMade({ abc, meta, id, half: drawn.form.bars, hand, request, levels, ladders }, context);
    if (typeof checked === 'string') {
      refuse(checked);
      continue;
    }
    const { chart, profile, pair, tonal } = checked;
    if (context.avoid && melodiesOf(chart).some((m) => sharesWindow(m, context.avoid!))) {
      refuse('copies eight notes of a written piece');
      continue;
    }
    const load = scorer.load(chart);
    if (band && (load < band.low || load > band.high)) {
      refuse(OUTSIDE_BAND);
      if (outOfReach(context, pairs.length, refused.get(OUTSIDE_BAND)!)) return poolFor(request, withoutFound(context));
      continue;
    }
    seen.add(signature);
    focus.made++;
    focus.misses = 0;
    focus.both = null;
    focus.together = null;
    shownBy.push(focus.name);
    pairs.push({
      id,
      chart,
      pair,
      abc,
      meta,
      profile,
      load: { scorer: scorer.id, fitted: scorer.fitted, value: load },
      tonal,
      derivation: {
        seed: request.seed,
        attempt,
        form: drawn.form.id,
        meter: `${drawn.meter.num}/${drawn.meter.den}`,
        key: keyLabel(allowed),
        hand,
        levels,
        bars: derivedBars(drawn.bars),
        cadences: drawn.cadences,
        ...(drawn.chords ? { idea: true as const } : {}),
        texture: hands.kind,
        signature: signatureIn(allowed),
      },
    });
  }
  return { pairs: selfBand ? nearestMedian(pairs, request.count, shownBy, context.near) : pairs, held: heldBy(band, context, selfBand && pairs.length >= wanted), refused: [...refused.entries()].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count })) };
}

/** The roots of the chords the left hand can hold for a texture of two or three notes together, by key; null for another texture. */
function rootsHeld(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, forced: TextureKind | null): Focus['holds'] {
  const of = forced === 'chords' ? voicingsOf : forced === 'open-fifth' || forced === 'two-of-chord' ? twoOf : null;
  if (!of) return null;
  const known = new Map<Allowed, ReadonlySet<number>>();
  return (allowed) => {
    let roots = known.get(allowed);
    if (!roots) {
      const left = allowedAt(ladders, levels, 'LH', allowed);
      known.set(allowed, (roots = new Set(FOLLOWED.map(([root]) => root).filter((root) => of(left, root).length > 0))));
    }
    return roots;
  };
}

/** The level's new things a pair can show, each with its keys, from a start the seed picks, so few pairs asked at a time still go round them all (rule 36). */
function focusesFor(request: PoolRequest, context: PoolContext, levels: Readonly<Record<string, number>>, hand: 'RH' | 'LH', fresh: NewThing): Focus[] {
  const { ladders } = context;
  const forced = forcedTexture(ladders, request), kinds = texturesAllowed(ladders, levels);
  // new notes one key writes together turn up in every tune of it; the others are asked one by one
  const together = (context.keys ?? MADE_KEYS).map(writtenIn).some((written) => [...fresh.notes].every((n) => written.has(n)));
  const focuses = (fresh.notes.size > 0 && together ? [{ name: '', fresh }] : eachNewThing(fresh)).flatMap((one): Focus[] => {
    const near = keysAt(ladders, levels, hand, one.fresh, context.keys ?? MADE_KEYS, KEY_NOTES, coloursOf(context.taste));
    const wide = near.length === 0 && !context.keys;
    const keys = wide ? widerKeysAt(ladders, levels, hand, one.fresh) : near;
    return keys.length === 0 ? [] : [{ ...one, keys, wide, made: 0, misses: 0, both: null, together: null, crossed: forced === 'bass-and-chord', chorded: forced !== null && WHOLE_CHORDS.includes(forced), wholeChords: WHOLE_CHORDS.some((kind) => kinds.has(kind)), holds: rootsHeld(ladders, levels, forced) }];
  });
  if (focuses.length < 2) return focuses;
  const start = Random.derive(request.seed, 'made-focus', request.ladder, request.level).int(0, focuses.length - 1);
  return [...focuses.slice(start), ...focuses.slice(0, start)];
}

const OUTSIDE_BAND = 'load outside the band';

/** Whether the books' band is given up (rule 25): hardly any tune falls in it, so the search would go on for half a minute and end with none. A band the caller gives never is. */
const outOfReach = (context: PoolContext, inside: number, outside: number): boolean =>
  !context.band && inside + outside >= BAND_TRIES && inside < (inside + outside) * BAND_LEAST;

/** The context with no books' band (rule 25): its pairs hold their own (rule 27). */
export function withoutFound(context: PoolContext): PoolContext {
  const rest: { found?: FoundLoads } & Omit<PoolContext, 'found'> = { ...context };
  delete rest.found;
  return rest;
}

/** The band a pair's load must fall in: the one given, else the books' at its level and levels (rule 25), else none. */
function bandOf(context: PoolContext, request: PoolRequest, levels: Readonly<Record<string, number>>, scorer: string): { low: number; high: number } | undefined {
  return context.band ?? (context.found ? bandFor(context.found, request.ladder, request.level, levels, scorer) : undefined);
}

/** How many pairs to draw: the count, or `SELF_BAND_DRAW` times it where the pairs hold their own band (rule 27). */
function drawPlan(band: unknown, context: PoolContext, count: number): { selfBand: boolean; wanted: number } {
  const selfBand = !band && context.selfBand !== false;
  return { selfBand, wanted: selfBand ? count * SELF_BAND_DRAW : count };
}

/** What held the pairs' load inside the level (`PoolResult.held`). */
function heldBy(band: unknown, context: PoolContext, selfHeld: boolean): PoolResult['held'] {
  if (band) return context.band ? 'given' : 'books';
  return selfHeld ? 'self' : 'none';
}

/**
 * AX-3 provisional: a level with no band from the books draws three times the pairs asked and keeps
 * those nearest the median load, so the questions of one level are about as hard as each other.
 */
export const SELF_BAND_DRAW = 3;

/**
 * The `count` pairs whose load is nearest the median, in the order they were made; the earlier made wins a tie. Each way the
 * hands play (one hand, or each texture) is held apart, to its own median, in the share it was drawn: the scorer
 * weighs a second hand heavily (TODO in core_08), so its load would otherwise push every two-hand pair out of the band.
 * So is each new thing of the level (`shownBy`, rule 36): a note only a key of many flats writes would else be dropped as the hard one.
 */
export function nearestMedian(pairs: readonly MadePair[], count: number, shownBy: readonly string[] = [], near: ReadonlyMap<string, number> = new Map()): MadePair[] {
  if (pairs.length <= count) return [...pairs];
  const groups = new Map<string, number[]>();
  pairs.forEach((p, i) => {
    const group = `${playedBy(p)}/${shownBy[i] ?? ''}`;
    groups.set(group, [...(groups.get(group) ?? []), i]);
  });
  // each group's share of the count, the largest remainders rounded up
  const shares = [...groups.values()].map((among) => ({ among, exact: (count * among.length) / pairs.length }));
  const kept = shares.map((g) => Math.floor(g.exact));
  const byRemainder = shares.map((g, i) => ({ i, rest: g.exact - Math.floor(g.exact) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let left = count - kept.reduce((a, b) => a + b, 0), k = 0; left > 0; left--, k++) kept[byRemainder[k]!.i]!++;
  const keep = new Set(shares.flatMap((g, i) => nearest(pairs, g.among, kept[i]!, near.get(playedBy(pairs[g.among[0]!]!)))));
  return pairs.filter((_, i) => keep.has(i));
}

/** The way a pair's hands play, as its band is held: its texture, or `one` hand. */
const playedBy = (pair: MadePair): string => pair.derivation.texture ?? 'one';

const medianLoad = (pairs: readonly MadePair[]): number => pairs.map((p) => p.load.value).sort((a, b) => a - b)[Math.floor((pairs.length - 1) / 2)]!;

/** The median load of pairs by the way their hands play, for `PoolContext.near`. */
export function loadsOf(pairs: readonly MadePair[]): Map<string, number> {
  return new Map([...new Set(pairs.map(playedBy))].map((by) => [by, medianLoad(pairs.filter((p) => playedBy(p) === by))]));
}

function nearest(pairs: readonly MadePair[], among: readonly number[], count: number, to?: number): number[] {
  if (among.length === 0 || count <= 0) return [];
  const median = to ?? medianLoad(among.map((i) => pairs[i]!));
  return among
    .map((i) => ({ i, off: Math.abs(pairs[i]!.load.value - median) }))
    .sort((a, b) => a.off - b.off || a.i - b.i)
    .slice(0, count)
    .map((x) => x.i);
}

/** A derivation's bars from the placed ones. */
function derivedBars(bars: readonly PlacedBar[]): DerivedBar[] {
  return bars.map((b) => ({ cell: b.cell.id, figures: [...b.figures], pitches: [...b.pitches], ...(b.alters ? { alters: [...b.alters] } : {}), ...(b.tiedIn ? { tiedIn: true } : {}) }));
}

/**
 * One argument of a made pair changed (program-difficulty 3.4, core_21 rule 30): the same degrees in another key, another
 * rhythm cell in one bar (as many notes struck), another figure in one bar (on its first note), another second hand, or
 * the neighbours of the tune brought to a half step from their note.
 */
export type RemakeChange =
  | { readonly kind: 'key'; readonly fifths: number; readonly minor?: boolean }
  | { readonly kind: 'cell'; readonly bar: number; readonly cell: string }
  | { readonly kind: 'figure'; readonly bar: number; readonly figure: string }
  | { readonly kind: 'texture'; readonly texture: TextureKind | null }
  | { readonly kind: 'neighbours' };

/** A remake: the new pair and how far its demand moved on each ladder from the pair it was made from; or why it cannot be made. */
export type RemakeResult = { readonly ok: true; readonly pair: MadePair; readonly moved: Readonly<Record<string, number>> } | { readonly ok: false; readonly reason: string };

/** The struck slots of a cell: not a rest, not tied on from the slot before. */
const struckOf = (cell: Cell, tiedIn = false) => placedSlots({ cell, tiedIn }).map((slot, i) => (slot.rest || slot.tiedFrom ? -1 : i)).filter((i) => i >= 0);

/** A figure's steps from its first note, read from its name (`fig-u2-0-d1`: two up, the first again, one down). */
function stepsOfFigure(figure: string): number[] | null {
  const parts = figure.replace(/^fig-/u, '').split('-');
  const steps = parts.map((p) => (p === '0' ? 0 : /^[ud]\d+$/u.test(p) ? (p[0] === 'u' ? 1 : -1) * Number(p.slice(1)) : Number.NaN));
  return steps.every(Number.isFinite) ? steps : null;
}

/** The bars with one bar's cell or figure changed; a reason where the change does not fit the bar. */
function changedBars(bars: PlacedBar[], change: Extract<RemakeChange, { kind: 'cell' | 'figure' }>, cells: ReadonlyMap<string, Cell>): PlacedBar[] | string {
  const bar = bars[change.bar];
  if (!bar) return `no bar ${change.bar + 1}`;
  const struck = struckOf(bar.cell, bar.tiedIn);
  const notes = struck.map((i) => bar.pitches[i]!);
  let placed: PlacedBar;
  if (change.kind === 'cell') {
    const cell = cells.get(change.cell);
    if (!cell) return `no rhythm cell ${change.cell}`;
    if (`${cell.meter.num}/${cell.meter.den}` !== `${bar.cell.meter.num}/${bar.cell.meter.den}`) return 'the cell is in another meter';
    if (bar.tiedIn || endsTied(bar.cell) || endsTied(cell) || cell.lengths.some((l) => l.tie === true)) return 'a tie keeps the bar\'s cell';
    const into = struckOf(cell);
    if (into.length !== notes.length) return `the cell strikes ${into.length} notes, the bar ${notes.length}`;
    const pitches: (number | null)[] = cell.lengths.map(() => null);
    const alters = cell.lengths.map(() => 0);
    into.forEach((at, j) => {
      pitches[at] = notes[j]!;
      alters[at] = bar.alters?.[struck[j]!] ?? 0;
    });
    placed = { ...bar, cell, pitches, alters };
  } else {
    const steps = stepsOfFigure(change.figure);
    if (!steps) return `no figure ${change.figure}`;
    // the last note tied on into the next bar would join two pitches
    if (endsTied(bar.cell)) return 'a tie keeps the bar\'s notes';
    if (steps.length + 1 !== notes.length) return `the figure holds ${steps.length + 1} notes, the bar ${notes.length}`;
    const pitches = [...bar.pitches];
    struck.forEach((at, j) => (pitches[at] = j === 0 ? notes[0]! : notes[0]! + steps[j - 1]!));
    placed = { ...bar, pitches, alters: bar.pitches.map(() => 0), figures: [change.figure] };
  }
  return bars.map((b, i) => (i === change.bar ? placed : b));
}

/**
 * Every lower neighbour of the tune (a note a whole step below the note before and after it) raised by a half step, as a
 * chromatic neighbour is written; where it has none, or its sharp would be a double one (C sharp under D sharp in B major),
 * every upper neighbour lowered by one. Null where the tune has neither.
 */
function chromaticNeighbours(bars: readonly PlacedBar[], allowed: Allowed): PlacedBar[] | null {
  return neighboursCloser(bars, allowed, 1) ?? neighboursCloser(bars, allowed, -1);
}

/** The neighbours below their note raised (`by` 1), or those above it lowered (-1), or null for none. */
function neighboursCloser(bars: readonly PlacedBar[], allowed: Allowed, by: 1 | -1): PlacedBar[] | null {
  const struck = bars.flatMap((b, bar) => struckOf(b.cell, b.tiedIn).map((slot) => ({ bar, slot, note: b.pitches[slot]!, alter: b.alters?.[slot] ?? 0 })));
  const out = bars.map((b) => ({ ...b, alters: b.pitches.map((_, i) => b.alters?.[i] ?? 0) }));
  let moved = 0;
  struck.forEach(({ bar, slot, note, alter }, i) => {
    const before = struck[i - 1];
    const next = struck[i + 1];
    if (!before || before.note !== note + by || next?.note !== note + by || alter !== 0 || before.alter !== 0 || next.alter !== 0) return;
    // a note tied on would need its accidental in every slot it sounds in
    if (bars[bar]!.cell.lengths[slot]!.tie || allowed.base(note) === by || (semitoneIn(note + by, allowed) - semitoneIn(note, allowed)) * by !== 2) return;
    out[bar]!.alters[slot] = by;
    moved++;
  });
  return moved > 0 ? out : null;
}

/** The signature of a remake in another key: its mode kept, unless major or minor is asked for by name. */
const inKey = (from: Derivation['signature'], change: { readonly fifths: number; readonly minor?: boolean }): Derivation['signature'] =>
  signatureIn(change.minor === undefined ? { ...from, fifths: change.fifths, harmonic: false } : { fifths: change.fifths, minor: change.minor, harmonic: false });

/** The same degrees in another key: the shift of letters, up or down, that leaves the most notes readable. */
function keyShift(bars: readonly PlacedBar[], from: Derivation['signature'], to: Allowed): number {
  const up = (homeLetter(to) - homeLetter(from) + 7) % 7;
  const readable = new Set(to.notes);
  const notes = bars.flatMap((b) => b.pitches.filter((p): p is number => p !== null));
  const fits = (shift: number) => notes.filter((n) => readable.has(n + shift)).length;
  return up === 0 ? 0 : fits(up - 7) > fits(up) || (fits(up - 7) === fits(up) && 7 - up < up) ? up - 7 : up;
}

/**
 * A made pair made again with one argument changed (program-difficulty 3.4, core_21 rule 30): every other argument kept,
 * the second hand drawn again for the new tune where it has one. The remake is checked as a made pair is (the piece
 * check, the tune checks, one sure pair) but not held to a level: its demand is what the notes ask, and `moved` says
 * how far each ladder went. Pure; the same pair, change and context give the same remake.
 */
export function remake(made: MadePair, change: RemakeChange, context: PoolContext): RemakeResult {
  const d = made.derivation;
  const refuse = (reason: string): RemakeResult => ({ ok: false, reason });
  const cells = new Map([...context.repo.cells, ...(context.repo.handCells ?? [])].map((c) => [c.id, c] as const));
  const form = context.repo.forms.find((f) => f.id === d.form);
  if (!form) return refuse(`no form ${d.form}`);
  let bars: PlacedBar[] = [];
  for (const b of d.bars) {
    const cell = cells.get(b.cell);
    if (!cell) return refuse(`no rhythm cell ${b.cell}`);
    bars.push({ cell, pitches: [...b.pitches], ...(b.alters ? { alters: [...b.alters] } : {}), figures: [...b.figures], ...(b.tiedIn ? { tiedIn: true } : {}) });
  }
  const sig = change.kind === 'key' ? inKey(d.signature, change) : d.signature;
  const allowed = { ...allowedAt(context.ladders, d.levels, d.hand, sig), smooth: sig.harmonic };
  if (allowed.smooth) allowed.altered = heardBy(allowed);
  if (change.kind === 'key') {
    const shift = keyShift(bars, d.signature, allowed);
    bars = bars.map((b) => ({ ...b, pitches: b.pitches.map((p) => (p === null ? null : p + shift)) }));
  }
  if (change.kind === 'cell' || change.kind === 'figure') {
    const changed = changedBars(bars, change, cells);
    if (typeof changed === 'string') return refuse(changed);
    bars = changed;
  }
  if (change.kind === 'neighbours') {
    const changed = chromaticNeighbours(bars, allowed);
    if (!changed) return refuse('no neighbour to bring closer');
    bars = changed;
  }
  const [num, den] = d.meter.split('/').map(Number) as [number, number];
  const drawn: Draw = { bars, form, meter: { num, den }, cadences: [d.cadences[0], d.cadences[1]] };
  const tune = notesProblem(drawn, allowed);
  if (tune) return refuse(tune);
  const texture = change.kind === 'texture' ? change.texture : d.texture;
  const random = Random.derive(d.seed, 'remake', d.attempt, texture ?? 'one');
  // a remake may ask any texture: the hands ladder is opened to its top for the draw, the demand found says what it asks
  const handsTop = Math.max(0, ...context.ladders.filter((l) => l.kind === 'hands').flatMap((l) => l.levels.map((x) => x.level)));
  // and a second hand reads the bass staff: the reading level rises to both staves where it is below them, as for a hands request
  const both = bothStavesAt(context.ladders);
  const opened: Record<string, number> = { ...d.levels, ...(handsTop > 0 ? { hands: handsTop } : {}) };
  if (both) raiseTo(opened, { [both.ladder]: both.level, ...leftHandPosition(readingBranches(context.ladders), both) });
  const hands = texture === null ? ONE_HAND : handsOf(random, context.ladders, opened, allowed, drawn, true, texture, { exact: true, contrary: change.kind === 'texture' ? null : texturesAllowed(context.ladders, d.levels).has('broken-chord') });
  if (!hands || missesFifth(change, hands)) return refuse(`no ${texture} under this tune`);
  const clash = hands.held && handsProblem(drawn, hands.held, allowed);
  if (clash) return refuse(clash);
  const id = `${made.id}-${slug(remakeWord(change))}`;
  const abc = abcOf(bars, drawn.meter, d.hand, id, allowed, hands, context.bpm ?? MADE_BPM);
  const meta = madeMeta(id, Math.max(...context.levels.map((l) => l.level)), { twoHands: [hands.kind !== null], hand: d.hand }, form.bars, d.seed);
  const ladders = context.ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind));
  const checked = checkMade({ abc, meta, id, half: form.bars, hand: d.hand, request: null, levels: d.levels, ladders }, context);
  if (typeof checked === 'string') return refuse(checked);
  const scorer = context.scorer ?? ESTIMATOR_SCORER;
  const { chart, profile, pair, tonal } = checked;
  const moved = demandMoved(made.profile.demand, profile.demand);
  return {
    ok: true,
    moved,
    pair: {
      id, chart, pair, abc, meta, profile,
      load: { scorer: scorer.id, fitted: scorer.fitted, value: scorer.load(chart) },
      tonal,
      derivation: { ...d, key: keyLabel(allowed), bars: derivedBars(bars), texture: hands.kind, signature: sig, remade: { from: made.id, change } },
    },
  };
}

/** Whether a left hand asked to move to the fifth would hold the home note throughout in its place. */
const missesFifth = (change: RemakeChange, hands: Hands): boolean => change.kind === 'texture' && change.texture === 'home-fifth' && hands.kind !== 'home-fifth';

/** How far each ladder's demand went from one profile to another; the ladders that did not move left out. */
function demandMoved(from: Readonly<Record<string, number>>, to: Readonly<Record<string, number>>): Record<string, number> {
  const moved: Record<string, number> = {};
  for (const l of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const by = (to[l] ?? 0) - (from[l] ?? 0);
    if (by !== 0) moved[l] = by;
  }
  return moved;
}

/** The word a remake's id ends in. */
function remakeWord(change: RemakeChange): string {
  switch (change.kind) {
    case 'key':
      return `key ${change.fifths}${change.minor ? ' minor' : ''}`;
    case 'cell':
      return `bar ${change.bar + 1} ${change.cell}`;
    case 'figure':
      return `bar ${change.bar + 1} ${change.figure}`;
    case 'texture':
      return `hands ${change.texture ?? 'one'}`;
    case 'neighbours':
      return 'neighbours';
  }
}
