/**
 * MusicXML (score-partwise) to a chart, for analysis (ft_Y_04 slice 1, core_08): every sounding note keeps its time, pitch
 * and spelling, hand and voice, so the difficulty estimator and the learned model can score any engraved piece. Nothing a
 * score holds is refused for being beyond the game's notation (that is the game importer's job, slice 2): what this reader
 * leaves out or guesses is listed in `warnings`. Pure.
 *
 * Mapping: each staff of each part is a track; in a part of two or more staves the upper is the right hand and the others
 * the left, a part of one staff takes its hand from its clef. MusicXML voices become voices 1 to 4 of their track in the
 * order they appear. Divisions become ticks (480 a quarter). A measure lasts as long as its longest voice and at least its
 * time signature, unless it is a pick-up (`implicit="yes"`, or a first measure shorter than its time signature).
 */
import { changesTempo, tempoFromWords, tempoMapWith, wordKind } from '../chart/words.ts';
import { chordFingersUpright } from './chordFingers.ts';
import { groupedMeter, METER_SIGNS, meterName, PPQ, pulseTicks, sameMeter, ticksPerBar, type Meter } from '../chart/time.ts';
import { misfitBars } from '../chart/shortBars.ts';
import { spellingToMidi, type Spelling, type Step, STEPS } from '../chart/pitch.ts';
import { inMode, keyAlters, keyAt, MODE_COLOURS, sameKey, type KeyEntry, type KeyName, type ModeName } from '../chart/key.ts';
import { neighbourLetter, usesLower, usesUpper, type OrnamentKind } from '../chart/ornaments.ts';
import { chartSchema, type Chart, CHART_SCHEMA_VERSION, MAX_GRACE_GROUP } from '../chart/schema.ts';
import { isDynamic, isSudden } from '../chart/dynamics.ts';
import { withClefs, type ClefChange } from '../chart/clefs.ts';
import type { Direction, Hairpin } from '../chart/directions.ts';
import { chordNameOf } from '../chart/chordSymbols.ts';
import { chordsOfSymbols } from '../backing/chordNames.ts';
import type { OctaveLine } from '../chart/octaveLines.ts';
import { barRepeatProblem, restRunProblem } from '../chart/barSigns.ts';
import { atBarStart, inRoadOrder, roadProblem, upbeatProblem, type RoadMark, type RoadSign } from '../chart/roadMap.ts';
import { glissandosOf } from '../chart/glissando.ts';
import { opposedMark, sortedMarks, type Articulation } from '../chart/articulations.ts';
import { child, childAt, childrenOf, parseXml, textOf, XmlError, type XmlElement } from './xml.ts';
import type { ZipEntry } from './zip.ts';
import { placeBar, type BarSign, type BarStaff, type Span } from './barPlacer.ts';

/**
 * Where the printed score breaks and marks its sections, by bar (0-based, as the chart's bars), from the first part: the bars
 * that start a page and a system (the first bar always does), the bars a double bar line, a final bar line or a repeat
 * sign ends a section after, and the rehearsal marks. The PDF import cuts a long score into song parts by them (slice 6).
 */
export interface ScoreMarks {
  readonly pageStarts: number[];
  readonly systemStarts: number[];
  readonly sectionEnds: number[];
  /** Bars whose first part prints a time signature, a restated one too: in a book a number starts so (core_08 rule 22). */
  readonly meterShown?: number[];
  /**
   * Bars whose printed measure number skips one or more after the one before (5 after 3): the reader lost a measure
   * there (Audiveris keeps the numbers of what it read, Czerny Op. 599 Nos 69 and 97). Numbers that are not plain
   * integers (an implicit `X8`) are passed over (ft_Y_04.AC46).
   */
  readonly numberGaps?: number[];
  /**
   * Bars where an 8va or 8vb sign starts, on any staff. Audiveris writes the sign but not how far its line reaches:
   * the notes up to its early stop are at the height they sound and the rest an octave off (ft_Y_04.AC50).
   */
  readonly octaveShifts?: number[];
  /**
   * Bars where a one-staff part that starts late in the movement comes in while the piano part only rests: a further
   * item of the print glued on (Beyer Op. 101 No. 64 and the right-hand exercise line on the next page; ft_Y_04.AC54).
   */
  readonly lateParts?: number[];
  /**
   * Bars that start a system whose measures' widths fall short of the system's width by more than `SHORT_SYSTEM`: the
   * reader left a measure out and numbered on (Audiveris drops a measure it found only whole notes in, or none: Beyer
   * Op. 101 Nos 70 and 71). Read from the widths and margins the reader writes; a score without them has none (ft_Y_04.AC60).
   */
  readonly shortSystems?: number[];
  /**
   * Bars no wider than `COURTESY_KEY` that end a system before one opening with a new key: the courtesy key printed at
   * a system's end, read as a bar of its own (Beyer Op. 101 Nos 80 and 81, ft_Y_04.AC62).
   */
  readonly courtesyBars?: number[];
  /**
   * Bars that end with a final barline (light-heavy, with no repeat sign or ending): where a number of a book ends, also
   * where the reader missed the next number's time signature (Gurlitt Op. 82 Nos 37 and 40, core_08 rule 22).
   */
  readonly finalBars?: number[];
  /**
   * Bars where the reader gives the piano's staves different keys, or a key to one staff only: the print has one key for
   * both (Beyer Op. 101 Nos 81, 82 and 83, where a hand's notes took the wrong sharps or flats, ft_Y_04.AC61).
   */
  readonly staffKeys?: number[];
  /** Bars where a lost dot was put back though a lost rest would explain the bar as well (ft_Y_04.AC68). */
  readonly guessedDots?: number[];
  /** Bars the reader starts a new printed page at (`pageStarts` also counts the movement's first bar, wherever it is). */
  readonly newPages?: number[];
  readonly rehearsals: { bar: number; text: string }[];
}

/** `partNames` gives each track the name its part has in the part list (`p2s1`: "Solo guitar"), for choosing a hand's part. */
export type MusicXmlResult = { ok: true; chart: Chart; warnings: string[]; marks: ScoreMarks; partNames?: Record<string, string> } | { ok: false; reason: string };

/**
 * `AX-3 provisional:` how far (tenths of a staff space, 10 to a space) a system's measures may fall short of its width.
 * Measured on Audiveris's readings of Beyer Op. 101 pages 40-43, 50 and 51: whole systems agree within 4; the two
 * that lost a measure fall short by 76 and 84, the narrowest printed measure being about 60.
 */
export const SHORT_SYSTEM = 20;
/**
 * `AX-3 provisional:` the room a courtesy key takes at a system's end, in tenths, which the reader leaves out of the
 * measures' widths or reads as a bar of its own. Measured on Audiveris's reading of Beyer Op. 101 page 56: a change to
 * one sharp left its system 40 short, another became a bar 39 wide.
 */
export const COURTESY_KEY = 50;
/** MusicXML's own default when a score names no tempo. */
export const DEFAULT_BPM = 120;

const BEAT_UNITS: Readonly<Record<string, number>> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125 };

type Pitch = Spelling & { step: Step };
interface RawNote extends Pitch {
  track: string;
  xmlVoice: string;
  measure: number;
  /** Start and end inside the measure, in ticks. */
  start: number;
  end: number;
  tie: boolean;
  finger?: number;
  /** Staccato, accent and fermata as printed on the note (core_09.AC79). */
  marks?: Articulation[];
  /** Its ornament sign (core_09.AC60): the chart adds the neighbour notes, spelled in the key and the bar. */
  ornament?: OrnamentKind;
  /** The wavy line of a rolled chord (core_09.AC95), and an accidental printed as a reminder (core_09.AC96). */
  rolled?: true;
  courtesy?: true;
  /** A glissando or slide starts here (core_09.AC98). */
  gliss?: true;
  /** A breath mark stands after it (core_09.AC127). */
  breath?: true;
  /** The beam group it is in (by staff), and whether it carries a time modification (a tuplet as written). */
  beam?: number;
  timed?: boolean;
  /** Dotted, with a 3:2 (or 6:4) time modification and no tuplet sign: the reader's way of losing the dot (`dotTuplets`). */
  dotShrunk?: boolean;
  /** Where the head sits and the stem ends, in tenths up from the staff's top line, and which way the stem goes (`fingerHeads`). */
  headY?: number;
  stem?: { y: number; up: boolean };
  print?: Printed;
}
/** A sign as printed: its place across its measure in tenths, and the length its type shows, its dot apart (`misplacedBars`). */
interface Printed {
  x: number;
  base: number;
  dotted: boolean;
  timed: boolean;
}
interface RawGrace extends Pitch {
  slash: boolean;
  /** The main note it goes before, an index into the notes. */
  main: number;
  /** Its place in the run of graces before that note, 0 first. */
  order: number;
}
interface RawRest {
  track: string;
  xmlVoice: string;
  measure: number;
  start: number;
  end: number;
  /** A whole-measure rest (`<rest measure="yes"/>`): printed, or Audiveris's filler where a part is not in a system. */
  whole?: boolean;
  /** Written with one dot (`falseRestDots` may take it off). */
  dotted?: boolean;
  print?: Printed;
}
interface Mark<T> {
  measure: number;
  at: number;
  value: T;
}
type Key = KeyName;

/** The mode a MusicXML key names; major where it names none, or one of no signature. */
function modeWritten(word: string | undefined): ModeName {
  if (word === 'aeolian') return 'minor';
  return word !== undefined && Object.hasOwn(MODE_COLOURS, word) ? word as ModeName : 'major';
}

/** The words a score writes for the signs of the road (core_09.AC91). */
const ROAD_WORDS = { capo: /(?<![\w.])D(?:\.\s*)?C\b|\bda\s*capo\b/i, segno: /(?<![\w.])D(?:\.\s*)?S\b|\bdal\s+segno\b/i, toCoda: /\b(?:to|al)\s+coda\b/i, coda: /^\W*coda\W*$/i, fine: /^\W*(?:al\s+)?fine\W*$/i };

/** The sign of the road a `<direction>` or `<sound>` writes, by its words, its drawn signs and what it says for playing. */
function roadSignOf(text: string, drawn: ReadonlySet<string>, sound: Readonly<Record<string, string>>): RoadSign | undefined {
  const jump = sound.dacapo !== undefined || ROAD_WORDS.capo.test(text) ? 'D.C.' : sound.dalsegno !== undefined || ROAD_WORDS.segno.test(text) ? 'D.S.' : undefined;
  if (jump) return /\bfine\b/i.test(text) ? `${jump} al Fine` : /\bcoda\b/i.test(text) ? `${jump} al Coda` : jump;
  if (sound.tocoda !== undefined || ROAD_WORDS.toCoda.test(text)) return 'toCoda';
  if (sound.fine !== undefined || ROAD_WORDS.fine.test(text)) return 'fine';
  if (sound.coda !== undefined || drawn.has('coda') || ROAD_WORDS.coda.test(text)) return 'coda';
  return sound.segno !== undefined || drawn.has('segno') ? 'segno' : undefined;
}

/** What was left out or guessed, each once with how often. */
class Warnings {
  private readonly counts = new Map<string, number>();
  add(text: string): void {
    this.counts.set(text, (this.counts.get(text) ?? 0) + 1);
  }
  list(): string[] {
    return [...this.counts].map(([text, n]) => (n > 1 ? `${text} (${n} times)` : text));
  }
}

const num = (el: XmlElement | undefined): number | undefined => {
  const t = textOf(el);
  if (t === '') return undefined;
  const v = Number(t);
  return Number.isFinite(v) ? v : undefined;
};

function readPitch(el: XmlElement | undefined, warn: Warnings): Pitch | undefined {
  const step = textOf(child(el, 'step')).toUpperCase() as Step;
  const octave = num(child(el, 'octave'));
  if (!STEPS.includes(step) || octave === undefined || !Number.isInteger(octave) || octave < -1 || octave > 9) return undefined;
  let alter = num(child(el, 'alter')) ?? 0;
  if (!Number.isInteger(alter)) {
    warn.add('microtones rounded to the nearest semitone');
    alter = Math.round(alter);
  }
  alter = Math.max(-2, Math.min(2, alter));
  const midi = spellingToMidi({ step, alter, octave });
  return midi >= 0 && midi <= 127 ? { step, alter, octave } : undefined;
}

/** MusicXML's articulation elements as the chart's marks. */
const ARTICULATION_ELEMENTS: Readonly<Record<string, readonly Articulation[]>> = {
  staccato: ['staccato'], staccatissimo: ['staccatissimo'], tenuto: ['tenuto'], 'detached-legato': ['staccato', 'tenuto'],
  accent: ['accent'], 'strong-accent': ['marcato'],
};

/** The touch, accent and fermata marks of a note (core_09.AC79): a strong accent is a marcato, and `detached-legato` a dot with a line. */
function articulationsOf(el: XmlElement): Articulation[] {
  const marks = new Set<Articulation>();
  for (const notations of childrenOf(el, 'notations')) {
    if (child(notations, 'fermata')) marks.add('fermata');
    for (const a of childrenOf(notations, 'articulations')) {
      for (const mark of childrenOf(a)) {
        for (const kind of ARTICULATION_ELEMENTS[mark.name] ?? []) if (!opposedMark(kind, marks)) marks.add(kind);
      }
    }
  }
  return [...marks];
}

/** MusicXML's ornament elements as the chart's signs: `mordent` is the lower mordent, `inverted-mordent` the upper. */
const ORNAMENT_ELEMENTS: Readonly<Record<string, OrnamentKind>> = { 'trill-mark': 'trill', mordent: 'lowerMordent', 'inverted-mordent': 'upperMordent', turn: 'turn' };

/** A note's articulations, ornament sign, roll and courtesy accidental, each only when it has one. */
function signsOf(el: XmlElement): Pick<RawNote, 'marks' | 'ornament' | 'rolled' | 'courtesy' | 'gliss' | 'breath'> {
  const marks = articulationsOf(el);
  const ornament = ornamentOf(el);
  const rolled = childrenOf(el, 'notations').some((n) => child(n, 'arpeggiate'));
  const breath = childrenOf(el, 'notations').some((n) => childrenOf(n, 'articulations').some((a) => child(a, 'breath-mark')));
  const gliss = childrenOf(el, 'notations').some((n) => [...childrenOf(n, 'glissando'), ...childrenOf(n, 'slide')].some((g) => g.attrs.type === 'start'));
  const printed = child(el, 'accidental')?.attrs;
  const courtesy = printed?.cautionary === 'yes' || printed?.parentheses === 'yes';
  return { ...(marks.length > 0 ? { marks } : {}), ...(ornament ? { ornament } : {}), ...(rolled ? { rolled } : {}), ...(courtesy ? { courtesy } : {}), ...(gliss ? { gliss } : {}), ...(breath ? { breath } : {}) };
}

/** Stands for a glissando until its last note is known (`settleSigns`). */
const SLIDE_READ = 0;

/**
 * The signs that need their neighbours: a glissando gets the distance to the note after it (core_09.AC98), one that does not go
 * from one single note right to the next over some keys is left out, said once; a roll printed on one note of its chord is
 * on every note of it, one on a single note on none (core_09.AC95).
 */
function settleSigns(r: ScoreReader, notes: Chart['notes']): void {
  const voices = new Map<string, Chart['notes']>();
  const at = (n: Chart['notes'][number], tick: number) => voices.get(`${n.track}/${n.voice}/${tick}`) ?? [];
  for (const n of notes) voices.set(`${n.track}/${n.voice}/${n.tick}`, [...at(n, n.tick), n]);
  for (const chord of voices.values()) {
    if (!chord.some((n) => n.rolled)) continue;
    for (const n of chord) {
      if (chord.length > 1) n.rolled = true;
      else delete n.rolled;
    }
  }
  for (const n of notes) if (n.gliss !== undefined) n.gliss = (at(n, n.tick + n.dur)[0]?.midi ?? n.midi) - n.midi;
  const good = new Set(glissandosOf({ notes }).map((g) => notes[g.from]!));
  for (const n of notes) {
    if (n.gliss === undefined || good.has(n)) continue;
    delete n.gliss;
    r.warn.add('glissandos that do not go from one note right to the next left out');
  }
}

/** The ornament sign of a note (core_09.AC60), the first when it has several. */
function ornamentOf(el: XmlElement): OrnamentKind | undefined {
  for (const notations of childrenOf(el, 'notations')) {
    for (const group of childrenOf(notations, 'ornaments')) {
      for (const mark of childrenOf(group)) if (ORNAMENT_ELEMENTS[mark.name]) return ORNAMENT_ELEMENTS[mark.name];
    }
  }
  return undefined;
}

/** The chart's grace notes: each run before its note as one group in playing order (core_09.AC60), checked against the chord. */
function chartGraces(r: ScoreReader, notes: Chart['notes']): NonNullable<Chart['graces']> {
  // the chart's main note of a grace is the lowest note its voice starts at that tick
  const lowest = new Map<string, number>();
  for (const x of notes) {
    const key = `${x.track}/${x.voice}/${x.tick}`;
    lowest.set(key, Math.min(lowest.get(key) ?? Infinity, x.midi));
  }
  const graces: NonNullable<Chart['graces']> = [];
  const runOf = new Map<string, number>();
  for (const g of r.graces) {
    const main = notes[g.main]!;
    const spelling = { step: g.step, alter: g.alter, octave: g.octave };
    const midi = spellingToMidi(spelling);
    const key = `${main.track}/${main.voice}/${main.tick}`;
    const group = graces.filter((o) => o.track === main.track && o.voice === main.voice && o.tick === main.tick);
    const last = !r.graces.some((o) => o.main === g.main && o.order === g.order + 1);
    // a run's later graces join its group; a grace of another run on the same note (a second voice's) is left out
    if (group.length > 0 && (g.order === 0 || runOf.get(key) !== g.main)) r.warn.add('a second grace note on one note left out');
    else if (last && midi === lowest.get(key)) r.warn.add("grace notes on the main note's own pitch left out");
    else if (group.at(-1)?.pitch.midi === midi) r.warn.add('a grace note of the pitch of the grace before it left out');
    else {
      runOf.set(key, g.main);
      graces.push({ track: main.track, voice: main.voice, tick: main.tick, pitch: { midi, spelling }, slash: g.slash });
    }
  }
  return graces;
}

/** The key map of the reading, and the ornaments (`{ ornaments }` only when there are any), spelled in it. */
function keysAndOrnaments(r: ScoreReader, notes: Chart['notes'], at: (mk: { measure: number; at: number }) => number) {
  const keyMap = changeMap(
    r.keys.map((mk) => ({ tick: at(mk), value: mk.value })),
    // no key signature before the first one written is C: a key first written later is a change there (Beyer Op. 101
    // No. 56, where the reader put a flat on the second system only, ft_Y_04.AC58), not the key from the start
    r.keys.find((k) => at(k) === 0)?.value ?? { fifths: 0, mode: 'major' },
    sameKey,
  );
  const found = chartOrnaments(r, notes, keyMap);
  return { keyMap, ornaments: found.length > 0 ? { ornaments: found } : {} };
}

/** The neighbour keys the ornaments sound. */
const ornamentMidis = (ornaments: NonNullable<Chart['ornaments']>): number[] => ornaments.flatMap((o) => [o.upper?.midi, o.lower?.midi].filter((m): m is number => m !== undefined));

/**
 * The chart's ornaments of the read notes (core_09.AC60): each sign on a single note gets the neighbour notes it uses, a
 * step above or below, spelled as the bar has it (the last note of that letter and octave before it in its staff, else
 * the key). A sign on a chord, or one whose neighbour sounds no higher (lower) than its note, is left out and said.
 */
function chartOrnaments(r: ScoreReader, notes: Chart['notes'], keyMap: readonly (KeyEntry & { mode?: string })[]): NonNullable<Chart['ornaments']> {
  const out: NonNullable<Chart['ornaments']> = [];
  r.notes.forEach((raw, i) => {
    if (!raw.ornament) return;
    const main = notes[i]!;
    if (notes.some((o, j) => j !== i && o.track === main.track && o.voice === main.voice && o.tick === main.tick)) return r.warn.add('ornament signs on a chord left out');
    const spell = (dir: 1 | -1) => {
      const letter = neighbourLetter(main.spelling, dir);
      const before = notes.filter((o) => o.track === main.track && o.bar === main.bar && o.tick < main.tick && o.spelling.step === letter.step && o.spelling.octave === letter.octave).sort((a, b) => a.tick - b.tick).pop();
      const spelling = { ...letter, alter: before ? before.spelling.alter : keyAlters(keyAt(keyMap, main.tick).fifths)[letter.step] };
      return { midi: spellingToMidi(spelling), spelling };
    };
    const upper = usesUpper(raw.ornament) ? spell(1) : undefined;
    const lower = usesLower(raw.ornament) ? spell(-1) : undefined;
    if ((upper && upper.midi <= main.midi) || (lower && lower.midi >= main.midi)) return r.warn.add('ornament signs whose neighbour note is the same key left out');
    out.push({ track: main.track, voice: main.voice, tick: main.tick, kind: raw.ornament, ...(upper ? { upper } : {}), ...(lower ? { lower } : {}) });
  });
  return out;
}

/** A dotted note with a 3:2 (or 6:4) time modification and no tuplet sign: the modification takes the dot away (`dotTuplets`). */
function dotShrunkOf(el: XmlElement): { dotShrunk?: true } {
  const ratio = (num(childAt(el, 'time-modification', 'actual-notes')) ?? 0) / (num(childAt(el, 'time-modification', 'normal-notes')) ?? 1);
  const shrunk = ratio === 1.5 && childrenOf(el, 'dot').length === 1 && !childrenOf(el, 'notations').some((n) => childrenOf(n, 'tuplet').length > 0);
  return shrunk ? { dotShrunk: true } : {};
}

/** A sign's place and printed length, where the score gives both; more than one dot is left to the other mends. */
function printedOf(el: XmlElement): { print?: Printed } {
  const x = Number(el.attrs['default-x'] ?? NaN);
  const quarters = TYPE_QUARTERS[textOf(child(el, 'type'))];
  const dots = childrenOf(el, 'dot').length;
  if (!Number.isFinite(x) || quarters === undefined || dots > 1) return {};
  return { print: { x, base: quarters * PPQ, dotted: dots === 1, timed: child(el, 'time-modification') !== undefined } };
}

/** A chord's marks are every note's (core_09.AC79): MusicXML prints them on one note of the chord, mostly the first. */
function chordMarks(r: ScoreReader): void {
  const chords = new Map<string, RawNote[]>();
  for (const n of r.notes) {
    const key = `${n.measure}|${n.track}|${n.xmlVoice}|${n.start}`;
    chords.set(key, [...(chords.get(key) ?? []), n]);
  }
  for (const notes of chords.values()) {
    const marks = sortedMarks(new Set(notes.flatMap((n) => n.marks ?? [])));
    if (marks.length > 0) for (const n of notes) n.marks = marks;
  }
}

/** Everything read from the parts, before it is laid out as bars and tracks. */
class ScoreReader {
  readonly warn = new Warnings();
  readonly notes: RawNote[] = [];
  readonly graces: RawGrace[] = [];
  readonly rests: RawRest[] = [];
  readonly meters: Mark<Meter>[] = [];
  readonly keys: Mark<Key>[] = [];
  readonly tempos: (Mark<{ bpm: number; exact: boolean }> & { part: number })[] = [];
  readonly repeatStarts: number[] = [];
  readonly repeatEnds: number[] = [];
  /** Dynamic marks by staff, for the first note of that staff from their place on. */
  /** The dynamic marks, and the hairpins' starts and ends among them (`WEDGES`), so both move with their notes. */
  readonly dynamics: { track: string; measure: number; at: number; value: string }[] = [];
  /** The words the game knows (core_09.AC88), as printed. */
  /** Where the sustain pedal goes down and comes up (core_09.AC100); both at a change. */
  readonly octaves: { track: string; measure: number; at: number; kind: OctaveLine | 'stop' }[] = [];
  readonly pedals: { track: string; measure: number; at: number; down: boolean; up: boolean }[] = [];
  /** Chord symbols (core_09.AC104), by the name the chart keeps. */
  readonly chords: { track: string; measure: number; at: number; name: string }[] = [];
  readonly words: { track: string; measure: number; at: number; text: string }[] = [];
  /** The measures a staff prints as a bar repeat sign (core_09.AC93), and how many measures back the notes they repeat stand. */
  readonly similes: { track: string; measure: number; back: number }[] = [];
  /** The signs still open in the part being read, by staff. */
  readonly openSimiles = new Map<string, number>();
  /** The rests of many bars of the lead part (core_09.AC94). */
  readonly restRuns: { startBar: number; endBar: number }[] = [];
  /** Slurs as the indexes of their first and last note. */
  readonly slurs: { start: number; end: number }[] = [];
  /**
   * Slurs started and not yet stopped, by part and slur number (MusicXML pairs them so, across voices and staves). Some
   * files use one number in both staves at once: then an end belongs to the start in its own voice.
   */
  readonly openSlurs = new Map<string, number[]>();
  /** The starts and ends of the endings' brackets (core_09.AC45) as written, each by its number ("1", "1, 2"). */
  readonly endings: { number: string; bar: number; start: boolean }[] = [];
  readonly pageStarts = new Set<number>([0]);
  readonly systemStarts = new Set<number>([0]);
  readonly sectionEnds = new Set<number>();
  readonly finalBars = new Set<number>();
  readonly meterShown = new Set<number>();
  readonly numberGaps = new Set<number>();
  readonly lateParts = new Set<number>();
  readonly newPages = new Set<number>();
  readonly octaveShifts = new Set<number>();
  readonly shortSystems = new Set<number>();
  readonly courtesyBars = new Set<number>();
  readonly staffKeys = new Set<number>();
  readonly guessedDots = new Set<number>();
  /** Each system of the first part read whole: its first measure, its measures' widths, and how far they fall short. */
  private readonly systems: { first: number; widths: number[]; shortfall: number }[] = [];
  /** The page's width less its margins, in tenths, when the score gives it; then each system's start, width and measures. */
  pageSpan: number | undefined;
  private system: { first: number; margins: number | undefined; widths: (number | undefined)[] } | undefined;
  private margins: number | undefined;
  private lastNumber: number | undefined;
  readonly rehearsals: { bar: number; text: string }[] = [];
  readonly clefs = new Map<string, 'treble' | 'bass'>();
  readonly trackOrder: string[] = [];
  readonly staves = new Map<number, number>();
  /** Each staff's clef where the reading has got to (`clefs` keeps the first). */
  readonly clefNow = new Map<string, 'treble' | 'bass'>();
  /** The signs of the road (core_09.AC91), where they are written. */
  readonly road: { measure: number; at: number; sign: RoadSign }[] = [];
  /** Every clef after a staff's first, where it stands (core_09.AC90). */
  readonly clefChanges: { track: string; measure: number; at: number; clef: 'treble' | 'bass' }[] = [];
  /** Each measure's printed width in tenths, where the first part gives it. */
  readonly widths = new Map<number, number>();
  /** Content length per measure, in ticks, over every part. */
  readonly contentLength: number[];
  readonly implicit: boolean[];

  // the place being read
  private part = 0;
  /** The part whose layout, measure numbers, keys, meters and barlines are read: the piano part (see `leadPart`). */
  lead = 0;
  private measure = 0;
  private divisions = 1;
  private cursor = 0;
  private lastStart = 0;
  private reach = 0;
  private pending = new Map<string, (Pitch & { slash: boolean })[]>();
  private beams = 0;
  private readonly openBeam = new Map<string, number>();
  /** Tuplets read from `<time-modification>` (core_09.AC81), from the first member's start to the last's, in their measure. */
  readonly tuplets: { track: string; xmlVoice: string; measure: number; start: number; last: number; actual: number; normal: number }[] = [];
  /** The tuplet each voice has open: its ratio, its start, the written length so far and the shortest member's. */
  /** By part and voice, since a voice may cross to the other staff mid-tuplet; `crossed` when its members sit on two staves. */
  private readonly openTuplet = new Map<string, { track: string; crossed: boolean; actual: number; normal: number; measure: number; start: number; last: number; written: number; shortest: number }>();

  constructor(public measureCount: number) {
    this.contentLength = new Array<number>(measureCount).fill(0);
    this.implicit = new Array<boolean>(measureCount).fill(false);
  }

  /** Divisions to ticks; a time that is not a whole tick is rounded and noted. */
  private place(div: number): number {
    const exact = (div * PPQ) / this.divisions;
    if (!Number.isInteger(exact)) this.warn.add('times that are not whole ticks rounded');
    return Math.round(exact);
  }

  readPart(part: XmlElement, index: number, offset = 0): void {
    this.part = index;
    this.openSimiles.clear();
    this.divisions = 1;
    // Audiveris writes <divisions>0</divisions> when a quarter is half a division (whole and half notes only: Czerny
    // Op. 599 Nos 1 to 4); the note types still say the lengths, so the unit is taken from them (ft_Y_04.AC47)
    if (num(childAt(childrenOf(part, 'measure')[0], 'attributes', 'divisions')) === 0) {
      const unit = divisionsByTypes(part);
      if (unit !== undefined) {
        this.divisions = unit;
        this.warn.add('divisions of 0 read from the note types');
      }
    }
    childrenOf(part, 'measure').forEach((measure, m) => this.readMeasure(measure, m + offset));
  }

  /**
   * The system read so far is checked: its measures' widths should fill the page's width less the page's and the
   * system's margins; a shortfall is a measure the reader left out (ft_Y_04.AC60).
   */
  closeSystem(): void {
    const sys = this.system;
    this.system = undefined;
    if (!sys || this.pageSpan === undefined || sys.margins === undefined || sys.widths.length === 0 || sys.widths.some((w) => w === undefined)) return;
    const widths = sys.widths as number[];
    this.systems.push({ first: sys.first, widths, shortfall: this.pageSpan - sys.margins - widths.reduce((a, w) => a + w, 0) });
  }

  /**
   * Once the first part is read: a system before one that opens with a new key may fall short by a courtesy key more,
   * and a sliver of a bar ending it is that courtesy key read as a bar (ft_Y_04.AC60, ft_Y_04.AC62).
   */
  judgeSystems(): void {
    // each page is drawn to its own scale, and the score's page width is the first page's: on a later page printed
    // smaller or larger every system falls short (or over) alike, so the page's fullest system is the measure there,
    // when the page has two systems or more (Gurlitt Op. 82 page 3, Kalmus reprint, each system short by about 40)
    const pages = [...this.pageStarts].sort((a, b) => a - b);
    const pageOf = (first: number) => pages.filter((p) => p <= first).length;
    const base = new Map<number, number>();
    for (const page of new Set(this.systems.map((sys) => pageOf(sys.first)))) {
      const onPage = this.systems.filter((sys) => pageOf(sys.first) === page);
      // the first page is the one the width was taken from: it is measured against it
      if (page > 1 && onPage.length >= 2) base.set(page, Math.min(...onPage.map((sys) => sys.shortfall)));
    }
    this.systems.forEach((sys, i) => {
      const shortfall = sys.shortfall - Math.max(0, base.get(pageOf(sys.first)) ?? 0);
      const next = this.systems[i + 1];
      const keyAt = next ? this.keys.find((k) => k.measure === next.first) : undefined;
      const before = [...this.keys].reverse().find((k) => next !== undefined && k.measure < next.first);
      const courtesy = keyAt !== undefined && (before === undefined || !sameKey(before.value, keyAt.value));
      const last = sys.first + sys.widths.length - 1;
      if (courtesy && sys.widths.length > 1 && sys.widths.at(-1)! <= COURTESY_KEY) this.courtesyBars.add(last);
      // a system that ends a page before a new key cannot know it, and stays short: a lost measure can be as narrow
      // as a courtesy key (Beyer Op. 101 page 49 lost one 56 wide before a double bar), so only a key seen excuses it
      if (shortfall > SHORT_SYSTEM + (courtesy ? COURTESY_KEY : 0)) this.shortSystems.add(sys.first);
    });
  }

  private readMeasure(measure: XmlElement, m: number): void {
    this.measure = m;
    if (this.part === this.lead) {
      const number = /^\d+$/.test(measure.attrs.number ?? '') ? Number(measure.attrs.number) : undefined;
      if (number !== undefined && this.lastNumber !== undefined && number > this.lastNumber + 1) this.numberGaps.add(m);
      if (number !== undefined) this.lastNumber = number;
    }
    if (measure.attrs.implicit === 'yes') this.implicit[m] = true;
    this.cursor = 0;
    this.lastStart = 0;
    this.reach = 0;
    for (const el of childrenOf(measure)) {
      if (el.name === 'attributes') this.readAttributes(el);
      else if (el.name === 'backup' || el.name === 'forward') this.move(el);
      else if (el.name === 'direction' || el.name === 'sound') this.readDirection(el);
      else if (el.name === 'harmony') this.readHarmony(el);
      else if (el.name === 'barline') this.readBarline(el);
      else if (el.name === 'print') this.readPrint(el);
      else if (el.name === 'note') this.readNote(el);
    }
    this.contentLength[m] = Math.max(this.contentLength[m]!, this.reach);
    for (const [track, back] of this.openSimiles) this.similes.push({ track, measure: m, back });
    if (this.part === this.lead) {
      this.system ??= { first: m, margins: this.margins, widths: [] };
      const width = Number(measure.attrs.width);
      this.system.widths.push(measure.attrs.width !== undefined && Number.isFinite(width) ? width : undefined);
      if (width > 0) this.widths.set(this.measure, width);
    }
    for (const left of this.pending.values()) if (left.length > 0) this.warn.add('grace notes before a rest or at the end of a measure left out');
    this.pending.clear();
  }

  /** `<measure-repeat>`, from the measure it starts in to the one before its stop, and `<multiple-rest>`. */
  private readMeasureStyle(el: XmlElement): void {
    const repeat = child(el, 'measure-repeat'), rests = num(child(el, 'multiple-rest'));
    if (rests !== undefined && rests >= 2 && this.part === this.lead) this.restRuns.push({ startBar: this.measure, endBar: this.measure + rests - 1 });
    if (!repeat) return;
    const staves = el.attrs.number === undefined ? Array.from({ length: this.staves.get(this.part) ?? 1 }, (_, i) => String(i + 1)) : [el.attrs.number];
    for (const staff of staves) {
      if (repeat.attrs.type === 'start') this.openSimiles.set(`${this.part}:${staff}`, Math.max(1, num(repeat) ?? 1));
      else this.openSimiles.delete(`${this.part}:${staff}`);
    }
  }

  private readAttributes(el: XmlElement): void {
    const d = num(child(el, 'divisions'));
    if (d !== undefined && d > 0 && d !== this.divisions) {
      // a change inside a measure: the time read so far is in the old unit
      this.cursor = (this.cursor * d) / this.divisions;
      this.lastStart = (this.lastStart * d) / this.divisions;
      this.divisions = d;
    }
    const staves = num(child(el, 'staves'));
    if (staves !== undefined) this.staves.set(this.part, Math.max(this.staves.get(this.part) ?? 1, staves));
    for (const clef of childrenOf(el, 'clef')) this.readClef(clef);
    for (const style of childrenOf(el, 'measure-style')) this.readMeasureStyle(style);
    if (this.part !== this.lead) return; // keys and meters come from the lead part
    const keys = childrenOf(el, 'key');
    // a key for one staff (`number`) while the print gives both the same: a hand's notes took the wrong accidentals
    if (keys.some((k) => k.attrs.number !== undefined)) {
      const by = new Set(keys.map((k) => `${k.attrs.number ?? 'all'}:${textOf(child(k, 'fifths'))}`));
      const values = new Set(keys.map((k) => textOf(child(k, 'fifths'))));
      if (values.size > 1 || (!keys.some((k) => k.attrs.number === undefined) && by.size < (this.staves.get(this.lead) ?? 1))) this.staffKeys.add(this.measure);
    }
    const key = keys.find((k) => (k.attrs.number ?? '1') === '1');
    const fifths = num(child(key, 'fifths'));
    if (fifths !== undefined) this.keys.push({ measure: this.measure, at: this.place(this.cursor), value: { fifths: Math.max(-7, Math.min(7, Math.round(fifths))), ...inMode(modeWritten(textOf(child(key, 'mode')))) } });
    else if (key) this.warn.add('keys without fifths (non-traditional keys) read as C');
    const time = child(el, 'time');
    if (time) {
      this.meterShown.add(this.measure);
      this.readTime(time);
    }
  }

  private readClef(clef: XmlElement): void {
    const sign = textOf(child(clef, 'sign')).toUpperCase();
    const kind = sign === 'F' ? 'bass' : 'treble';
    if (sign === 'C') this.warn.add('C clefs read as treble');
    const track = `${this.part}:${clef.attrs.number ?? '1'}`;
    const first = this.clefs.get(track);
    this.clefNow.set(track, kind);
    if (first === undefined) this.clefs.set(track, kind);
    else this.clefChanges.push({ track, measure: this.measure, at: this.place(this.cursor), clef: kind });
  }

  private readTime(time: XmlElement): void {
    const groups = textOf(child(time, 'beats')).split('+').map(Number), beats = groups.reduce((a, b) => a + b, 0);
    const beatType = num(child(time, 'beat-type'));
    if (Number.isInteger(beats) && beats > 0 && beatType !== undefined && Number.isInteger(beatType) && beatType > 0) {
      const value = groupedMeter(groups, beatType), sign = METER_SIGNS.find((s) => s.meter.sign === time.attrs.symbol && meterName(s.meter) === meterName(value))?.meter;
      this.meters.push({ measure: this.measure, at: 0, value: sign ? { ...sign } : value });
    }
    else this.warn.add('time signatures that are not a number over a number ignored');
  }

  private move(el: XmlElement): void {
    const d = num(child(el, 'duration')) ?? 0;
    this.cursor += el.name === 'backup' ? -d : d;
    if (this.cursor < 0) {
      this.warn.add('a backup past the start of a measure clamped');
      this.cursor = 0;
    }
    this.reach = Math.max(this.reach, this.place(this.cursor));
  }

  private readHarmony(el: XmlElement): void {
    const root = child(el, 'root'), kind = child(el, 'kind'), bass = child(el, 'bass'), said = textOf(kind).trim();
    const letter = (at: XmlElement | undefined, name: string) => `${textOf(child(at, `${name}-step`)).trim()}${({ '-1': 'b', 1: '#' } as Record<string, string>)[String(num(child(at, `${name}-alter`)) ?? 0)] ?? ''}`;
    const suffix = HARMONY_KINDS[said], text = kind?.attrs.text ?? '';
    const name = said === 'none' ? chordNameOf('N.C.') : suffix === undefined && text === '' ? undefined : chordNameOf(`${letter(root, 'root')}${suffix ?? text}${bass ? `/${letter(bass, 'bass')}` : ''}`);
    if (name === undefined || (!root && said !== 'none')) {
      this.warn.add('chord symbols the game does not know left out');
      return;
    }
    if (child(el, 'degree')) this.warn.add('notes added to a chord symbol left out of its name');
    this.chords.push({ track: `${this.part}:${textOf(child(el, 'staff')) || '1'}`, measure: this.measure, at: this.place(this.cursor + (num(child(el, 'offset')) ?? 0)), name });
  }

  /** An octave line's start or stop (core_09.AC103): `down` prints the notes lower than they sound, which is 8va. */
  private readOctaveShift(sign: XmlElement | undefined, track: string, at: number): void {
    const { type, size } = sign?.attrs ?? {}, two = size === '15';
    if (type === 'stop') this.octaves.push({ track, measure: this.measure, at, kind: 'stop' });
    if (type !== 'up' && type !== 'down') return;
    this.octaveShifts.add(this.measure);
    this.octaves.push({ track, measure: this.measure, at, kind: type === 'down' ? (two ? '15ma' : '8va') : two ? '15mb' : '8vb' });
  }

  private readPedal(sign: XmlElement | undefined, track: string, at: number): void {
    const does = PEDAL_SIGNS[sign?.attrs.type ?? ''];
    if (does) this.pedals.push({ track, measure: this.measure, at, ...does });
  }

  private readDirection(el: XmlElement): void {
    const at = this.place(this.cursor);
    const mark = (bpm: number, exact: boolean) => this.tempos.push({ part: this.part, measure: this.measure, at, value: { bpm, exact } });
    const sound = el.name === 'sound' ? el : child(el, 'sound');
    const tempo = Number(sound?.attrs.tempo);
    if (Number.isFinite(tempo) && tempo > 0) mark(tempo, true);
    const types = childrenOf(el, 'direction-type');
    const road = roadSignOf(types.flatMap((x) => childrenOf(x, 'words')).map(textOf).join(' '), new Set(types.flatMap((x) => (['segno', 'coda'] as const).filter((sign) => child(x, sign)))), sound?.attrs ?? {});
    if (road) this.road.push({ measure: this.measure, at, sign: road });
    if (el.name !== 'direction') return;
    const track = `${this.part}:${textOf(child(el, 'staff')) || '1'}`;
    for (const type of types) {
      for (const marks of childrenOf(type, 'dynamics')) this.addDynamics(marks, track, at);
      const wedge = child(type, 'wedge')?.attrs.type;
      if (wedge !== undefined && wedge in WEDGES) this.dynamics.push({ track, measure: this.measure, at, value: WEDGES[wedge]! });
      this.readPedal(child(type, 'pedal'), track, at);
      this.readOctaveShift(child(type, 'octave-shift'), track, at);
      const rehearsal = textOf(child(type, 'rehearsal')).trim();
      if (rehearsal && this.part === this.lead && !this.rehearsals.some((r) => r.bar === this.measure)) this.rehearsals.push({ bar: this.measure, text: rehearsal });
      const metronome = child(type, 'metronome');
      const perMinute = num(child(metronome, 'per-minute'));
      const unit = BEAT_UNITS[textOf(child(metronome, 'beat-unit'))];
      if (metronome && perMinute !== undefined && perMinute > 0 && unit !== undefined) mark(perMinute * unit * (2 - 0.5 ** childrenOf(metronome, 'beat-unit-dot').length), true);
      for (const words of childrenOf(type, 'words')) {
        const bpm = tempoFromWords(textOf(words));
        if (bpm !== undefined) mark(bpm, false);
        const text = textOf(words).trim().replace(/\s+/g, ' ').replace(/"/g, '');
        if (wordKind(text)) this.words.push({ track, measure: this.measure, at, text });
      }
    }
  }

  /** A page or system break (Audiveris writes one where each printed page and system starts). */
  private readPrint(el: XmlElement): void {
    if (this.part !== this.lead) return;
    const margins = childAt(el, 'system-layout', 'system-margins');
    const left = num(child(margins, 'left-margin'));
    const right = num(child(margins, 'right-margin'));
    if (left !== undefined && right !== undefined) this.margins = left + right;
    if (el.attrs['new-page'] === 'yes' || el.attrs['new-system'] === 'yes') {
      this.closeSystem();
      this.system = { first: this.measure, margins: this.margins, widths: [] };
    } else if (this.system?.first === this.measure) this.system.margins = this.margins;
    if (el.attrs['new-page'] === 'yes') this.pageStarts.add(this.measure);
    if (el.attrs['new-page'] === 'yes') this.newPages.add(this.measure);
    if (el.attrs['new-page'] === 'yes' || el.attrs['new-system'] === 'yes') this.systemStarts.add(this.measure);
  }

  private readBarline(el: XmlElement): void {
    const repeat = child(el, 'repeat')?.attrs;
    const direction = repeat?.direction;
    if (Number(repeat?.times) > 2) this.warn.add('repeats played more than twice kept as played twice');
    if (this.part === this.lead) {
      const style = textOf(child(el, 'bar-style'));
      const sectionLine = direction !== undefined || style === 'light-light' || style === 'light-heavy' || style === 'heavy-light' || style === 'heavy-heavy';
      // a line at a measure's left end closes the section before it
      const after = (el.attrs.location ?? 'right') === 'left' ? this.measure - 1 : this.measure;
      if (sectionLine && after >= 0) this.sectionEnds.add(after);
      if (style === 'light-heavy' && direction === undefined && !child(el, 'ending') && (el.attrs.location ?? 'right') === 'right') this.finalBars.add(this.measure);
    }
    if (direction === 'forward') this.repeatStarts.push(this.measure);
    if (direction === 'backward') this.repeatEnds.push(this.measure);
    const ending = child(el, 'ending')?.attrs;
    if (ending) this.endings.push({ number: (ending.number ?? '').replace(/[.\s]/g, ''), bar: this.measure, start: ending.type === 'start' });
  }

  /** Where a note's head sits and its stem ends, in tenths up from its staff's top line (`fingerHeads`). */
  private headAndStem(el: XmlElement, pitch: Pitch, track: string): Pick<RawNote, 'headY' | 'stem'> {
    const headY = (pitch.octave * 7 + STEPS.indexOf(pitch.step) - ((this.clefNow.get(track) ?? 'treble') === 'bass' ? 26 : 38)) * 5;
    const stem = child(el, 'stem');
    const y = Number(stem?.attrs['default-y'] ?? NaN);
    const way = textOf(stem);
    return Number.isFinite(y) && (way === 'up' || way === 'down') ? { headY, stem: { y, up: way === 'up' } } : { headY };
  }

  private readNote(el: XmlElement): void {
    const track = `${this.part}:${textOf(child(el, 'staff')) || '1'}`;
    if (!this.trackOrder.includes(track)) this.trackOrder.push(track);
    const xmlVoice = textOf(child(el, 'voice')) || '1';
    const isChord = child(el, 'chord') !== undefined;
    const grace = child(el, 'grace');
    if (grace) return this.readGrace(el, grace, `${track}/${xmlVoice}`, isChord);
    const duration = num(child(el, 'duration')) ?? 0;
    const start = isChord ? this.lastStart : this.cursor;
    if (!isChord) {
      this.lastStart = this.cursor;
      this.cursor += duration;
    }
    const from = this.place(start);
    const to = this.place(start + duration);
    this.reach = Math.max(this.reach, to);
    const voiceKey = `${track}/${xmlVoice}`;
    if (child(el, 'cue') || to <= from) return this.dropGraces(voiceKey);
    if (!isChord) this.readTupletMember(el, track, xmlVoice, from, to);
    if (child(el, 'rest')) {
      if (!isChord) this.rests.push({ track, xmlVoice, measure: this.measure, start: from, end: to, ...(child(el, 'rest')!.attrs.measure === 'yes' ? { whole: true } : {}), ...(childrenOf(el, 'dot').length === 1 ? { dotted: true } : {}), ...printedOf(el) });
      return this.dropGraces(voiceKey);
    }
    const pitch = readPitch(child(el, 'pitch'), this.warn);
    if (!pitch) {
      this.dropGraces(voiceKey);
      return this.warn.add(child(el, 'unpitched') ? 'unpitched (percussion) notes left out' : 'notes with no readable pitch left out');
    }
    const finger = textOf(childAt(el, 'notations', 'technical', 'fingering')).match(/[1-5]/)?.[0];
    const signs = signsOf(el);
    const tie = childrenOf(el, 'tie').some((t) => t.attrs.type === 'start');
    const beamMark = childrenOf(el, 'beam').find((b) => (b.attrs.number ?? '1') === '1');
    const beamText = textOf(beamMark);
    if (beamText === 'begin') this.openBeam.set(voiceKey, ++this.beams);
    const beam = beamText === '' ? undefined : this.openBeam.get(voiceKey);
    if (beamText === 'end') this.openBeam.delete(voiceKey);
    const timed = child(el, 'time-modification') !== undefined;
    this.notes.push({ track, xmlVoice, measure: this.measure, start: from, end: to, ...pitch, tie, ...this.headAndStem(el, pitch, track), ...printedOf(el), ...(finger ? { finger: Number(finger) } : {}), ...signs, ...(beam !== undefined ? { beam } : {}), ...(timed ? { timed } : {}), ...dotShrunkOf(el) });
    for (const notations of childrenOf(el, 'notations')) {
      for (const marks of childrenOf(notations, 'dynamics')) this.addDynamics(marks, track, from);
      for (const slur of childrenOf(notations, 'slur')) this.readSlur(slur, `${this.part}/${slur.attrs.number ?? '1'}`);
    }
    if (!isChord) this.attachGraces(voiceKey);
  }

  /**
   * A note or rest's place in a tuplet (core_09.AC81): `<time-modification>` gives its ratio; a tuplet ends at a
   * `<tuplet type="stop">`, or when its written length is `actual` times its shortest member's (five sixteenths of a 5:4, a
   * quarter and an eighth of a 3:2). A member of another ratio, or a note outside one, ends an open tuplet unclosed: left out.
   * A tuplet whose voice crosses to the other staff (Chopin Op. 66 bar 44: the left hand's triplet reaching a note written
   * on the upper staff) is split between the hands, so it is no mark of either: its notes keep their lengths, and the
   * writer finds the plain triplets among them again.
   */
  private readTupletMember(el: XmlElement, track: string, xmlVoice: string, from: number, to: number): void {
    const key = `${this.part}/${xmlVoice}`;
    const mod = child(el, 'time-modification');
    const actual = num(child(mod, 'actual-notes'));
    const normal = num(child(mod, 'normal-notes'));
    let open = this.openTuplet.get(key);
    const marks = childrenOf(el, 'notations').flatMap((n) => childrenOf(n, 'tuplet'));
    const starts = marks.some((t) => t.attrs.type === 'start');
    if (open && (!actual || !normal || actual !== open.actual || normal !== open.normal || open.measure !== this.measure || starts)) {
      this.warn.add('tuplets left unclosed: their notes keep their lengths with no tuplet mark');
      this.openTuplet.delete(key);
      open = undefined;
    }
    if (!actual || !normal || actual === normal) return;
    if (!open) {
      open = { track, crossed: false, actual, normal, measure: this.measure, start: from, last: from, written: 0, shortest: Infinity };
      this.openTuplet.set(key, open);
    }
    if (track !== open.track) open.crossed = true;
    const written = ((to - from) * actual) / normal;
    open.last = from;
    open.written += written;
    open.shortest = Math.min(open.shortest, written);
    const stops = marks.some((t) => t.attrs.type === 'stop');
    if (stops || Math.abs(open.written - open.actual * open.shortest) < 1e-6) {
      if (!open.crossed) this.tuplets.push({ track, xmlVoice, measure: open.measure, start: open.start, last: open.last, actual, normal });
      else this.warn.add('a tuplet crossing between the staves left unmarked: its notes keep their lengths');
      this.openTuplet.delete(key);
    }
  }

  private addDynamics(marks: XmlElement, track: string, at: number): void {
    for (const mark of childrenOf(marks)) this.dynamics.push({ track, measure: this.measure, at, value: mark.name });
  }

  private readSlur(slur: XmlElement, key: string): void {
    const here = this.notes.length - 1, open = this.openSlurs.get(key) ?? [];
    const own = open.find((i) => this.notes[i]!.track === this.notes[here]!.track && this.notes[i]!.xmlVoice === this.notes[here]!.xmlVoice);
    // a start leaves an earlier one of its own voice behind: that slur never ended
    if (slur.attrs.type === 'start') this.openSlurs.set(key, [...open.filter((i) => i !== own), here]);
    else if (slur.attrs.type === 'stop') {
      const start = own ?? open.at(-1), rest = open.filter((i) => i !== start);
      if (rest.length > 0) this.openSlurs.set(key, rest);
      else this.openSlurs.delete(key);
      if (start !== undefined) this.slurs.push({ start, end: here });
      else this.warn.add('slur ends with no start left out');
    }
  }

  private dropGraces(voiceKey: string): void {
    if ((this.pending.get(voiceKey)?.length ?? 0) > 0) this.warn.add('grace notes before a rest or at the end of a measure left out');
    this.pending.delete(voiceKey);
  }

  private readGrace(el: XmlElement, grace: XmlElement, voiceKey: string, isChord: boolean): void {
    if (isChord) return this.warn.add('grace-note chords kept as their first note');
    const pitch = readPitch(child(el, 'pitch'), this.warn);
    if (!pitch) return;
    this.pending.set(voiceKey, [...(this.pending.get(voiceKey) ?? []), { ...pitch, slash: grace.attrs.slash === 'yes' }]);
  }

  /**
   * The graces waiting in this voice go before the note just read, as one group in playing order (core_09.AC60): at most
   * `MAX_GRACE_GROUP`, the nearest kept (checked against the chord when the chart is made).
   */
  private attachGraces(voiceKey: string): void {
    const before = this.pending.get(voiceKey);
    if (!before || before.length === 0) return;
    this.pending.delete(voiceKey);
    if (before.length > MAX_GRACE_GROUP) this.warn.add(`runs of more than ${MAX_GRACE_GROUP} grace notes kept as their last ${MAX_GRACE_GROUP}`);
    before.slice(-MAX_GRACE_GROUP).forEach((g, order) => this.graces.push({ ...g, main: this.notes.length - 1, order }));
  }
}

/**
 * A dotted note the reader gave a 3:2 time modification with no tuplet sign (Audiveris on Beyer Op. 101 No. 64 bar 2:
 * a dotted quarter written as a dotted quarter "6 in the time of 4", so it lasts a plain quarter and the bar is an
 * eighth short): the note gets its dot's length back and what follows it in its voice moves on, when the voice then
 * fills its bar exactly and it is the only such note (or chord) there (ft_Y_04.AC57).
 */
function dotTuplets(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const touched = new Set<number>();
  const marked = r.notes.filter((x) => x.dotShrunk);
  for (const x of marked) delete x.dotShrunk;
  for (const n of marked) {
    const voice = [...r.notes, ...r.rests].filter((x) => x.measure === n.measure && x.track === n.track && x.xmlVoice === n.xmlVoice);
    const shrunk = marked.filter((x) => x.measure === n.measure && x.track === n.track && x.xmlVoice === n.xmlVoice);
    const meter = meterAt(n.measure);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const extra = (n.end - n.start) / 2;
    const end = Math.max(...voice.map((x) => x.end));
    if (new Set(shrunk.map((x) => x.start)).size !== 1 || end + extra !== full || !Number.isInteger(extra)) continue;
    const { start, end: was } = n;
    for (const x of voice) {
      if (x.start > start) {
        x.start += extra;
        x.end += extra;
      } else if (x.start === start && 'step' in x && x.end === was) x.end += extra;
    }
    delete n.timed;
    touched.add(n.measure);
  }
  if (touched.size === 0) return;
  r.warn.add(`a dotted note read as a tuplet of one got its dot back (${touched.size})`);
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * A dot read as a note head (Audiveris on the Gurlitt Op. 82 scan: a dotted half on a line, its dot in the space above,
 * read as a chord of two halves a step apart, the bar a quarter short): in a voice that ends short of a full bar by
 * `gap`, a closing chord of just two notes a step apart, each as long as twice the gap, loses its upper note and its
 * lower note takes the dot, when its staff ends short beside a staff that fills the bar. Two notes a step apart that
 * leave the bar short by exactly the dot are the dot's own mark; a printed second fills its bar (ft_Y_04.AC64).
 */
function dotAsNote(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const voices = new Map<string, (RawNote | RawRest)[]>();
  for (const x of [...r.notes, ...r.rests]) {
    if (r.implicit[x.measure]) continue;
    const key = `${x.measure}|${x.track}|${x.xmlVoice}`;
    voices.set(key, [...(voices.get(key) ?? []), x]);
  }
  const height = (n: RawNote) => n.octave * 7 + STEPS.indexOf(n.step);
  const drop: { kept: RawNote; dot: RawNote }[] = [];
  for (const items of voices.values()) {
    const { measure, track } = items[0]!;
    const meter = meterAt(measure);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const end = Math.max(...items.map((x) => x.end));
    const gap = full - end;
    const inBar = [...r.notes, ...r.rests].filter((x) => x.measure === measure);
    const staffEnd = Math.max(...inBar.filter((x) => x.track === track).map((x) => x.end));
    if (gap <= 0 || staffEnd === full || Math.max(0, ...inBar.filter((x) => x.track !== track).map((x) => x.end)) !== full) continue;
    const closing = items.filter((x) => x.end === end);
    if (closing.length !== 2 || !closing.every((x): x is RawNote => 'step' in x && !x.timed && x.end - x.start === 2 * gap && x.start === closing[0]!.start)) continue;
    const [a, b] = closing.sort((x, y) => height(x) - height(y));
    if (height(b!) - height(a!) !== 1) continue;
    a!.end += gap;
    drop.push({ kept: a!, dot: b! });
  }
  if (drop.length === 0) return;
  for (const { kept, dot } of drop) {
    const i = r.notes.indexOf(dot);
    const keep = r.notes.indexOf(kept);
    // slurs and grace notes point at notes by place: one on the dropped note goes to the note that keeps the dot
    const moved = (k: number) => (k === i ? keep : k) - ((k === i ? keep : k) > i ? 1 : 0);
    for (const s of r.slurs) {
      s.start = moved(s.start);
      s.end = moved(s.end);
    }
    for (const g of r.graces) g.main = moved(g.main);
    r.notes.splice(i, 1);
  }
  r.warn.add(`a dot read as a second note head put back as the dot (${drop.length})`);
  for (const m of new Set(drop.map((d) => d.dot.measure))) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * `AX-3 provisional:` how near (tenths of a staff space) a chord's outermost head on the stem's side may come to the
 * stem's end before it is taken for a mark the reader read as a note head. Measured on Audiveris's readings of Gurlitt
 * Op. 82 pages 2-11: 300 printed chords reach 25 or more (most 30 to 39); the fingering digits read as heads, 14 or less.
 */
const FINGER_GAP = 20;

/**
 * A fingering digit read as a note head (Audiveris on the Gurlitt Op. 82 scan: the 4 under a left-hand D3 read as an F2,
 * sounding with it): a chord whose head nearest the stem's end lies less than `FINGER_GAP` from it, where a printed
 * stem reaches some three spaces past its last head, loses that head when the stem then reaches far enough past the
 * rest (ft_Y_04.AC67). A digit beside the head away from the stem (over a right hand's stem-down note) cannot be told so.
 */
function fingerHeads(r: ScoreReader): void {
  const chords = new Map<string, RawNote[]>();
  for (const n of r.notes) {
    if (n.stem === undefined || n.headY === undefined) continue;
    const key = `${n.measure}|${n.track}|${n.xmlVoice}|${n.start}|${n.end}|${n.stem.y}|${n.stem.up}`;
    chords.set(key, [...(chords.get(key) ?? []), n]);
  }
  const reach = (heads: readonly RawNote[], stem: { y: number; up: boolean }) => (stem.up ? stem.y - Math.max(...heads.map((h) => h.headY!)) : Math.min(...heads.map((h) => h.headY!)) - stem.y);
  const drop: { ghost: RawNote; kept: RawNote }[] = [];
  for (const heads of chords.values()) {
    if (heads.length < 2) continue;
    const stem = heads[0]!.stem!;
    if (reach(heads, stem) >= FINGER_GAP) continue;
    const sorted = [...heads].sort((a, b) => a.headY! - b.headY!);
    const outer = stem.up ? sorted.at(-1)! : sorted[0]!;
    const rest = heads.filter((h) => h !== outer);
    if (sorted.filter((h) => h.headY === outer.headY).length > 1 || reach(rest, stem) < FINGER_GAP + 5) continue;
    drop.push({ ghost: outer, kept: rest[0]! });
  }
  if (drop.length === 0) return;
  for (const { ghost, kept } of drop) {
    const i = r.notes.indexOf(ghost);
    const keep = r.notes.indexOf(kept);
    // slurs and grace notes point at notes by place: one on the dropped head goes to a head the chord keeps
    const moved = (k: number) => (k === i ? keep : k) - ((k === i ? keep : k) > i ? 1 : 0);
    for (const sl of r.slurs) {
      sl.start = moved(sl.start);
      sl.end = moved(sl.end);
    }
    for (const g of r.graces) g.main = moved(g.main);
    r.notes.splice(i, 1);
  }
  r.warn.add(`fingering digits read as note heads at a stem's end left out (${drop.length})`);
}

/**
 * A dot the reader lost (Audiveris on the Beyer Op. 101 scan: a dotted half read as a half, the quarter after it too
 * early, the bar a quarter short): in a voice that ends short of a full bar by `gap`, a note (or chord) as long as twice
 * the gap is dotted and what follows it in the voice moves on by the gap, when that note is the only one that fits and
 * every start it moves then meets a start in another staff that fills the bar, where as read one did not. A voice whose last note alone could take the dot is left
 * as it is: a lost dot and a lost rest look alike there (ft_Y_04.AC49).
 */
function lostDots(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const voices = new Map<string, (RawNote | RawRest)[]>();
  for (const x of [...r.notes, ...r.rests]) {
    if (r.implicit[x.measure]) continue;
    const key = `${x.measure}|${x.track}|${x.xmlVoice}`;
    voices.set(key, [...(voices.get(key) ?? []), x]);
  }
  const touched = new Set<number>();
  for (const items of voices.values()) {
    const { measure, track, xmlVoice } = items[0]!;
    const meter = meterAt(measure);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const gap = full - Math.max(...items.map((x) => x.end));
    const inBar = [...r.notes, ...r.rests].filter((x) => x.measure === measure);
    // only a staff left short beside a staff that fills the bar: a bar every staff leaves short is printed short (a
    // pick-up's other half), and a voice that ends early beside a full voice of its own staff is written so
    const staffEnd = Math.max(...inBar.filter((x) => x.track === track).map((x) => x.end));
    if (gap <= 0 || staffEnd === full || Math.max(0, ...inBar.filter((x) => x.track !== track).map((x) => x.end)) !== full) continue;
    const others = new Set(r.notes.filter((n) => n.measure === measure && n.track !== track).map((n) => n.start));
    // the moved starts must all meet the other staff, and as read at least one must not: against a staff that starts a
    // note on every beat, a lost dot and a lost closing rest look alike
    const fits = [...new Set(items.filter((x): x is RawNote => 'step' in x && !x.timed && x.end - x.start === 2 * gap).map((n) => n.start))].filter((at) => {
      const later = items.filter((x) => x.start > at);
      return later.length > 0 && later.every((x) => others.has(x.start + gap)) && later.some((x) => !others.has(x.start));
    });
    if (fits.length !== 1) continue;
    const at = fits[0]!;
    for (const x of items) {
      if (x.start === at && 'step' in x) x.end += gap;
      else if (x.start > at) {
        x.start += gap;
        x.end += gap;
      }
    }
    for (const t of r.tuplets) if (t.track === track && t.xmlVoice === xmlVoice && t.measure === measure && t.start > at) {
      t.start += gap;
      t.last += gap;
    }
    // a dynamic at a moved note's place moves with it
    const movedFrom = new Set(items.filter((x) => x.start > at).map((x) => x.start - gap));
    for (const d of r.dynamics) if (d.track === track && d.measure === measure && movedFrom.has(d.at)) d.at += gap;
    touched.add(measure);
  }
  if (touched.size === 0) return;
  r.warn.add(`a dot the reader lost put back where it fills the bar and meets the other staff (${touched.size})`);
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * Bars whose rhythm does not fit, timed again from where their signs stand (`barPlacer.ts`, ft_Y_04.AC68): a bar of the
 * piano part where a staff's notes and rests do not follow each other to the bar's end. A hole a lost rest (or a lost
 * note) left stays a hole, so a book import still holds the number; only starts, dots and triplets are put right. A bar
 * both hands leave short alike at a section's edge is a pick-up or its other half, and stays as printed. A dot put back
 * where a lost rest would explain the bar as well is named in `guessedDots`.
 */
function misplacedBars(r: ScoreReader, meterAt: (m: number) => Meter): void {
  let count = 0;
  const byBar = new Map<number, (RawNote | RawRest)[]>();
  for (const x of [...r.notes, ...r.rests]) byBar.set(x.measure, [...(byBar.get(x.measure) ?? []), x]);
  for (const [m, all] of byBar) {
    if (r.implicit[m]) continue;
    const meter = meterAt(m);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const played = all.filter((x) => !('whole' in x && x.whole));
    const parts = new Set(played.map((x) => x.track.split(':')[0]));
    if (played.length === 0 || parts.size !== 1 || played.some((x) => !x.print)) continue;
    const tracks = [...new Set(played.map((x) => x.track))];
    const staves = tracks.map((track) => staffOf(played.filter((x) => x.track === track), full));
    // the signs are laid as plain lengths and triplets: a staff with any other tuplet (a quintuplet) is not theirs to time
    if (staves.some((s, k) => s && !s.fits && r.tuplets.some((t) => t.measure === m && t.track === tracks[k] && t.actual * 2 !== t.normal * 3))) continue;
    if (staves.length > 2 || staves.every((s) => s?.fits) || staves.some((s) => !s)) continue;
    const ends = new Set(played.map((x) => x.track).map((t) => Math.max(...played.filter((x) => x.track === t).map((x) => x.end))));
    const edge = m === 0 || m === r.measureCount - 1 || r.meterShown.has(m) || r.meterShown.has(m - 1) || r.sectionEnds.has(m) || r.sectionEnds.has(m - 1);
    if (edge && ends.size === 1 && [...ends][0]! < full) continue;
    const placed = placeBar(staves.map((s) => s!.staff), full, PPQ, r.widths.get(m));
    if (!placed) continue;
    staves.forEach((s, k) => moveStaff(r, m, s!.groups, placed.spans[k]!));
    if (placed.guessed) r.guessedDots.add(m);
    // a filler rest reached as far as the bar was too long: it lasts the bar, and one beside notes of its staff goes
    const fillers = r.rests.filter((x) => x.measure === m && x.whole && x.end > full);
    for (const x of fillers) {
      if (played.some((p) => p.track === x.track)) r.rests.splice(r.rests.indexOf(x), 1);
      else Object.assign(x, { start: 0, end: full });
    }
    r.contentLength[m] = full;
    count++;
  }
  if (count > 0) r.warn.add(`bars timed again from where their signs stand (${count})`);
}

/** A staff's signs in print order, chords whole; undefined when it is written in voices that do not fill the bar as read. */
function staffOf(items: (RawNote | RawRest)[], full: number): { staff: BarStaff; groups: (RawNote | RawRest)[][]; fits: boolean } | undefined {
  const chords = new Map<string, (RawNote | RawRest)[]>();
  for (const x of items) {
    const key = `${x.xmlVoice}|${x.start}|${x.end}|${'step' in x}`;
    chords.set(key, [...(chords.get(key) ?? []), x]);
  }
  const groups = [...chords.values()].sort((a, b) => placeOf(a) - placeOf(b) || a[0]!.start - b[0]!.start);
  const signs = groups.map((g): BarSign => {
    const { base, dotted, timed } = g[0]!.print!;
    const beam = (g[0] as RawNote).beam;
    return { x: placeOf(g), base, dotted, timed, rest: !('step' in g[0]!), ...(beam !== undefined ? { beam } : {}) };
  });
  const spans = groups.map((g) => ({ start: g[0]!.start, end: g[0]!.end }));
  if (fillsInLine(spans, full)) return { staff: { signs, fixed: spans }, groups, fits: true };
  // two signs on one place: voices; taken as read when every voice reaches the bar's end, else not to be told
  if (signs.some((s, i) => i > 0 && s.x - signs[i - 1]!.x < 8)) {
    const voices = [...new Set(items.map((x) => x.xmlVoice))];
    const whole = items.every((x) => x.end <= full) && voices.some((v) => fillsInLine(spans.filter((_, i) => groups[i]![0]!.xmlVoice === v), full));
    return whole ? { staff: { signs, fixed: spans }, groups, fits: true } : undefined;
  }
  return { staff: { signs }, groups, fits: false };
}

/** Whether signs follow each other from the bar's start to its end. */
const fillsInLine = (spans: readonly Span[], full: number): boolean => spans.every((s, i) => s.start === (spans[i - 1]?.end ?? 0)) && spans.at(-1)?.end === full;

const placeOf = (chord: readonly (RawNote | RawRest)[]): number => Math.min(...chord.map((x) => x.print!.x));

/** Puts a staff's signs at their new places in one voice; its dynamics move with the sign they stood at, and triplets are told by their lengths. */
function moveStaff(r: ScoreReader, m: number, groups: readonly (RawNote | RawRest)[][], spans: readonly Span[]): void {
  const { track, xmlVoice } = groups[0]![0]!;
  if (groups.every((g, i) => g[0]!.start === spans[i]!.start && g[0]!.end === spans[i]!.end)) return;
  const moved = new Map<number, number>();
  groups.forEach((g, i) => {
    if (!moved.has(g[0]!.start)) moved.set(g[0]!.start, spans[i]!.start);
  });
  for (const d of r.dynamics) if (d.track === track && d.measure === m) d.at = moved.get(d.at) ?? d.at;
  const kept = r.tuplets.filter((t) => t.track !== track || t.measure !== m);
  r.tuplets.splice(0, r.tuplets.length, ...kept);
  groups.forEach((g, i) => {
    for (const x of g) {
      x.start = spans[i]!.start;
      x.end = spans[i]!.end;
      x.xmlVoice = xmlVoice;
    }
  });
}

/**
 * A dot the reader put on a voice's closing rest (Audiveris on the Beyer Op. 101 scan reads the dots of a repeat sign, or
 * a speck, as the last rest's dot: Nos 66 and 67): the dot is taken off when the voice then ends exactly where it must,
 * at the bar's end where the dot made it run past, or, in a bar printed short, where every voice of the other staves
 * ends, which as read it passed by exactly the dot (ft_Y_04.AC53).
 */
function falseRestDots(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const voices = new Map<string, (RawNote | RawRest)[]>();
  for (const x of [...r.notes, ...r.rests]) {
    const key = `${x.measure}|${x.track}|${x.xmlVoice}`;
    voices.set(key, [...(voices.get(key) ?? []), x]);
  }
  const touched = new Set<number>();
  for (const items of voices.values()) {
    const { measure, track } = items[0]!;
    const end = Math.max(...items.map((x) => x.end));
    const last = r.rests.find((x) => items.includes(x) && x.end === end && x.dotted);
    if (!last || items.some((x) => x !== last && x.end > last.start)) continue;
    const dot = (last.end - last.start) / 3;
    if (!Number.isInteger(dot) || dot <= 0) continue;
    const meter = meterAt(measure);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const otherEnds = new Set([...r.notes, ...r.rests].filter((x) => x.measure === measure && x.track !== track).map((x) => x.end));
    const otherEnd = Math.max(0, ...otherEnds);
    const pastBar = end > full && end - dot === full;
    const pastShortBar = end <= full && otherEnd > 0 && otherEnd < full && end - dot === otherEnd;
    if (!pastBar && !pastShortBar) continue;
    last.end -= dot;
    delete last.dotted;
    touched.add(measure);
  }
  if (touched.size === 0) return;
  r.warn.add(`a dot on a closing rest taken off where the bar is too long by exactly that dot (${touched.size})`);
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * Triplets a reader wrote as plain notes one after another in one voice (Audiveris with implicit triplets still writes
 * the last bar of a run so: two figures of three, then a quarter, in 3/4 (Czerny Op. 599 No. 31 bars 8 and 16)): where a
 * voice runs past its bar's end and opens, on a beat, with figures of three plain notes of half a beat each, back to back
 * and beamed, the figures are read as triplets, one a beat, and what the voice holds after them moves up, when the voice
 * then fits its bar (ft_Y_04.AC40).
 */
function chainedTriplets(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const voices = new Map<string, RawNote[]>();
  for (const n of r.notes) {
    const key = `${n.measure}|${n.track}|${n.xmlVoice}`;
    voices.set(key, [...(voices.get(key) ?? []), n]);
  }
  let count = 0;
  const touched = new Set<number>();
  for (const notes of voices.values()) {
    const m = notes[0]!.measure;
    const meter = meterAt(m);
    // in 6/8 or 12/8 three sixteenths are no triplet
    if (meter.den >= 8 && meter.num % 3 === 0) continue;
    const beat = (4 * PPQ) / meter.den;
    const full = (meter.num * 4 * PPQ) / meter.den;
    const rests = r.rests.filter((x) => x.measure === m && x.track === notes[0]!.track && x.xmlVoice === notes[0]!.xmlVoice);
    const end = Math.max(...notes.map((n) => n.end), ...rests.map((x) => x.end));
    if (end <= full || beat % 2 !== 0) continue;
    const half = beat / 2;
    // the figures back to back from the voice's first onset, which is on a beat
    const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
    const first = starts[0]!;
    if (first % beat !== 0) continue;
    const figures: number[] = [];
    for (let at = first; ; at += 3 * half) {
      const inFigure = notes.filter((n) => n.start >= at && n.start < at + 3 * half);
      const beams = new Set(inFigure.map((n) => n.beam));
      const ok = [0, 1, 2].every((k) => inFigure.some((n) => n.start === at + k * half)) && inFigure.every((n) => !n.timed && n.end - n.start === half && n.beam !== undefined) && beams.size === 1;
      if (!ok) break;
      figures.push(at);
    }
    if (figures.length < 2) continue;
    const oldEnd = first + figures.length * 3 * half;
    const newEnd = first + figures.length * beat;
    // only when the voice then fills its bar exactly: a voice too long for another reason is left as read
    if (end - (oldEnd - newEnd) !== full) continue;
    const third = Math.round(beat / 3);
    const moveTo = (at: number): number => {
      if (at < first) return at;
      if (at >= oldEnd) return at - (oldEnd - newEnd);
      const k = Math.floor((at - first) / (3 * half));
      return first + k * beat + Math.round((at - first - k * 3 * half) / half) * third;
    };
    // a dynamic of the staff at a moved place moves with it
    for (const d of r.dynamics) if (d.track === notes[0]!.track && d.measure === m) d.at = moveTo(d.at);
    for (const n of notes) {
      if (n.start < oldEnd) {
        const k = Math.floor((n.start - first) / (3 * half));
        const i = (n.start - first - k * 3 * half) / half;
        n.start = first + k * beat + i * third;
        n.end = i === 2 ? first + (k + 1) * beat : n.start + third;
      } else {
        n.start -= oldEnd - newEnd;
        n.end -= oldEnd - newEnd;
      }
    }
    for (const x of rests) if (x.start >= oldEnd) {
      x.start -= oldEnd - newEnd;
      x.end -= oldEnd - newEnd;
    }
    count += figures.length;
    touched.add(m);
  }
  if (count === 0) return;
  r.warn.add(`figures of three plain notes back to back past the bar's end read as triplets (${count})`);
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * Triplets a reader wrote as plain notes (Audiveris marks the triplets of a run only in its first bar, then writes each
 * figure of three as plain eighths in a voice of its own, each starting on its beat, so the figures overlap): a beamed
 * figure of three notes of equal length with no time modification, starting on a beat and lasting one and a half beats,
 * that runs into another such figure of its staff or past the end of the bar, is read as a triplet in one beat, and the
 * figures of a bar so read share one voice. Measured on Czerny Op. 599 No. 15 (ft_Y_04.AC35).
 */
function unmarkedTriplets(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const groups = new Map<number, number[]>();
  r.notes.forEach((n, i) => {
    if (n.beam === undefined) return;
    const list = groups.get(n.beam) ?? [];
    list.push(i);
    groups.set(n.beam, list);
  });
  // the figures of the right shape: three starts a plain eighth (half a beat) apart, on a beat
  const figures: { notes: RawNote[]; starts: number[]; start: number; end: number; beat: number; full: number }[] = [];
  for (const members of groups.values()) {
    const notes = members.map((i) => r.notes[i]!);
    const first = notes[0]!;
    const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
    if (starts.length !== 3 || notes.some((n) => n.timed || n.measure !== first.measure || n.track !== first.track)) continue;
    const step = starts[1]! - starts[0]!;
    if (step <= 0 || starts[2]! - starts[1]! !== step || notes.some((n) => n.end - n.start !== step)) continue;
    const meter = meterAt(first.measure);
    const beat = (4 * PPQ) / meter.den;
    const full = (meter.num * 4 * PPQ) / meter.den;
    if (2 * step !== beat || starts[0]! % beat !== 0) continue;
    figures.push({ notes, starts, start: starts[0]!, end: starts[0]! + 3 * step, beat, full });
  }
  // only figures that run into another such figure of their staff, or past the bar's end, are triplets misread
  const same = (f: (typeof figures)[number], g: (typeof figures)[number]) => f !== g && f.notes[0]!.track === g.notes[0]!.track && f.notes[0]!.measure === g.notes[0]!.measure;
  const misread = figures.filter((f) => f.end > f.full || figures.some((g) => same(f, g) && ((g.start > f.start && g.start < f.end) || (f.start > g.start && f.start < g.end))));
  if (misread.length === 0) return;
  const fixedVoice = new Map<string, string>();
  const touched = new Set<number>();
  const moved = new Set<object>();
  for (const f of misread) {
    const first = f.notes[0]!;
    const third = Math.round(f.beat / 3);
    const key = `${first.track}@${first.measure}`;
    const voice = fixedVoice.get(key) ?? first.xmlVoice;
    fixedVoice.set(key, voice);
    for (const n of f.notes) {
      const k = f.starts.indexOf(n.start);
      const from = f.start + k * third;
      // a dynamic at the note's place moves with it, unless a figure starts there too (the mark is that figure's)
      const starting = misread.some((g) => g.start === n.start && g.notes[0]!.track === n.track && g.notes[0]!.measure === n.measure);
      for (const d of starting ? [] : r.dynamics) {
        if (moved.has(d) || d.track !== n.track || d.measure !== n.measure || d.at !== n.start) continue;
        d.at = from;
        moved.add(d);
      }
      n.start = from;
      n.end = k === 2 ? f.start + f.beat : from + third;
      n.xmlVoice = voice;
    }
    touched.add(first.measure);
  }
  r.warn.add(`figures of three plain notes that overlap the next read as triplets (${misread.length})`);
  // a bar's length was its longest voice: measure it again from what it now holds
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * A hand whose opening rest the reader dropped (Audiveris drops an eighth rest that opens a hand's bar and queues that
 * hand's notes, in the other hand's voice, after the other hand's first note: Czerny Op. 599 Nos 45 and 52): where one
 * voice holds notes on two staves of a part, the second staff's notes starting just where the first staff's end, and the
 * voice runs past its bar's end, the second staff's notes and rests move back by the overrun, so they end with the bar
 * and start after a rest, when that start is still after the voice's first note; the part's other voices in the bar that
 * start from that wait and run past the bar move back with it (Audiveris lays them out after the late hand) (ft_Y_04.AC42).
 */
function lateHand(r: ScoreReader, meterAt: (m: number) => Meter): void {
  const voices = new Map<string, RawNote[]>();
  for (const n of r.notes) {
    const key = `${n.measure}|${n.track.split(':')[0]}|${n.xmlVoice}`;
    voices.set(key, [...(voices.get(key) ?? []), n]);
  }
  let count = 0;
  const touched = new Set<number>();
  for (const notes of voices.values()) {
    const tracks = [...new Set(notes.map((n) => n.track))];
    if (tracks.length !== 2) continue;
    const m = notes[0]!.measure;
    const meter = meterAt(m);
    const full = (meter.num * 4 * PPQ) / meter.den;
    const of = (t: string) => notes.filter((n) => n.track === t);
    const startOf = (t: string) => Math.min(...of(t).map((n) => n.start));
    const [early, late] = [...tracks].sort((a, b) => startOf(a) - startOf(b)) as [string, string];
    const lateRests = r.rests.filter((x) => x.measure === m && x.track === late && x.xmlVoice === notes[0]!.xmlVoice);
    const earlyEnd = Math.max(...of(early).map((n) => n.end));
    const lateStart = startOf(late);
    const end = Math.max(...of(late).map((n) => n.end), ...lateRests.map((x) => x.end));
    const over = end - full;
    // queued: the late staff starts where the early one ends, and the voice is too long by less than that wait
    if (over <= 0 || lateStart !== earlyEnd || lateStart - over <= startOf(early) || lateRests.some((x) => x.start < lateStart)) continue;
    for (const d of r.dynamics) if (d.track === late && d.measure === m && d.at >= lateStart) d.at -= over;
    for (const t of r.tuplets) if (t.track === late && t.measure === m && t.xmlVoice === notes[0]!.xmlVoice && t.start >= lateStart) {
      t.start -= over;
      t.last -= over;
    }
    for (const x of [...of(late), ...lateRests]) {
      x.start -= over;
      x.end -= over;
    }
    moveOthersBack(r, notes[0]!, lateStart, over, full);
    count++;
    touched.add(m);
  }
  if (count === 0) return;
  r.warn.add(`a hand queued after the other hand in one voice read as starting after a rest (${count})`);
  for (const m of touched) r.contentLength[m] = Math.max(0, ...[...r.notes, ...r.rests].filter((x) => x.measure === m).map((x) => x.end));
}

/**
 * The reader laid a bar's other voices of the part out after a queued hand too (ft_Y_04.AC42): those that start from
 * where the hand waited and run past the bar move back with it, when they then fill the bar exactly after what stays.
 * Dynamics are by staff: the late staff's moved with the hand, the other staff's stay.
 */
function moveOthersBack(r: ScoreReader, queued: RawNote, lateStart: number, over: number, full: number): void {
  const m = queued.measure;
  const part = queued.track.split(':')[0];
  const others = new Map<string, (RawNote | RawRest)[]>();
  for (const x of [...r.notes, ...r.rests]) {
    if (x.measure !== m || x.track.split(':')[0] !== part || x.xmlVoice === queued.xmlVoice) continue;
    const key = `${x.track}|${x.xmlVoice}`;
    others.set(key, [...(others.get(key) ?? []), x]);
  }
  for (const items of others.values()) {
    const moving = items.filter((x) => x.start >= lateStart);
    const staying = items.filter((x) => x.start < lateStart);
    const reach = Math.max(...items.map((x) => x.end));
    if (moving.length === 0 || reach - over !== full || Math.min(...moving.map((x) => x.start)) - over < Math.max(0, ...staying.map((x) => x.end))) continue;
    for (const x of moving) {
      x.start -= over;
      x.end -= over;
    }
    for (const t of r.tuplets) if (t.track === items[0]!.track && t.measure === m && t.xmlVoice === items[0]!.xmlVoice && t.start >= lateStart) {
      t.start -= over;
      t.last -= over;
    }
  }
}

/** In a chord that holds some keys over a tie and strikes others, a touch or accent mark is the struck keys' alone (core_09.AC79). */
function touchOnStruckKeys(notes: Chart['notes']): void {
  const keyAt = (track: string, midi: number, tick: number) => `${track}|${midi}|${tick}`;
  const tied = new Set(notes.filter((n) => n.tieNext).map((n) => keyAt(n.track, n.midi, n.tick + n.dur)));
  const held = (n: Chart['notes'][number]) => tied.has(keyAt(n.track, n.midi, n.tick));
  const strikes = new Set(notes.filter((n) => !held(n)).map((n) => `${n.track}|${n.voice}|${n.tick}`));
  for (const n of notes) {
    if (!n.articulations || !held(n) || !strikes.has(`${n.track}|${n.voice}|${n.tick}`)) continue;
    const kept = n.articulations.filter((mark) => mark === 'fermata');
    if (kept.length > 0) n.articulations = kept;
    else delete n.articulations;
  }
}

/**
 * A tie onto a note that carries a staccato or accent is a slur the reader took for a tie (portato: two notes of one
 * pitch under a slur, each with a dot; Audiveris writes a tie, Czerny Op. 599 Nos 76 and 77), so the tie becomes a slur
 * and both notes are played. A fermata alone says nothing of a new stroke: a chord tied into a held bar stays tied
 * (Bartók, For Children, book 1 No. 8) (ft_Y_04.AC45).
 */
function portatoTies(r: ScoreReader): void {
  let count = 0;
  // one slur per place, however many notes of a chord were tied there
  const slurred = new Set<string>();
  const targetOf = (n: ScoreReader['notes'][number]): number => {
    const atBarEnd = n.end >= r.contentLength[n.measure]!;
    return r.notes.findIndex((x) => x.track === n.track && x.xmlVoice === n.xmlVoice && x.step === n.step && x.alter === n.alter && x.octave === n.octave && ((x.measure === n.measure && x.start === n.end) || (atBarEnd && x.measure === n.measure + 1 && x.start === 0)));
  };
  const targets = r.notes.map((n) => (n.tie ? targetOf(n) : -1));
  const tiedInto = new Set(targets);
  // a chord that also strikes a new key has its mark for that key: the tie stands (Bartók, For Children, book 1 No. 23)
  const strikesToo = (to: ScoreReader['notes'][number]) => r.notes.some((x, k) => x.track === to.track && x.xmlVoice === to.xmlVoice && x.measure === to.measure && x.start === to.start && !tiedInto.has(k));
  r.notes.forEach((n, i) => {
    const j = targets[i]!;
    if (j < 0 || !r.notes[j]!.marks?.some((mark) => mark !== 'fermata') || strikesToo(r.notes[j]!)) return;
    n.tie = false;
    const to = r.notes[j]!;
    const place = `${n.track}|${n.xmlVoice}|${n.measure}:${n.start}|${to.measure}:${to.start}`;
    if (!slurred.has(place)) r.slurs.push({ start: i, end: j });
    slurred.add(place);
    count++;
  });
  if (count > 0) r.warn.add(`ties onto a note with a staccato or accent read as slurs (${count})`);
}

/**
 * An empty measure a reader put between the end of one repeat and the start of the next (Audiveris writes one at a
 * printed `:||:`: Czerny Op. 599 Nos 45, 46 and 49) is taken out: a measure with no notes and no rests in any part, a
 * repeat ending at or just before it and one starting at or just after it. What it carried (a time signature, a page
 * or system start, the next repeat's start) goes to the measure after it (ft_Y_04.AC43).
 */
function emptyRepeatSeams(r: ScoreReader): void {
  const used = new Set([...r.notes, ...r.rests].map((x) => x.measure));
  const ends = new Set(r.repeatEnds);
  const starts = new Set(r.repeatStarts);
  const dropped: number[] = [];
  for (let m = 1; m < r.measureCount; m++) {
    if (!used.has(m) && (ends.has(m - 1) || ends.has(m)) && (starts.has(m) || starts.has(m + 1))) dropped.push(m);
  }
  if (dropped.length === 0) return;
  // a measure's new number; what ends in a dropped measure ends in the one before it
  const to = (m: number) => m - dropped.filter((d) => d < m).length;
  const toEnd = (m: number) => (dropped.includes(m) ? to(m) - 1 : to(m));
  for (const list of [r.notes, r.rests, r.meters, r.keys, r.tempos, r.dynamics, r.tuplets, r.words, r.chords, r.pedals, r.octaves, r.clefChanges]) for (const x of list) x.measure = to(x.measure);
  for (const x of r.road) x.measure = (atBarStart(x.sign) ? to : toEnd)(x.measure);
  for (const x of r.similes) x.measure = to(x.measure);
  for (const x of r.restRuns) Object.assign(x, { startBar: to(x.startBar), endBar: toEnd(x.endBar) });
  for (const x of r.rehearsals) x.bar = to(x.bar);
  // a rehearsal mark moved onto a bar that has one gives way to it
  const kept = r.rehearsals.filter((x, i) => r.rehearsals.findIndex((y) => y.bar === x.bar) === i);
  r.rehearsals.splice(0, r.rehearsals.length, ...kept);
  const renumber = (list: number[], f: (m: number) => number) => list.splice(0, list.length, ...list.map(f));
  renumber(r.repeatStarts, to);
  renumber(r.repeatEnds, toEnd);
  for (const x of r.endings) x.bar = (x.start ? to : toEnd)(x.bar);
  for (const [set, f] of [[r.pageStarts, to], [r.systemStarts, to], [r.meterShown, to], [r.numberGaps, to], [r.octaveShifts, to], [r.lateParts, to], [r.newPages, to], [r.shortSystems, to], [r.courtesyBars, to], [r.staffKeys, to], [r.sectionEnds, toEnd], [r.finalBars, toEnd]] as const) {
    const next = [...set].map(f);
    set.clear();
    for (const m of next) set.add(m);
  }
  const widths = [...r.widths].filter(([m]) => !dropped.includes(m)).map(([m, w]) => [to(m), w] as const);
  r.widths.clear();
  for (const [m, w] of widths) r.widths.set(m, w);
  for (const m of [...dropped].reverse()) {
    r.contentLength.splice(m, 1);
    r.implicit.splice(m, 1);
  }
  r.measureCount -= dropped.length;
  r.warn.add(`empty measures between two repeats taken out (${dropped.length})`);
}

/**
 * A printed bar cut in two by a repeat sign and written as two measures with time signatures of their own (3/4 as 2/4 and 1/4):
 * those signatures go, and the two are short bars of the meter round them (core_09.AC116).
 */
function cutBarMeters(r: ScoreReader): void {
  const full = (m: Meter) => (m.num * 4 * PPQ) / m.den, own = (measure: number) => r.meters.filter((x) => x.measure === measure).at(-1)?.value;
  for (let m = 1; m + 1 < r.measureCount; m++) {
    if (!r.repeatEnds.includes(m) && !r.repeatStarts.includes(m + 1)) continue;
    const before = r.meters.filter((x) => x.measure < m).at(-1)?.value, first = own(m), second = own(m + 1) ?? first, after = own(m + 2);
    if (!before || !first || !second || (after === undefined ? m + 2 < r.measureCount : !sameMeter(after, before))) continue;
    if (full(first) + full(second) !== full(before) || r.contentLength[m]! > full(first) || r.contentLength[m + 1]! > full(second)) continue;
    r.contentLength[m] = full(first);
    r.contentLength[m + 1] = full(second);
    const kept = r.meters.filter((x) => x.measure < m || x.measure > m + 2);
    r.meters.splice(0, r.meters.length, ...kept);
    for (const x of [m, m + 1, m + 2]) r.meterShown.delete(x);
  }
}

/** The measures shorter than their meter, with no word that they are, that make a whole bar with another beside a repeat sign (core_09.AC116). */
function cutBars(r: ScoreReader, bars: Chart['bars'], meterAt: (m: number) => Meter, repeats: Chart['repeats']): Set<number> {
  const jumps = r.road.filter((x) => !atBarStart(x.sign) && x.at >= r.contentLength[x.measure]!).map(({ sign, measure }) => ({ sign, bar: measure }));
  const wholes = bars.map((b) => ticksPerBar(meterAt(b.index)));
  const lengths = bars.map((b, m) => (r.contentLength[m]! > 0 && r.contentLength[m]! < wholes[m]! ? r.contentLength[m]! : b.endTick - b.startTick));
  for (;;) {
    const misfits = misfitBars({ bars: lengths.map((length, m) => ({ length, whole: wholes[m]!, pulse: pulseTicks(meterAt(m)) })), repeats, roadMap: jumps });
    const wrong = misfits.filter((m) => lengths[m]! !== bars[m]!.endTick - bars[m]!.startTick);
    if (wrong.length === 0) break;
    for (const m of wrong) lengths[m] = bars[m]!.endTick - bars[m]!.startTick;
  }
  const cut = bars.flatMap((b, m) => (lengths[m]! < b.endTick - b.startTick ? [m] : []));
  // a short last bar alone is the piece's own, which every reader of the chart knows (d120)
  return new Set(cut.some((m) => m < bars.length - 1) ? cut : []);
}

/** Bars from the time signatures and what each measure holds; `repeats` say where a printed bar may be cut in two. */
function layBars(r: ScoreReader, repeats: Chart['repeats']): { bars: Chart['bars']; meterAt: (m: number) => Meter } {
  const meterAt = (m: number): Meter => r.meters.filter((x) => x.measure <= m).pop()?.value ?? { num: 4, den: 4 };
  if (r.meters.length === 0) r.warn.add('no time signature: 4/4 assumed');
  const laid = (cut: ReadonlySet<number>): Chart['bars'] => {
    let tick = 0;
    return Array.from({ length: r.measureCount }, (_, m) => {
      const full = Math.round((meterAt(m).num * 4 * PPQ) / meterAt(m).den);
      const content = r.contentLength[m]!;
      const pickup = r.implicit[m] || cut.has(m) || (m === 0 && content > 0 && content < full);
      return { index: m, startTick: tick, endTick: (tick += pickup ? content || full : Math.max(content, full)) };
    });
  };
  const bars = laid(new Set());
  return { bars: laid(cutBars(r, bars, meterAt, repeats)), meterAt };
}

/** A whole note's length in quarters, and the others'. */
const TYPE_QUARTERS: Readonly<Record<string, number>> = { breve: 8, whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625 };

/**
 * The divisions per quarter a part's notes imply: for each note with a type and no tuplet, its duration over its
 * written length in quarters, the most common such value. Undefined when no note says.
 */
export function divisionsByTypes(part: XmlElement): number | undefined {
  const counts = new Map<number, number>();
  for (const measure of childrenOf(part, 'measure')) {
    for (const note of childrenOf(measure, 'note')) {
      const quarters = TYPE_QUARTERS[textOf(child(note, 'type'))];
      const duration = num(child(note, 'duration'));
      if (quarters === undefined || !duration || child(note, 'grace') || child(note, 'time-modification')) continue;
      const dots = childrenOf(note, 'dot').length;
      const unit = duration / (quarters * (2 - 0.5 ** dots));
      counts.set(unit, (counts.get(unit) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Where each part's first measure stands among the longest part's: parts are laid side by side by position, but a part
 * whose measure numbers start later (Audiveris on Beyer Op. 101 No. 64: a one-staff part holding only measures 17 to
 * 25, the line printed after the number) starts at the longest part's measure of that number, when every number of the
 * part then matches the longest part's there (ft_Y_04.AC54).
 */
function partOffsets(parts: readonly XmlElement[]): number[] {
  const numbers = parts.map((p) => childrenOf(p, 'measure').map((m) => m.attrs.number ?? ''));
  const longest = numbers.reduce((best, ns) => (ns.length > best.length ? ns : best), [] as string[]);
  return numbers.map((ns) => {
    if (ns === longest || ns.length === 0 || ns[0] === longest[0]) return 0;
    const at = longest.indexOf(ns[0]!);
    return at > 0 && ns.every((n, i) => longest[at + i] === n) ? at : 0;
  });
}

/**
 * The clefs of the staff `from` over the measures `first` to `last` put on the staff `into` its notes go to (core_09.AC90): the
 * one in force there at their start, the changes inside, and after them the clef each of the two is in itself.
 */
function moveClefs(r: ScoreReader, from: string, into: string, [first, last]: readonly [number, number]): void {
  const inForce = (track: string, measure: number) => {
    const changes = r.clefChanges.filter((c) => c.track === track && (c.measure < measure || (c.measure === measure && c.at === 0)));
    return changes.sort((a, b) => a.measure - b.measure || a.at - b.at).at(-1)?.clef ?? r.clefs.get(track) ?? (track.endsWith(':1') ? 'treble' : 'bass');
  };
  const within = (c: { measure: number }) => c.measure >= first && c.measure <= last;
  const opens = { track: into, measure: first, at: 0, clef: inForce(from, first) }, after = [into, from].map((track) => ({ track, measure: last + 1, at: 0, clef: inForce(track, last + 1) }));
  const kept = r.clefChanges.filter((c) => !(c.track === into && within(c))).map((c) => (c.track === from && within(c) ? { ...c, track: into } : c));
  r.clefChanges.splice(0, r.clefChanges.length, opens, ...kept, ...(last + 1 < r.measureCount ? after : []));
}

/**
 * A one-staff part that starts late and plays only where the piano part rests whole measures (Beyer Op. 101 No. 64:
 * the next page's right-hand exercise line, read as a part of its own beside the piano part's fillers) is put into the
 * piano part's staff of its clef, and the bar it comes in is named a seam (`lateParts`) where a book cuts its numbers.
 */
function latePart(r: ScoreReader, offsets: readonly number[]): void {
  const partOf = (track: string) => Number(track.split(':')[0]);
  const parts = [...new Set(r.trackOrder.map(partOf))];
  const piano = parts.filter((p) => (r.staves.get(p) ?? 1) === 2);
  if (piano.length !== 1) return;
  const pianoPart = piano[0]!;
  for (const p of parts) {
    const from = offsets[p] ?? 0;
    if (from === 0 || (r.staves.get(p) ?? 1) !== 1) continue;
    const measures = new Set([...r.notes, ...r.rests].filter((x) => partOf(x.track) === p).map((x) => x.measure));
    const pianoPlays = r.notes.some((n) => partOf(n.track) === pianoPart && measures.has(n.measure)) || r.rests.some((x) => partOf(x.track) === pianoPart && !x.whole && measures.has(x.measure));
    if (pianoPlays || [...measures].some((m) => m < from)) continue;
    const staff = r.clefs.get(`${p}:1`) === 'bass' ? 2 : 1;
    const into = `${pianoPart}:${staff}`;
    r.rests.splice(0, r.rests.length, ...r.rests.filter((x) => !(x.track === into && x.whole && measures.has(x.measure))));
    for (const list of [r.notes, r.rests, r.tuplets, r.dynamics, r.words, r.chords, r.pedals, r.octaves, r.similes]) for (const x of list) if (partOf(x.track) === p) x.track = into;
    moveClefs(r, `${p}:1`, into, [Math.min(...measures), Math.max(...measures)]);
    r.trackOrder.splice(0, r.trackOrder.length, ...r.trackOrder.filter((t) => partOf(t) !== p));
    r.lateParts.add(from);
    r.warn.add('a part that starts late, where the piano part rests, put into the piano part');
  }
}

/**
 * A system whose two staves the reader took for two one-staff parts, while the piano part around it sat out with
 * whole-measure fillers (Audiveris on Beyer Op. 101 No. 60: "2 parts along 3 systems"), is put back into the piano
 * part: the first one-staff part is its upper staff, the second its lower. Only where the piano part is absent from
 * the whole system and exactly two one-staff parts play there; a part left with nothing but fillers is dropped.
 */
function joinSplitSystems(r: ScoreReader): void {
  const partOf = (track: string) => Number(track.split(':')[0]);
  const parts = [...new Set(r.trackOrder.map(partOf))];
  const piano = parts.filter((p) => (r.staves.get(p) ?? 1) === 2);
  const single = parts.filter((p) => (r.staves.get(p) ?? 1) === 1);
  if (piano.length !== 1 || single.length < 2) return;
  const pianoPart = piano[0]!;
  const starts = [...r.systemStarts].sort((a, b) => a - b);
  const systems = starts.map((s, i) => [s, (starts[i + 1] ?? r.measureCount) - 1] as const);
  const inside = (m: number, [from, to]: readonly [number, number]) => m >= from && m <= to;
  // a part plays in a system when it has a note there, or a rest that is not a whole-measure one
  const plays = (p: number, sys: readonly [number, number]) =>
    r.notes.some((n) => partOf(n.track) === p && inside(n.measure, sys)) || r.rests.some((x) => partOf(x.track) === p && !x.whole && inside(x.measure, sys));
  let joined = 0;
  for (const sys of systems) {
    if (plays(pianoPart, sys)) continue;
    const there = single.filter((p) => plays(p, sys));
    if (there.length !== 2) continue;
    const staffOf = new Map([[there[0]!, 1], [there[1]!, 2]]);
    const move = (x: { track: string; measure: number }) => {
      const staff = staffOf.get(partOf(x.track));
      if (staff !== undefined && inside(x.measure, sys)) x.track = `${pianoPart}:${staff}`;
    };
    // the piano part's fillers go; the two parts' notes and rests take its staves
    r.rests.splice(0, r.rests.length, ...r.rests.filter((x) => !(partOf(x.track) === pianoPart && inside(x.measure, sys))));
    for (const list of [r.notes, r.rests, r.tuplets, r.dynamics, r.words, r.chords, r.pedals, r.octaves, r.similes]) list.forEach(move);
    for (const [p, staff] of staffOf) moveClefs(r, `${p}:1`, `${pianoPart}:${staff}`, sys);
    joined++;
  }
  if (joined === 0) return;
  // a one-staff part left with only fillers is no part
  for (const p of single) {
    if (r.notes.some((n) => partOf(n.track) === p) || r.rests.some((x) => partOf(x.track) === p && !x.whole)) continue;
    r.rests.splice(0, r.rests.length, ...r.rests.filter((x) => partOf(x.track) !== p));
    r.trackOrder.splice(0, r.trackOrder.length, ...r.trackOrder.filter((t) => partOf(t) !== p));
  }
  r.warn.add(`a system read as two one-staff parts joined into the piano part (${joined})`);
}

/** Whether every staff read belongs to one two-staff part (after `joinSplitSystems`): its tracks are then the hands. */
function onePianoPart(r: ScoreReader): boolean {
  const part = r.trackOrder[0]?.split(':')[0];
  return part !== undefined && (r.staves.get(Number(part)) ?? 1) === 2 && r.trackOrder.every((t) => t === `${part}:1` || t === `${part}:2`);
}

/** One track per staff that has notes or rests, hands from staves and clefs. */
function makeTracks(r: ScoreReader, onePiano: boolean): { tracks: Chart['tracks']; ids: Map<string, string> } {
  const tracks: Chart['tracks'] = [];
  const ids = new Map<string, string>();
  for (const key of r.trackOrder) {
    const [p, staff] = key.split(':').map(Number) as [number, number];
    const staves = r.staves.get(p) ?? 1;
    const clef = r.clefs.get(key) ?? (staff >= 2 ? 'bass' : 'treble');
    if (staff > 2) r.warn.add('staves past the second read as the left hand');
    const hand = staves >= 2 || staff >= 2 ? (staff === 1 ? 'RH' : 'LH') : clef === 'bass' ? 'LH' : 'RH';
    const id = onePiano ? (staff === 1 ? 'rh' : 'lh') : `p${p + 1}s${staff}`;
    ids.set(key, id);
    tracks.push({ id, role: 'play', hand, clef });
  }
  return { tracks, ids };
}

/** One map entry per change, from tick 0; a mark at the same tick as the one before replaces it, and no entry repeats the one before. */
function changeMap<T extends object>(marks: { tick: number; value: T }[], first: T, same: (a: T, b: T) => boolean): ({ tick: number } & T)[] {
  const out: ({ tick: number } & T)[] = [{ tick: 0, ...first }];
  for (const mk of [...marks].sort((a, b) => a.tick - b.tick)) {
    const last = out[out.length - 1]!;
    if (mk.tick === last.tick) Object.assign(last, mk.value);
    else out.push({ tick: mk.tick, ...mk.value });
  }
  // a later mark at the same tick can bring a change back to what was before it
  return out.filter((entry, i) => i === 0 || !same(out[i - 1]!, entry));
}

/** A *Fine* or a segno inside its bar, with as much after it as the piece's pick-up holds: the parts change there, and what is left is the next part's own pick-up (core_09.AC115). */
const beforePickup = (r: ScoreReader, { measure, at }: { measure: number; at: number }): boolean =>
  at > 0 && measure > 0 && r.contentLength[0]! < r.contentLength[measure]! && r.contentLength[measure]! - at === r.contentLength[0]!;

/** Measures printed as a repeat sign and written with no notes get the notes, rests, slurs, graces and tuplets they repeat. */
function fillSimiles(r: ScoreReader): void {
  for (const { track, measure, back } of [...r.similes].sort((a, b) => a.measure - b.measure)) {
    const from = measure - back, here = (x: { track: string; measure: number }) => x.track === track && x.measure === measure;
    if (from < 0 || r.notes.some(here)) continue;
    const copyOf = new Map<number, number>();
    r.notes.forEach((n, i) => { if (n.track === track && n.measure === from) copyOf.set(i, r.notes.length + copyOf.size); });
    if (copyOf.size === 0) continue;
    const there = <T extends { track: string; measure: number }>(list: readonly T[]): T[] => list.filter((x) => x.track === track && x.measure === from).map((x) => ({ ...x, measure }));
    r.rests.splice(0, r.rests.length, ...r.rests.filter((x) => !here(x)), ...there(r.rests));
    // a beam group of its own, so the two bars are never read as one group
    const group = 1 + r.notes.reduce((most, n) => Math.max(most, n.beam ?? 0), 0);
    r.notes.push(...there(r.notes).map((n) => (n.beam === undefined ? n : { ...n, beam: n.beam + group })));
    r.tuplets.push(...there(r.tuplets));
    r.graces.push(...r.graces.filter((g) => copyOf.has(g.main)).map((g) => ({ ...g, main: copyOf.get(g.main)! })));
    r.slurs.push(...r.slurs.filter((s) => copyOf.has(s.start) && copyOf.has(s.end)).map((s) => ({ start: copyOf.get(s.start)!, end: copyOf.get(s.end)! })));
    r.contentLength[measure] = Math.max(r.contentLength[measure]!, r.contentLength[from]!);
  }
}

/** The chart with the bar signs of the score (core_09.AC93, AC94); a bar that cannot be one is written out, with a warning. */
function withBarSigns(r: ScoreReader, chart: Chart, ids: ReadonlyMap<string, string>): Chart {
  const asked = r.similes.filter((s) => ids.has(s.track)).map((s) => ({ track: ids.get(s.track)!, bar: s.measure, back: s.back })).sort((a, b) => a.bar - b.bar);
  const barRepeats = asked.filter((s) => s.back === 1 && barRepeatProblem(chart, s) === undefined).map(({ track, bar }) => ({ track, bar }));
  if (barRepeats.length < asked.length) r.warn.add(`bars printed as a repeat sign written out (${asked.length - barRepeats.length})`);
  const restRuns = r.restRuns.filter((s) => restRunProblem(chart, s) === undefined);
  return { ...chart, ...(barRepeats.length > 0 ? { barRepeats } : {}), ...(restRuns.length > 0 ? { restRuns } : {}) };
}

/**
 * The signs of the road (core_09.AC91), each once, at the bar they start or end; left out with a warning when they do not
 * make a road the piece can play. Of two codas drawn with no *To Coda*, the first is where the player leaves.
 */
function readRoadMap(r: ScoreReader, { repeats, whole }: ReturnType<typeof readRepeats>, piece: Omit<Parameters<typeof upbeatProblem>[0], 'roadMap'>): Chart['roadMap'] {
  if (r.road.length === 0) return undefined;
  // a segno or a coda written past the middle of its bar belongs to the bar line after it
  const startOf = (x: { measure: number; at: number }) => (x.at > 0 && x.at * 2 >= r.contentLength[x.measure]! ? x.measure + 1 : x.measure);
  const signsWith = (inside: readonly RoadSign[]): RoadMark[] => {
    const signs: RoadMark[] = [];
    for (const x of r.road) {
      const mark = inside.includes(x.sign) && beforePickup(r, x) ? { sign: x.sign, bar: x.measure, upbeat: r.contentLength[0]! } : { sign: x.sign, bar: atBarStart(x.sign) ? startOf(x) : x.measure };
      if (!signs.some((s) => s.sign === mark.sign && s.bar === mark.bar)) signs.push(mark);
    }
    const codas = signs.filter((s) => s.sign === 'coda').sort((a, b) => a.bar - b.bar);
    if (codas.length === 2 && codas[0]!.bar > 0 && !signs.some((s) => s.sign === 'toCoda')) Object.assign(codas[0]!, { sign: 'toCoda', bar: codas[0]!.bar - 1 });
    // a Fine at the end of the coda says no more than the last bar line
    return codas.length > 0 ? signs.filter((s) => s.sign !== 'fine' || s.bar !== r.measureCount - 1) : signs;
  };
  // a segno late in its bar stands before the next part's pick-up where the piece can be played so, else it is the next bar line's
  const ways = [signsWith(['fine', 'segno']), signsWith(['fine'])];
  if (whole && ways[0]!.length === 0) return undefined;
  // with endings left out (`readRepeats`) the way back would play them all
  const road = whole ? ways.find((signs) => (roadProblem(signs, repeats, r.measureCount) ?? upbeatProblem({ ...piece, roadMap: signs })) === undefined) : undefined;
  if (road) return inRoadOrder(road);
  r.warn.add('jumps (D.C., D.S., Fine, Coda) not kept: the bars count once, as written');
  return undefined;
}

/** The bars under each ending's bracket, in order. A bracket with no end holds one bar, a first ending's runs to its repeat sign. */
function endingSpans(r: ScoreReader): { number: string; startBar: number; endBar: number }[] {
  // every part writes the bracket: each start counts once
  const starts = r.endings.filter((x, i) => x.start && r.endings.findIndex((y) => y.start && y.bar === x.bar) === i).sort((a, b) => a.bar - b.bar);
  const stops = r.endings.filter((x) => !x.start).map((x) => x.bar);
  return starts.map(({ number, bar }, i) => {
    const before = starts[i + 1]?.bar ?? Infinity;
    const firstOf = (bars: number[]) => bars.filter((b) => b >= bar && b < before).sort((a, b) => a - b)[0];
    return { number, startBar: bar, endBar: firstOf(stops) ?? (number === '1' ? firstOf(r.repeatEnds) : undefined) ?? bar };
  });
}

/** Whether the next repeat sign from `bar` on has no start after that bar: it goes back to the bar, which then cannot be a second ending too. */
function repeatedFrom(r: ScoreReader, bar: number): boolean {
  const end = Math.min(...r.repeatEnds.filter((b) => b >= bar));
  return Number.isFinite(end) && !r.repeatStarts.some((b) => b > bar && b <= end);
}

/**
 * Repeat pairs that follow each other, with their first and second endings (core_09.AC45). After a first
 * ending with no bracket after it the next bar is the second, as the second time goes on there. A repeat with other endings
 * (a third, a second with no first) is not kept, and its bars count once, as written; `whole` says whether every repeat is.
 */
function readRepeats(r: ScoreReader): { repeats: Chart['repeats']; whole: boolean } {
  const spans = endingSpans(r);
  const pairs: NonNullable<Chart['repeats']> = [];
  const read = new Set<(typeof spans)[number]>();
  let from = 0;
  for (const endBar of [...new Set(r.repeatEnds)].sort((a, b) => a - b)) {
    const startBar = Math.max(from, ...r.repeatStarts.filter((s) => s >= from && s <= endBar));
    from = endBar + 1;
    const inside = spans.filter((s) => !read.has(s) && s.startBar <= endBar && s.endBar >= startBar);
    const [first] = inside, next = spans.find((s) => s.startBar === endBar + 1);
    if (!first && (!next || next.number === '1')) {
      pairs.push({ startBar, endBar });
      continue;
    }
    // a first bracket drawn short of its repeat sign still runs to it: the second time leaves out all before the sign
    const after = endBar + 1;
    const second = next ?? (after < r.measureCount && !repeatedFrom(r, after) ? { number: '2', startBar: after, endBar: after } : undefined);
    if (inside.length > 1 || first?.number !== '1' || first.startBar < startBar || first.endBar > endBar || second?.number !== '2' || (r.repeatStarts.includes(after) && repeatedFrom(r, after))) continue;
    // a repeat sign at the end of the second ending leads to a third time
    if (r.repeatEnds.some((b) => b >= second.startBar && b <= second.endBar)) continue;
    // a repeat that starts under the second bracket ends it, as in the game's own notation
    const lastBar = Math.min(second.endBar, ...r.repeatStarts.filter((b) => b > second.startBar).map((b) => b - 1));
    pairs.push({ startBar, endBar, endings: { first: { startBar: first.startBar, endBar }, second: { startBar: second.startBar, endBar: lastBar } } });
    read.add(first).add(second);
    from = lastBar + 1;
  }
  const whole = spans.every((s) => read.has(s));
  if (!whole) r.warn.add('repeats with endings other than a first and a second not kept: their bars count once, as written');
  return { repeats: pairs.length > 0 ? pairs : undefined, whole };
}

function tempoMapOf(r: ScoreReader, at: (mk: Mark<unknown>) => number): Chart['tempoMap'] {
  // the first part that marks a tempo speaks for the score (as keys and meters come from the first part); a number wins over a word at the same place
  const part = Math.min(...r.tempos.map((t) => t.part), Infinity);
  const ofPart = r.tempos.filter((t) => t.part === part);
  const marks = ofPart.filter((t) => t.value.exact || !ofPart.some((o) => o.value.exact && o.measure === t.measure && o.at === t.at));
  if (marks.length === 0) r.warn.add(`no tempo in the score: ${DEFAULT_BPM} a minute assumed`);
  else if (marks.every((t) => !t.value.exact)) r.warn.add('tempo read from the tempo words only');
  const sorted = [...marks].sort((a, b) => at(a) - at(b));
  return changeMap(
    sorted.map((mk) => ({ tick: at(mk), value: { bpm: Math.round(mk.value.bpm * 100) / 100 } })),
    { bpm: Math.round((sorted[0]?.value.bpm ?? DEFAULT_BPM) * 100) / 100 },
    // a tempo written again after a *rit.* takes it back: the equal ones go when the words are in (`heardTempos`)
    () => false,
  );
}

/** Slurs whose two ends are notes of one track and voice at different times; one slur at a time per voice, though one may start on the note another ends on. */
function chartSlurs(r: ScoreReader, notes: Chart['notes']): NonNullable<Chart['slurs']> {
  if (r.openSlurs.size > 0) r.warn.add('slurs that never end left out');
  const out: NonNullable<Chart['slurs']> = [];
  const candidates = r.slurs
    .map(({ start, end }) => ({ a: notes[start]!, b: notes[end]! }))
    .sort((x, y) => x.a.tick - y.a.tick || y.b.tick - x.b.tick);
  for (const { a, b } of candidates) {
    if (a.track !== b.track && b.tick > a.tick) continue; // `chartHandSlurs`
    if (a.track !== b.track || a.voice !== b.voice || b.tick <= a.tick) {
      r.warn.add('slurs across voices, or on one chord, left out');
      continue;
    }
    if (out.some((o) => o.track === a.track && o.voice === a.voice && a.tick < o.endTick && o.startTick < b.tick)) {
      r.warn.add('nested or overlapping slurs kept as the outer one');
      continue;
    }
    out.push({ track: a.track, voice: a.voice, startTick: a.tick, endTick: b.tick });
  }
  return out;
}

/** The slurs that go from one staff to the other (core_09.AC126), one at a time; `chartSlurs` leaves out what is none. */
function chartHandSlurs(r: ScoreReader, notes: Chart['notes']): Direction[] {
  const out: Direction[] = [];
  for (const { a, b } of r.slurs.map(({ start, end }) => ({ a: notes[start]!, b: notes[end]! })).sort((x, y) => x.a.tick - y.a.tick || y.b.tick - x.b.tick)) {
    if (a.track === b.track || b.tick <= a.tick) continue;
    if (out.some((o) => a.tick < o.endTick)) r.warn.add('slurs from one staff to the other over another such slur left out');
    else out.push({ track: a.track, kind: 'handSlur', startTick: a.tick, endTick: b.tick });
  }
  return out;
}

/** The breath marks (core_09.AC127), each after its note. */
const chartBreaths = (r: ScoreReader, notes: Chart['notes']): Direction[] => {
  const seen = new Set<string>();
  return r.notes.flatMap((raw, i) => {
    if (!raw.breath) return [];
    const { track, tick, dur } = notes[i]!, key = `${track} ${tick + dur}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ track, kind: 'breath' as const, startTick: tick, endTick: tick + dur }];
  });
};

/** What stands after the root for each of MusicXML's kinds of chord (core_09.AC104). */
const HARMONY_KINDS: Readonly<Record<string, string>> = {
  major: '', minor: 'm', augmented: '+', diminished: 'dim', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', 'diminished-seventh': 'dim7', 'augmented-seventh': '7+', 'half-diminished': 'm7b5',
  'major-minor': 'mmaj7', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9', 'major-ninth': 'maj9', 'minor-ninth': 'm9', 'dominant-11th': '11', 'minor-11th': 'm11',
  'dominant-13th': '13', 'minor-13th': 'm13', 'suspended-second': 'sus2', 'suspended-fourth': 'sus4', power: '5',
};

/** What MusicXML's pedal signs do (core_09.AC100). */
const PEDAL_SIGNS: Readonly<Record<string, { down: boolean; up: boolean }>> = {
  start: { down: true, up: false }, resume: { down: true, up: false }, change: { down: true, up: true }, stop: { down: false, up: true }, discontinue: { down: false, up: true },
};

/** MusicXML's wedge types as they stand among the dynamic marks. */
const WEDGES: Readonly<Record<string, string>> = { crescendo: 'wedge crescendo', diminuendo: 'wedge diminuendo', stop: 'wedge stop' };

/** The hairpins of the reading (core_09.AC86): each from its start to its stop on one staff; one that never stops is left out. */
function chartHairpins(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): Direction[] {
  const out: Direction[] = [];
  const open = new Map<string, { kind: Hairpin; startTick: number }>();
  const signs = r.dynamics.filter((d) => d.value.startsWith('wedge ')).map((d) => ({ track: ids.get(d.track), tick: Math.min(at(d), end), kind: d.value.slice('wedge '.length) }));
  // a stop comes before a start at the same place
  for (const sign of signs.sort((a, b) => a.tick - b.tick || Number(b.kind === 'stop') - Number(a.kind === 'stop'))) {
    if (sign.track === undefined) continue;
    const from = open.get(sign.track);
    if (sign.kind !== 'stop') {
      if (from) r.warn.add('hairpins that never end left out');
      open.set(sign.track, { kind: sign.kind as Hairpin, startTick: sign.tick });
    } else if (from) {
      open.delete(sign.track);
      if (sign.tick > from.startTick) out.push({ track: sign.track, ...from, endTick: sign.tick });
    }
  }
  if (open.size > 0) r.warn.add('hairpins that never end left out');
  return out.sort((a, b) => a.startTick - b.startTick);
}

/** The chord symbols of the reading (core_09.AC104) on their staff; one at a place, whatever other parts repeat it. */
function chartChords(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): Direction[] {
  const seen = new Set<number>();
  return r.chords.flatMap((c) => {
    const track = ids.get(c.track), tick = at(c);
    if (track === undefined || tick < 0 || tick >= end || seen.has(tick)) return [];
    seen.add(tick);
    return [{ track, kind: 'chord' as const, text: c.name, startTick: tick, endTick: tick }];
  });
}

/** The octave lines of the reading (core_09.AC103), each from its start to its stop on one staff; the notes keep the pitch they sound. One that never stops is left out. */
function chartOctaves(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): Direction[] {
  const out: Direction[] = [], open = new Map<string, { kind: OctaveLine; startTick: number }>();
  let lost = 0;
  const signs = r.octaves.map((o) => ({ track: ids.get(o.track), tick: Math.min(at(o), end), kind: o.kind }));
  // a stop comes before a start at the same place
  for (const { track, tick, kind } of signs.sort((a, b) => a.tick - b.tick || Number(b.kind === 'stop') - Number(a.kind === 'stop'))) {
    if (track === undefined) continue;
    const from = open.get(track);
    open.delete(track);
    if (from && kind === 'stop') {
      if (tick > from.startTick) out.push({ track, ...from, endTick: tick });
    } else if (from) lost++;
    if (kind !== 'stop') open.set(track, { kind, startTick: tick });
  }
  if (lost + open.size > 0) r.warn.add('octave lines (8va) that never end left out: their notes stand where they sound');
  return out;
}

/** The pedal of the reading (core_09.AC100), a stretch from each press to where it comes up on any staff, is changed or the piece ends. */
function chartPedals(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): Direction[] {
  const out: Direction[] = [];
  let down: { track: string; tick: number } | null = null;
  // up before down at one place: together they are a change
  const signs = r.pedals.flatMap((p) => (ids.has(p.track) ? [{ ...p, track: ids.get(p.track)!, tick: Math.min(at(p), end) }] : [])).sort((a, b) => a.tick - b.tick || Number(b.up) - Number(a.up));
  for (const sign of [...signs, { track: '', tick: end, down: false, up: true }]) {
    // a press while it is down, with no release written, is a change
    if (down && sign.tick > down.tick) {
      out.push({ track: down.track, kind: 'pedal', startTick: down.tick, endTick: sign.tick });
      down = null;
    }
    if (sign.down) down ??= { track: sign.track, tick: sign.tick };
    else down = null;
  }
  return out;
}

/** The clefs a staff changes to (core_09.AC90), in time order; one after the last note changes nothing. */
function chartClefs(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): ClefChange[] {
  return r.clefChanges.flatMap((c) => {
    const track = ids.get(c.track), tick = at(c);
    return track === undefined || tick >= end ? [] : [{ track, tick, clef: c.clef }];
  });
}

/** The words of the reading (core_09.AC88) on their staff; one that every staff or part repeats at a place is kept once. */
function chartWords(r: ScoreReader, ids: Map<string, string>, end: number, at: (mk: { measure: number; at: number }) => number): Direction[] {
  const seen = new Set<string>();
  return r.words.flatMap((w) => {
    const track = ids.get(w.track), tick = at(w), once = `${tick} ${w.text.toLowerCase()}`;
    if (track === undefined || tick >= end || seen.has(once)) return [];
    seen.add(once);
    return [{ track, kind: 'words' as const, text: w.text, startTick: tick, endTick: tick }];
  });
}

/**
 * The steps of a *rit.* or *accel.* at `from` that the score writes out itself: tempos that go its way one after another, at most a
 * bar apart, the first at the word's place or inside a bar. A number that goes another way, or stands at the next bar line, is a
 * new tempo. One at the word's own place that does not go its way, or starts the piece, is the tempo the word starts from.
 */
function ownSteps(read: Chart['tempoMap'], from: number, until: number, way: -1 | 1, barTicks: number, plain: (tick: number) => boolean): number[] {
  const steps: number[] = [];
  let last = from, bpm = read.filter((t) => t.tick < from).at(-1)?.bpm;
  for (const t of read) {
    if (t.tick < from) continue;
    if (t.tick === from && (bpm === undefined || Math.sign(t.bpm - bpm) !== way)) {
      bpm = t.bpm; // the tempo the word starts from
      continue;
    }
    if (bpm === undefined || t.tick >= until || t.tick - last > barTicks || Math.sign(t.bpm - bpm) !== way) break;
    if (steps.length === 0 && t.tick !== from && !plain(t.tick)) break;
    steps.push(t.tick);
    last = t.tick;
    bpm = t.bpm;
  }
  return steps;
}

/** The tempos of the reading with what its words do to them (core_09.AC89); a word whose steps the score writes out sounds as those. */
function heardTempos(read: Chart['tempoMap'], directions: readonly Direction[], bars: Chart['bars'], road: Pick<Chart, 'repeats' | 'roadMap'>): Chart['tempoMap'] {
  const words = directions.filter((d) => d.kind === 'words').map((d) => ({ d, kind: wordKind(d.text ?? '') })).sort((a, b) => a.d.startTick - b.d.startTick);
  const barStarts = new Set(bars.map((b) => b.startTick));
  const passing = new Set<number>(), sounding: Direction[] = [];
  for (const { d, kind } of words) {
    const until = words.find((w) => w.d.startTick > d.startTick && (w.kind === 'tempo' || changesTempo(w.kind)))?.d.startTick ?? Infinity;
    const bar = bars.find((b) => d.startTick < b.endTick)!, way = kind === 'faster' || kind === 'quicker' ? 1 : -1;
    const steps = kind === 'slower' || kind === 'faster' || kind === 'held' || kind === 'quicker' ? ownSteps(read, d.startTick, until, way, bar.endTick - bar.startTick, (tick) => !barStarts.has(tick)) : [];
    for (const tick of steps) passing.add(tick);
    if (steps.length === 0) sounding.push(d);
  }
  return tempoMapWith(read.map((t) => (passing.has(t.tick) ? { ...t, passing: true as const } : t)), sounding, bars, road);
}

/** Each dynamic mark goes on the first note of its staff from its place on (the lowest of a chord); pp to ff, sf, sfz and fp only. */
function applyDynamics(r: ScoreReader, notes: Chart['notes'], ids: Map<string, string>, at: (mk: { measure: number; at: number }) => number): void {
  const marks = r.dynamics.filter((d) => !d.value.startsWith('wedge ')).map((d) => ({ ...d, tick: at(d) })).sort((x, y) => x.tick - y.tick);
  for (const mark of marks) {
    if (!isDynamic(mark.value) && !isSudden(mark.value)) {
      r.warn.add('dynamic marks other than pp, p, mp, mf, f, ff, sf, sfz and fp left out');
      continue;
    }
    const track = ids.get(mark.track);
    const note = notes.find((x) => x.track === track && x.tick >= mark.tick);
    // a note carries one: the last level written, or a sudden accent where no level is
    if (note && isDynamic(mark.value)) {
      note.dynamic = mark.value;
      delete note.sudden;
    } else if (note) {
      if (note.dynamic === undefined && isSudden(mark.value)) note.sudden = mark.value;
    }
    else r.warn.add('dynamic marks after the last note of their staff left out');
  }
}

/** The reading's marks, each set of bars in order. */
function scoreMarks(r: ScoreReader): ScoreMarks {
  const sorted = (set: Set<number>) => [...set].sort((a, b) => a - b);
  return { pageStarts: sorted(r.pageStarts), systemStarts: sorted(r.systemStarts), sectionEnds: sorted(r.sectionEnds), meterShown: sorted(r.meterShown), ...(r.guessedDots.size > 0 ? { guessedDots: sorted(r.guessedDots) } : {}), ...(r.numberGaps.size > 0 ? { numberGaps: sorted(r.numberGaps) } : {}), ...(r.octaveShifts.size > 0 ? { octaveShifts: sorted(r.octaveShifts) } : {}), ...(r.lateParts.size > 0 ? { lateParts: sorted(r.lateParts) } : {}), ...(r.newPages.size > 0 ? { newPages: sorted(r.newPages) } : {}), ...(r.shortSystems.size > 0 ? { shortSystems: sorted(r.shortSystems) } : {}), ...(r.courtesyBars.size > 0 ? { courtesyBars: sorted(r.courtesyBars) } : {}), ...(r.staffKeys.size > 0 ? { staffKeys: sorted(r.staffKeys) } : {}), ...(r.finalBars.size > 0 ? { finalBars: sorted(r.finalBars) } : {}), rehearsals: r.rehearsals };
}

/** The page's width less its margins, in tenths, when the score's layout gives them (ft_Y_04.AC60). */
function pageSpanOf(root: XmlElement): number | undefined {
  const layout = childAt(root, 'defaults', 'page-layout');
  const pageWidth = num(child(layout, 'page-width'));
  const allMargins = layout ? childrenOf(layout, 'page-margins') : [];
  const pageMargins = allMargins.find((m) => (m.attrs.type ?? 'both') === 'both') ?? allMargins[0];
  const left = num(child(pageMargins, 'left-margin'));
  const right = num(child(pageMargins, 'right-margin'));
  return pageWidth !== undefined && left !== undefined && right !== undefined ? pageWidth - left - right : undefined;
}

/** Read a MusicXML document's text as a chart named `id`. */
/**
 * The part the score's layout is read from: the first with two staves (the piano), else the first. Audiveris can put
 * one-staff parts before the piano part, kept hidden where they are empty (Gurlitt Op. 82 pages 12-16: two "Voice"
 * parts that hold only one system); their barlines are plain where the piano part has its final barlines, so reading
 * the layout from the first part lost where numbers end.
 */
function leadPart(parts: readonly XmlElement[]): number {
  const piano = parts.findIndex((part) => childrenOf(part, 'measure').some((m) => childrenOf(m, 'attributes').some((a) => (num(child(a, 'staves')) ?? 1) >= 2)));
  return piano >= 0 ? piano : 0;
}

export function musicXmlToChart(text: string, id: string): MusicXmlResult {
  let root: XmlElement;
  try {
    root = parseXml(text);
  } catch (e) {
    return { ok: false, reason: `not readable XML: ${e instanceof XmlError ? e.message : String(e)}` };
  }
  if (root.name === 'score-timewise') return { ok: false, reason: 'a score-timewise file: save it as score-partwise (the usual MusicXML)' };
  if (root.name !== 'score-partwise') return { ok: false, reason: `not a MusicXML score (the root is <${root.name}>)` };
  const parts = childrenOf(root, 'part');
  const offsets = partOffsets(parts);
  const measureCount = parts.reduce((most, p, i) => Math.max(most, offsets[i]! + childrenOf(p, 'measure').length), 0);
  if (measureCount === 0) return { ok: false, reason: 'the score has no measures' };

  const r = new ScoreReader(measureCount);
  r.pageSpan = pageSpanOf(root);
  r.lead = leadPart(parts);
  // the lead part first, so its layout is known when the others are read; each keeps its own index
  for (const p of [r.lead, ...[...parts.keys()].filter((i) => i !== r.lead)]) {
    r.readPart(parts[p]!, p, offsets[p]);
    if (p === r.lead) {
      r.closeSystem();
      r.judgeSystems();
    }
  }
  // tracks in part order, as the parts stand in the score
  r.trackOrder.sort((a, b) => Number(a.split(':')[0]) - Number(b.split(':')[0]));
  if (r.notes.length === 0) return { ok: false, reason: 'the score has no notes to play' };

  fillSimiles(r);
  latePart(r, offsets);
  joinSplitSystems(r);
  chordMarks(r);
  portatoTies(r);
  emptyRepeatSeams(r);
  cutBarMeters(r);
  const meterOfMeasure = (m: number): Meter => r.meters.filter((x) => x.measure <= m).pop()?.value ?? { num: 4, den: 4 };
  falseRestDots(r, meterOfMeasure);
  lateHand(r, meterOfMeasure);
  chainedTriplets(r, meterOfMeasure);
  unmarkedTriplets(r, meterOfMeasure);
  dotTuplets(r, meterOfMeasure);
  fingerHeads(r);
  dotAsNote(r, meterOfMeasure);
  lostDots(r, meterOfMeasure);
  misplacedBars(r, meterOfMeasure);
  const kept = readRepeats(r);
  const { bars, meterAt } = layBars(r, kept.repeats);
  const at = (mk: { measure: number; at: number }) => bars[mk.measure]!.startTick + mk.at;
  const { tracks, ids } = makeTracks(r, onePianoPart(r));
  const voiceIds = new Map<string, number>();
  const voiceOf = (track: string, xmlVoice: string): number => {
    const key = `${track}/${xmlVoice}`;
    const known = voiceIds.get(key);
    if (known !== undefined) return known;
    const before = [...voiceIds.keys()].filter((k) => k.startsWith(`${track}/`)).length;
    if (before >= 4) r.warn.add('voices past the fourth in a staff merged into the fourth');
    const v = Math.min(4, before + 1);
    voiceIds.set(key, v);
    return v;
  };

  const read: Chart['notes'] = r.notes.map((n) => {
    const spelling = { step: n.step, alter: n.alter, octave: n.octave };
    return {
      tick: at({ measure: n.measure, at: n.start }),
      dur: n.end - n.start,
      midi: spellingToMidi(spelling),
      spelling,
      track: ids.get(n.track)!,
      voice: voiceOf(n.track, n.xmlVoice),
      bar: n.measure,
      ...(n.finger !== undefined ? { finger: n.finger } : {}),
      ...(n.tie ? { tieNext: true } : {}),
      ...(n.marks ? { articulations: sortedMarks(n.marks) } : {}),
      ...(n.rolled ? { rolled: n.rolled } : {}),
      ...(n.courtesy ? { courtesy: n.courtesy } : {}),
      ...(n.gliss ? { gliss: SLIDE_READ } : {}),
    };
  });
  touchOnStruckKeys(read);
  const { notes, turned } = chordFingersUpright(read, (track) => tracks.find((t) => t.id === track)?.hand ?? null);
  if (turned > 0) r.warn.add(`fingers of a chord read from the wrong end turned over (${turned})`);
  const graces = chartGraces(r, notes);
  const rests: Chart['rests'] = r.rests
    .filter((x) => ids.has(x.track))
    .map((x) => ({ tick: at({ measure: x.measure, at: x.start }), dur: x.end - x.start, track: ids.get(x.track)!, voice: voiceOf(x.track, x.xmlVoice), bar: x.measure }));

  const slurs = chartSlurs(r, notes);
  const tuplets: NonNullable<Chart['tuplets']> = r.tuplets
    .filter((t) => ids.has(t.track))
    .map((t) => ({ track: ids.get(t.track)!, voice: voiceOf(t.track, t.xmlVoice), startTick: at({ measure: t.measure, at: t.start }), endTick: at({ measure: t.measure, at: t.last }), actual: t.actual, normal: t.normal }))
    // a tuplet mark over one onset (a reader's lone triplet note, Czerny Op. 599 No. 63) is no group: the note keeps its length unmarked
    .filter((t) => {
      if (t.endTick > t.startTick) return true;
      r.warn.add('a tuplet mark over one note left unmarked');
      return false;
    });
  // before the notes are sorted: the ornaments find their notes by the reading's order
  const { keyMap, ornaments } = keysAndOrnaments(r, notes, at);
  notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  settleSigns(r, notes);
  applyDynamics(r, notes, ids, at);
  const directions = [...chartHandSlurs(r, notes), ...chartBreaths(r, notes), ...chartHairpins(r, ids, bars.at(-1)!.endTick, at), ...chartWords(r, ids, bars.at(-1)!.endTick, at), ...chartPedals(r, ids, bars.at(-1)!.endTick, at), ...chartOctaves(r, ids, bars.at(-1)!.endTick, at), ...chartChords(r, ids, bars.at(-1)!.endTick, at)].sort((a, b) => a.startTick - b.startTick);
  const { repeats } = kept;
  const meterMap = changeMap(
    r.meters.map((mk) => ({ tick: at(mk), value: mk.value })),
    meterAt(0),
    sameMeter,
  );
  const roadMap = readRoadMap(r, kept, { bars, meterMap, ppq: PPQ, notes, tuplets });
  const chords = chordsOfSymbols({ bars, meterMap, directions });
  const midis = [...notes.map((n) => n.midi), ...graces.map((g) => g.pitch.midi), ...ornamentMidis(ornaments.ornaments ?? [])];
  const chart = {
    schemaVersion: CHART_SCHEMA_VERSION,
    id,
    contentVersion: 1,
    title: textOf(childAt(root, 'work', 'work-title')) || textOf(child(root, 'movement-title')) || id,
    level: 1,
    ppq: PPQ,
    tempoMap: heardTempos(tempoMapOf(r, at), directions, bars, { repeats, roadMap }),
    meterMap,
    keyMap,
    ...withClefs(tracks, chartClefs(r, ids, bars.at(-1)!.endTick, at)),
    notes,
    rests,
    bars,
    phrases: [],
    ...(chords === undefined ? {} : { chords }),
    ...(repeats ? { repeats } : {}),
    ...(roadMap ? { roadMap } : {}),
    ...(slurs.length > 0 ? { slurs } : {}),
    ...(tuplets.length > 0 ? { tuplets } : {}),
    ...(graces.length > 0 ? { graces } : {}),
    ...ornaments,
    ...(directions.length > 0 ? { directions } : {}),
    range: { low: midis.reduce((a, b) => Math.min(a, b)), high: midis.reduce((a, b) => Math.max(a, b)) },
  };
  const parsed = chartSchema.safeParse(chart);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return { ok: false, reason: `the reading broke a chart rule: ${issue.message} at ${issue.path.join('.')}` };
  }
  const marks = scoreMarks(r);
  const names = new Map((child(root, 'part-list')?.children ?? []).filter((c): c is XmlElement => typeof c !== 'string' && c.name === 'score-part').map((sp) => [sp.attrs.id, textOf(child(sp, 'part-name')).trim()]));
  const partNames: Record<string, string> = {};
  for (const [key, id] of ids) {
    const name = names.get(parts[Number(key.split(':')[0])]?.attrs.id ?? '');
    if (name) partNames[id] = name;
  }
  return { ok: true, chart: withBarSigns(r, parsed.data, ids), warnings: r.warn.list(), marks, partNames };
}

/** The score inside a compressed `.mxl`: the one `META-INF/container.xml` names, else the first `.xml` outside META-INF. */
export function mxlRootPath(containerXml: string | undefined, names: readonly string[]): string | undefined {
  if (containerXml) {
    try {
      const path = childAt(parseXml(containerXml), 'rootfiles', 'rootfile')?.attrs['full-path'];
      if (path && names.includes(path)) return path;
    } catch {
      // a damaged container: take the first score file
    }
  }
  return names.find((n) => !n.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(n));
}

/** Text of a score file: UTF-8, or UTF-16 when it starts with a byte-order mark (some exporters write it). */
export function scoreText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  return new TextDecoder('utf-8').decode(bytes);
}

/** The score text inside a compressed MusicXML archive, given its entries and a way to read one (sync zlib, or pre-read). */
export function mxlScoreText(entries: readonly ZipEntry[], contents: (entry: ZipEntry) => Uint8Array): string {
  const container = entries.find((e) => e.name === 'META-INF/container.xml');
  const path = mxlRootPath(container ? scoreText(contents(container)) : undefined, entries.map((e) => e.name));
  const score = entries.find((e) => e.name === path);
  if (!score) throw new Error('no score file inside the .mxl');
  return scoreText(contents(score));
}
