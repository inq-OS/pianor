import { METERS, METER_SIGNS, PPQ, groupedMeter, inMeterNotes, isCompound, meterName, meterNotes, meterText, pulseTicks, sameMeter, spellingToMidi, ticksPerBar, type Clef, type Meter, type MeterChange, type Spelling } from '../chart/index.ts';
import { abcOctaveLine, type OctaveLine } from '../chart/octaveLines.ts';
import { CHORD_SUFFIXES, chordNameOf } from '../chart/chordSymbols.ts';
import { leadsOf, misfitBars, type PartedBars } from '../chart/shortBars.ts';
import { fillsTuplet, startsTuplet } from '../chart/tuplets.ts';
import { inMode, keyAlters, MODE_COLOURS, sameKey, type KeyName, type ModeName } from '../chart/key.ts';
import { isDynamic, isSudden, type Dynamic, type Sudden } from '../chart/dynamics.ts';
import { tempoFromWords, wordKind } from '../chart/words.ts';
import { ABC_ROAD_SIGNS, abcRoadSign, atBarStart, type RoadMark, type RoadSign } from '../chart/roadMap.ts';
import { abcSpan, isAtPlace, type Direction, type Hairpin } from '../chart/directions.ts';
import { SWING_METERS } from '../chart/swing.ts';
import { ABC_ARTICULATIONS, isPortato, opposedMark, sortedMarks, type Articulation } from '../chart/articulations.ts';
import { ABC_ORNAMENTS, neighbourLetter, usesLower, usesUpper, type OrnamentKind } from '../chart/ornaments.ts';
import { MAX_GRACE_GROUP } from '../chart/schema.ts';

/** How many fifths a natural letter lies from C; a sharp puts it seven more up, a flat seven down. */
const LETTER_FIFTHS: Readonly<Record<string, number>> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
/** The words of a mode after the home note, by the three letters ABC reads. */
const MODE_WORDS: Readonly<Record<string, ModeName>> = { maj: 'major', ion: 'major', min: 'minor', aeo: 'minor', mix: 'mixolydian', dor: 'dorian', phr: 'phrygian', lyd: 'lydian', loc: 'locrian' };
const MOST_SIGNS = 7;

/** Reads a K: name such as `C`, `Cmaj`, `F#m`, `Bb`, `Dmin`, `Ddor`, `GMixolydian`: its signature (fifths) and mode. Undefined for anything else. */
export function readKey(name: string): KeyName | undefined {
  const m = /^([A-G])([#b]?)(m|(maj|min)(?:or)?|(ion|aeol|dor|phryg|lyd|mixolyd|locr)ian|(ion|aeo|dor|phr|lyd|mix|loc))?$/i.exec(name);
  if (!m || !/^[A-G]/.test(name)) return undefined;
  const word = m[3] ?? 'maj', mode = word === 'm' ? 'minor' : MODE_WORDS[word.slice(0, 3).toLowerCase()];
  if (mode === undefined) return undefined;
  const home = LETTER_FIFTHS[m[1]!]! + (m[2] === '#' ? 7 : m[2] ? -7 : 0), fifths = home - MODE_COLOURS[mode];
  return Math.abs(fifths) > MOST_SIGNS ? undefined : { fifths, ...inMode(mode) };
}

/** Reads an accidental before a note: ^ sharp, ^^ double sharp, _ flat, __ double flat, = natural. `alter` is undefined when none is written. */
const readAccidental = (s: string, from: number): { alter: number | undefined; next: number } => {
  if (s[from] === '^') return s[from + 1] === '^' ? { alter: 2, next: from + 2 } : { alter: 1, next: from + 1 };
  if (s[from] === '_') return s[from + 1] === '_' ? { alter: -2, next: from + 2 } : { alter: -1, next: from + 1 };
  if (s[from] === '=') return { alter: 0, next: from + 1 };
  return { alter: undefined, next: from };
};
import type { Diagnostic } from './diagnostics.ts';

/**
 * A strict reader for the beginner subset of ABC notation (docs/authoring/au02-abc-subset.md).
 * Anything outside the subset is an error with a line and column, never silently accepted:
 * words and chord symbols it does not know, other decorations, overlays over several bars.
 * It turns text into notes and rests on a tick timeline; checking against a level is the linter's job.
 */

/** The meters the compiler reads (d332), by name. */
export const SUPPORTED_METERS: readonly string[] = METERS.map(meterName);
const WHOLE_NOTE_TICKS = PPQ * 4;

export interface AbcNote {
  midi: number;
  spelling: Spelling;
  finger?: number;
  /** Tied to the next note of the same pitch. */
  tieNext?: boolean;
  /** A dynamic mark written before this note (or chord): it holds from here on (core_09.AC14). */
  dynamic?: Dynamic;
  /** A sudden accent written before this note or chord: sf, sfz or fp (core_09.AC87). */
  sudden?: Sudden;
  /** The touch, accent and fermata marks written before this note or its chord (core_09.AC79). */
  articulations?: Articulation[];
  /** On every note of a chord after `!arpeggio!` (core_09.AC95). */
  rolled?: true;
  /** `!courtesy!` before the note: its accidental is printed though not needed (core_09.AC96). */
  courtesy?: true;
  /** The small note of a long appoggiatura, `{c1}` (core_09.AC97). */
  leaning?: true;
  /** After `!~(!`: a glissando to the next note, so many half steps up or down (core_09.AC98). */
  gliss?: number;
}

/** A grace note written before a note: no length (core_09.AC31, d121); `{gab}C` writes a group of them (core_09.AC60). `slash` is `{/g}`. */
export interface AbcGrace {
  note: AbcNote;
  slash: boolean;
  line: number;
  column: number;
}

/** An ornament sign on a note (`!trill!C`, core_09.AC60, d306), with the neighbour notes it uses, spelled in the key and bar. */
export interface AbcOrnament {
  kind: OrnamentKind;
  upper?: AbcNote;
  lower?: AbcNote;
}

export type AbcItem =
  | { kind: 'notes'; tick: number; dur: number; notes: AbcNote[]; line: number; column: number; graces?: AbcGrace[]; ornament?: AbcOrnament; voice?: 2 }
  | { kind: 'rest'; tick: number; dur: number; line: number; column: number; voice?: 2 };

export interface AbcVoice {
  /** Voice id as written ("RH", "LH", "ACC"), or "" for a piece without V: lines. */
  id: string;
  clef?: 'treble' | 'bass';
  items: AbcItem[];
  /** Complete bars in this voice. */
  bars: number;
  /** The ticks of a short first bar, a pick-up (d120); 0 without one. The next bar starts here. */
  pickup: number;
  /** The ticks of every bar (core_09.AC116). */
  barLengths: number[];
  /** Where the music ends: the end of the last bar, which may be short (d120). */
  endTick: number;
  /**
   * Repeats as written (`|:` to `:|`), 0-based bars, in order (core_09.AC17); with first and second endings (`|1`, `:|2`)
   * the repeat ends with the first ending and the second follows it (core_09.AC45).
   */
  repeats: AbcRepeat[];
  /** Slurs as written (`(` to `)`), from the first note to the last note's start, in ticks (core_09.AC26); `voice: 2` in an overlay. */
  slurs: { startTick: number; endTick: number; voice?: 2 }[];
  /**
   * Tuplets as written (`(3` and three notes, chords or rests; `(p:q:r`, r members played in the time of q for p), from the
   * first member's start to the last's (core_09.AC49, AC81, d163); `voice: 2` in an overlay.
   */
  tuplets: { startTick: number; endTick: number; actual: number; normal: number; voice?: 2 }[];
  /** Directions along the staff: hairpins, from `!<(!` to where the note before `!<)!` ends (core_09.AC86), and words, `"^dolce"` (core_09.AC88). */
  directions: Omit<Direction, 'track'>[];
  /** The signs of the road, `!D.C.alfine!`, `!fine!` (core_09.AC91). */
  roadMap: RoadMark[];
  /** The bars marked `!simile!`, printed as a bar repeat sign (core_09.AC93). */
  barRepeats: { bar: number; line: number }[];
  /** The rests of two bars or more, `Z4` (core_09.AC94). */
  restRuns: BarSpan[];
  /** The clefs written inside the music, `[K:clef=bass]` or a K: line, from where they stand on (core_09.AC90). */
  clefChanges: { tick: number; clef: Clef }[];
  /** Where the V: line was written. */
  line: number;
}

/** Bars from `startBar` to `endBar`, 0-based, both included. */
export interface BarSpan {
  startBar: number;
  endBar: number;
}

/** A written repeat (core_09.AC17), with its first and second endings when it has them (core_09.AC45). */
export interface AbcRepeat extends BarSpan {
  endings?: { first: BarSpan; second: BarSpan };
}

/** A tempo written in a Q: line: from `tick`, in quarters a minute, with its word if it has one. */
export interface TempoWritten {
  tick: number;
  bpm: number;
  text?: string;
}

export interface ParsedAbc {
  title?: string;
  meter?: Meter;
  /** Quarter-note beats per minute. */
  bpm?: number;
  /** The word of the header's `Q:` (core_09.AC88): `Q:"Allegro" 1/4=120`. */
  tempoWord?: string;
  /** The tempos a Q: line in the music changes to, each from a bar line, in time order (core_09.AC89); absent when there are none. */
  tempoChanges?: TempoWritten[];
  /** `R:swing`: even eighths played long and short (ft_1_58 rule 5, core_09.AC80). */
  swing?: true;
  /** The K: signature; C major when the piece has none yet. */
  key: KeyName;
  /** The keys a K: line in the music changes to, each from a bar line, in time order (core_09.AC56); absent when the key never changes. */
  keyChanges?: (KeyName & { tick: number })[];
  /** The meters an M: line in the music changes to, each from a bar line, in time order (core_09.AC78); absent when the meter never changes. */
  meterChanges?: MeterChange[];
  voices: AbcVoice[];
  diagnostics: Diagnostic[];
}

/** Info fields that carry no music and are ignored. */
const IGNORED_FIELDS = new Set(['X', 'C', 'N', 'Z', 'S', 'R', 'H', 'B', 'D', 'G', 'O', 'W', 'w', 'I', 'U', 'A', 'F', 'P', 's', 'm', 'r']);

const NESTED_SLURS = 'nested slurs are not supported (a slur must end with ")" before the next one starts, or on its first note)';

/** What each voice of one hand keeps for itself: where it is in time, and its open tie, slur and accidentals (d164). */
interface Layer {
  tick: number;
  barErrored: boolean;
  pendingTie: { midis: number[]; pitches: string[]; line: number; column: number } | null;
  openSlur: { line: number; column: number; startTick: number | null } | null;
  /** The slur a second `(` opened on the last note of the open one, `(C D (E) F)`, until the first `)` (core_09.AC128). */
  nextSlur: { line: number; column: number; startTick: number | null } | null;
  /**
   * The tuplet a `(3` or `(p:q:r` opened, until its last member (core_09.AC49, AC81): `actual` notes in the time of `normal`,
   * `members` of them written, `count` in so far and their written length together.
   */
  openTuplet: { line: number; column: number; startTick: number; actual: number; normal: number; members: number; written: number; count: number } | null;
  accidentals: Map<string, number>;
}

const newLayer = (): Layer => ({ tick: 0, barErrored: false, pendingTie: null, openSlur: null, nextSlur: null, openTuplet: null, accidentals: new Map() });

/**
 * The printed number of the voice's bar `index` (core_09.AC25), for a message: a short first bar with music after it is
 * bar 0. `printedBar` says the same of a finished chart; here the piece is still being read.
 */
function printedIn(voice: { shortBars: readonly { bar: number }[]; bars: number }, index: number): number {
  return voice.bars > 0 && voice.shortBars[0]?.bar === 0 && (index > 0 || voice.bars > 1) ? index : index + 1;
}

/** Keep the accidentals of the pitches a tie carries into the next bar (core_09.AC11), forget the rest. */
function carryAccidentals(layer: Layer): void {
  const carried = new Map<string, number>();
  for (const pitch of layer.pendingTie?.pitches ?? []) {
    const alter = layer.accidentals.get(pitch);
    if (alter !== undefined) carried.set(pitch, alter);
  }
  layer.accidentals.clear();
  for (const [pitch, alter] of carried) layer.accidentals.set(pitch, alter);
}

interface VoiceState extends AbcVoice, Layer {
  /** The Q: lines written in this voice's music (core_09.AC89), where they stand in the text. */
  tempos: (TempoWritten & { line: number; column: number })[];
  /** 2 between a `&` and the next bar line: the music goes to voice 2 of this hand (core_09.AC52, d164). */
  layer: 1 | 2;
  /** Voice 1's own state while voice 2 is written; voice 2's state between overlays. */
  other: Layer;
  /** This bar has an overlay; `mainFilled` is how much voice 1 holds in it. */
  overlaid: boolean;
  mainFilled: number;
  barMeters: Meter[];
  /** Bars shorter than the meter, where their bar line is; `misfitBars` says which may be (d120, core_09.AC116). */
  shortBars: { bar: number; filled: number; meter: Meter; line: number; column: number }[];
  /** The last bar closed so far, to check at the end that it and a pick-up make one whole bar (d120), in its own meter. */
  lastBar: { filled: number; errored: boolean; meter: Meter; line: number; column: number } | null;
  barStart: number;
  /** The bar a `|:` opened, until its `:|`. */
  repeatOpen: number | null;
  /** The ending being read (core_09.AC45): a first one until its `:|`, a second one until `||`, `|]` or `|:` (or one bar). */
  ending: { n: 1 | 2; startBar: number; first?: BarSpan; repeat?: number; line: number; column: number } | null;
  /** A first ending closed by its `:|`, until the second ending opens right after it. */
  awaitSecond: { first: BarSpan; repeat: number; line: number; column: number } | null;
  /*
   * From Layer: `openSlur` is the slur a `(` opened, until its `)` (`startTick` set by the first note after it,
   * core_09.AC26); `accidentals` are those written in this bar, by pitch (step and octave, e.g. F#4 is "F4"), to the bar line.
   */
  /** The hairpin a `!<(!` or `!>(!` opened, until its close (core_09.AC86). */
  /** Where the pedal went down, until it comes up (core_09.AC100). */
  openPedal: number | null;
  /** The octave line that is open (core_09.AC103). */
  openOctave: { kind: OctaveLine; startTick: number; line: number; column: number } | null;
  /** The ends of slurs across the hands this voice wrote (core_09.AC126), each at its note; the two voices' are joined at the end. */
  across: { opens: boolean; tick: number; line: number; column: number }[];
  /** A breath mark read, until its note comes (core_09.AC127). */
  openBreath: { line: number; column: number } | null;
  openSpan: { kind: Hairpin; startTick: number; line: number; column: number } | null;
  /** The glissando a `!~(!` opened, from the note after it to the next, which `!~)!` marks (core_09.AC98); `from` once that note is read. */
  openGliss: { line: number; column: number; from?: AbcNote } | null;
  /** Each triplet read, where it starts in its bar, to check once the pick-up is known that it starts on a beat. */
  tupletStarts: { bar: number; offset: number; meter: Meter; line: number; column: number; span: number }[];
  /** The key changes this voice wrote, each at a bar line (core_09.AC56), with the K: name and where it was written. */
  keyChanges: KeyChange[];
  /** The meter changes this voice wrote, each at a bar line (core_09.AC78), with where it was written. */
  meterChanges: MeterChangeWritten[];
}

interface MeterChangeWritten extends Meter {
  tick: number;
  bar: number;
  line: number;
  column: number;
}

interface KeyChange extends KeyName {
  tick: number;
  bar: number;
  name: string;
  line: number;
  column: number;
}

/** The number words of a tuplet's count, for its messages. */
const COUNT_WORDS: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine' };
const countWord = (n: number): string => COUNT_WORDS[n] ?? String(n);
/** The time a tuplet of p notes is usually played in, for the ratio a refusal suggests (five sixteenths in the time of four). */
const USUAL_NORMAL: Readonly<Record<number, number>> = { 2: 3, 3: 2, 4: 3, 5: 4, 6: 4, 7: 4, 8: 6, 9: 8 };

/** The time ABC gives a bare count in any meter: `(2` and `(4` in the time of three, `(3` in the time of two. */
const FIXED_NORMAL: Readonly<Record<number, number>> = { 2: 3, 3: 2, 4: 3 };

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

type Finger = { value: number; column: number };
type DynamicMark = { value: Dynamic | Sudden; column: number };
/** `long`: the length a long appoggiatura takes from its note (core_09.AC97). */
type GraceMark = { notes: AbcNote[]; slash: boolean; column: number; long?: number };
type OrnamentMark = { kind: OrnamentKind; column: number };
type ArticulationMark = { kinds: Set<Articulation>; column: number };

/** What a line of music needs from the parser around it: error reports, and the helpers that keep a voice on its bar grid. */
interface MusicHost {
  error(line: number, column: number, message: string): void;
  closeBar(voice: VoiceState, line: number, column: number, atSeam?: boolean): void;
  /** The next line of the voice's music after a text line; '' at its end. */
  musicAfter(line: number): string;
  readLength(s: string, from: number, line: number): { dur: number | null; next: number };
  spellNote(voice: VoiceState, note: AbcNote, written: number | undefined): AbcNote;
  addItem(voice: VoiceState, item: AbcItem, line: number, column: number): void;
  /** The length of a whole bar where `voice` stands, in the meter it is in (core_09.AC78). */
  barTicks(voice: VoiceState): number;
  startOverlay(voice: VoiceState, line: number, column: number): void;
  /** A clef written inside the music, `[K:clef=bass]` (core_09.AC90). */
  changeClef(value: string, line: number, column: number): void;
}

/** Scans one line of music into a voice: a position in the line and the fingering waiting for its note. */
class MusicLine {
  private i = 0;
  private finger: Finger | undefined;
  private dynamic: DynamicMark | undefined;
  /** A grace note (or group) read, waiting for the note it goes before. */
  private grace: GraceMark | undefined;
  /** An ornament sign read, waiting for its note. */
  private ornament: OrnamentMark | undefined;
  /** Articulation marks read, waiting for their note or chord (core_09.AC79). */
  private marks: ArticulationMark | undefined;
  /** Where an `!arpeggio!` waiting for its chord was written (core_09.AC95). */
  private roll: number | undefined;
  /** Where a `!courtesy!` waiting for its note was written (core_09.AC96). */
  private courtesy: number | undefined;
  /** Where a `!~)!` waiting for its note was written (core_09.AC98). */
  private glissEnd: number | undefined;

  constructor(
    private readonly host: MusicHost,
    private readonly voice: VoiceState,
    private readonly s: string,
    private readonly line: number,
  ) {}

  scan(): void {
    while (this.i < this.s.length && this.readToken());
    this.flushFinger('a fingering needs a note after it');
    this.flushDynamic();
    this.flushGrace();
  }

  private error(column: number, message: string): void {
    this.host.error(this.line, column, message);
  }

  private unsupported(column: number, what: string): void {
    this.error(column, `${what} is not supported`);
  }

  /** Report a fingering that found no note to go on, and drop it. */
  private flushFinger(message: string): void {
    if (this.finger) this.error(this.finger.column, message);
    this.finger = undefined;
    if (this.courtesy !== undefined) this.error(this.courtesy, '!courtesy! goes right before its note (inside the brackets of a chord)');
    this.courtesy = undefined;
  }

  /** Report a dynamic mark that found no note to go on, and drop it. */
  private flushDynamic(): void {
    if (this.dynamic) this.error(this.dynamic.column, 'a dynamic mark needs a note after it');
    this.dynamic = undefined;
  }

  /** Report a grace note that found no note to go before (a bar line or the end of the line), and drop it. */
  private flushGrace(): void {
    if (this.grace) this.error(this.grace.column, 'a grace note needs a note after it');
    this.grace = undefined;
    if (this.ornament) this.error(this.ornament.column, 'an ornament needs a note after it');
    this.ornament = undefined;
    if (this.marks) this.error(this.marks.column, 'a touch, accent or fermata mark needs a note after it');
    this.marks = undefined;
    this.noRoll('needs a chord after it');
    if (this.glissEnd !== undefined) this.error(this.glissEnd, '!~)! needs a note after it');
    this.glissEnd = undefined;
  }

  /** Report an `!arpeggio!` that has no chord to go on, and drop it. */
  private noRoll(why: string): void {
    if (this.roll !== undefined) this.error(this.roll, `!arpeggio! ${why}`);
    this.roll = undefined;
  }

  /** `!~(!` before the first note of a glissando (core_09.AC98). */
  private startGliss(column: number): void {
    if (this.voice.layer === 2) this.error(column, 'a glissando in voice 2 (after &) is not supported');
    else if (this.voice.openGliss) this.error(column, 'a glissando must end before the next one starts');
    else this.voice.openGliss = { line: this.line, column };
  }

  /** The note after a `!~(!` starts its glissando; the one after that must end it (core_09.AC98). */
  private slide(notes: readonly AbcNote[], column: number): void {
    const v = this.voice, ends = this.glissEnd, open = v.openGliss;
    this.glissEnd = undefined;
    if (v.layer === 2 || !open) {
      if (ends !== undefined) this.error(ends, 'this glissando has no start (write !~(! before its first note)');
      return;
    }
    if (notes.length > 1) this.error(column, 'a glissando goes from one single note to another, not from or to a chord');
    else if (open.from === undefined) {
      if (ends !== undefined) this.error(ends, 'a glissando needs two notes');
      v.openGliss = { ...open, from: notes[0]! };
      return;
    } else if (ends === undefined) this.host.error(open.line, open.column, 'a glissando ends on the next note: write !~)! before it');
    else if (Math.abs(notes[0]!.midi - open.from.midi) < 3) this.error(column, 'a glissando needs keys between its two notes');
    else open.from.gliss = notes[0]!.midi - open.from.midi;
    v.openGliss = null;
  }

  /** Mark the chord after an `!arpeggio!` as rolled (core_09.AC95). */
  private rollChord(notes: readonly AbcNote[]): void {
    if (notes.length < 2) return this.noRoll('goes on a chord, not on a single note');
    if (notes.some((n) => this.voice.pendingTie?.midis.includes(n.midi))) return this.noRoll('cannot go on the second chord of a tie');
    if (this.roll !== undefined) for (const n of notes) n.rolled = true;
    this.roll = undefined;
  }

  /** Keep an articulation mark for the next note or chord; one mark twice is refused. */
  private addMark(kind: Articulation, column: number): void {
    if (this.marks?.kinds.has(kind)) this.error(column, `a note takes one ${kind}`);
    else if (this.marks && opposedMark(kind, this.marks.kinds)) this.error(column, `a note cannot be both ${opposedMark(kind, this.marks.kinds)} and ${kind}`);
    else if (this.marks) this.marks.kinds.add(kind);
    else this.marks = { kinds: new Set([kind]), column };
  }

  /** The articulation marks waiting for the next note or chord, if any. */
  private takeMarks(): ArticulationMark | undefined {
    const m = this.marks;
    this.marks = undefined;
    return m;
  }

  /** The ornament sign waiting for the next note, if any; it is taken by that note or refused. */
  private takeOrnament(): OrnamentMark | undefined {
    const o = this.ornament;
    this.ornament = undefined;
    return o;
  }

  /** The grace note waiting for the next note, if any; it is taken by that note or refused. */
  private takeGrace(): GraceMark | undefined {
    const g = this.grace;
    this.grace = undefined;
    return g;
  }

  /**
   * `{g}C` (plain) or `{/g}C` (slashed): a note in the braces, before the main note (core_09.AC31, d121); `{gfg}C` is a
   * group of up to `MAX_GRACE_GROUP`, played in the order written (core_09.AC60). The letters are notes, so `g` is G5.
   * Anything else in the braces, two of one pitch in a row, and a second pair of braces on one note, are refused.
   */
  private readGrace(): void {
    const { s } = this;
    const column = this.i + 1;
    const close = s.indexOf('}', this.i);
    if (close < 0) {
      this.error(column, 'a grace note must end with "}"');
      this.i = s.length;
      return;
    }
    const body = s.slice(this.i + 1, close);
    this.i = close + 1;
    const slash = body.startsWith('/');
    const notes: AbcNote[] = [];
    let k = slash ? 1 : 0;
    let long: number | undefined;
    while (k < body.length) {
      if (body[k] === ' ') {
        k++;
        continue;
      }
      if (/[0-9/]/.test(body[k]!)) {
        // `{c1}B2`: a long appoggiatura, which takes that much of the note after it (core_09.AC97)
        const { dur, next } = this.host.readLength(body, k, this.line);
        if (dur === null) return;
        if (slash || notes.length !== 1 || body.slice(next).trim() !== '') {
          this.error(column, 'only a single grace with no slash has a length, a long appoggiatura: "{c1}B2"');
          return;
        }
        long = dur;
        k = next;
        continue;
      }
      const acc = readAccidental(body, k);
      const p = readPitch(body, acc.next);
      if (!p) {
        this.error(column, `"${body[k]}" is not allowed in a grace note (write notes in the braces)`);
        return;
      }
      notes.push(this.host.spellNote(this.voice, p.note, acc.alter));
      k = p.next;
    }
    if (notes.length === 0 || notes.length > MAX_GRACE_GROUP) {
      this.error(column, notes.length === 0 ? 'a grace note needs a note in the braces' : `a grace group takes at most ${MAX_GRACE_GROUP} notes`);
      return;
    }
    if (notes.some((n, j) => j > 0 && n.midi === notes[j - 1]!.midi)) {
      this.error(column, 'two grace notes in a row cannot have one pitch');
      return;
    }
    if (this.grace) {
      this.error(column, 'a note takes one grace group: write its notes in one pair of braces');
      return;
    }
    this.grace = { notes, slash, column, ...(long === undefined ? {} : { long }) };
  }

  /** The dynamic written before the next note or chord, if any. */
  private takeDynamic(): Dynamic | Sudden | undefined {
    const d = this.dynamic?.value;
    this.dynamic = undefined;
    return d;
  }

  private takeFinger(): number | undefined {
    const f = this.finger?.value;
    this.finger = undefined;
    return f;
  }

  /** Read one token at the position. False stops the line (a broken decoration or chord). */
  private readToken(): boolean {
    const { s, i } = this;
    const ch = s[i]!;
    if (ch === ' ' || ch === '\t') this.i++;
    else if (ch === '|' || (ch === '[' && s[i + 1] === '|')) this.readBarLine();
    else if (ch === '[' && /[0-9]/.test(s[i + 1] ?? '')) this.i = this.readEnding(i);
    else if (ch === ':') this.readRepeatEnd();
    else if (ch === '!') return this.readDecoration();
    else if (ch === '[') return this.readClefField() || this.readChord();
    else if (ch === '{') this.readGrace();
    else if (ch === 'z' || ch === 'Z') this.readRest();
    else if (/[A-Ga-g^_=]/.test(ch)) this.readNote();
    else this.readOther(ch);
    return true;
  }

  private readBarLine(): void {
    const { s, i } = this;
    const column = i + 1;
    this.flushFinger('a fingering needs a note after it');
    this.flushDynamic();
    this.flushGrace();
    let j = i + 1;
    if (s[i] === '[') j++;
    const opens = s[j] === ':';
    // `||`, `|]`, `[|` and `|:` close a second ending (core_09.AC45)
    const closesSecond = s[i] === '[' || opens || s[j] === ']' || s[j] === '|';
    if (opens) j++;
    else if (s[j] === ']' || s[j] === '|') j++;
    this.host.closeBar(this.voice, this.line, column, opens || (closesSecond && this.voice.ending?.n === 2) || this.voice.roadMap.some((r) => r.bar === this.voice.bars && r.upbeat === undefined && !atBarStart(r.sign)) || this.startSignAhead(j));
    this.noSecondEnding();
    if (closesSecond) this.closeSecondEnding();
    if (opens) this.repeatStart(column);
    this.i = this.readEnding(j);
  }

  /** Whether a segno or a coda stands right after the bar line, on this line of text or the voice's next one. */
  private startSignAhead(from: number): boolean {
    const rest = this.s.slice(from);
    return /^\s*(![^!]+!\s*)*!(segno|coda)!/.test(rest.trim() === '' ? this.host.musicAfter(this.line) : rest);
  }

  /** `:|`, `:||`, `:|]`, and `::` or `:|:` (an end and a new start) (core_09.AC17). */
  private readRepeatEnd(): void {
    const { s, i } = this;
    const column = i + 1;
    this.flushFinger('a fingering needs a note after it');
    this.flushGrace();
    let j = i + 1;
    const both = s[j] === ':' || (s[j] === '|' && s[j + 1] === ':');
    if (s[j] === '|') j++;
    if (s[j] === ':' || s[j] === ']' || s[j] === '|') j++;
    this.host.closeBar(this.voice, this.line, column, true);
    this.noSecondEnding();
    this.closeSecondEnding();
    const v = this.voice;
    if (v.pendingTie) this.error(column, 'a tie cannot cross a repeat sign');
    if (v.openSlur) this.error(column, 'a slur cannot cross a repeat sign');
    if (v.other.pendingTie || v.other.openSlur) this.error(column, 'a tie or slur in voice 2 cannot cross a repeat sign');
    const startBar = v.repeatOpen ?? (v.repeats.length === 0 ? 0 : null);
    const first = v.ending?.n === 1 ? v.ending : null;
    if (startBar === null) this.error(column, 'a second :| for one repeat is not supported (add a |: where the repeat starts)');
    else if (v.bars - 1 < startBar) this.error(column, 'a repeat needs at least one bar between |: and :|');
    else {
      v.repeats.push({ startBar, endBar: v.bars - 1 });
      // the first ending ends here; the second must open right after this :| (core_09.AC45)
      if (first) v.awaitSecond = { first: { startBar: first.startBar, endBar: v.bars - 1 }, repeat: v.repeats.length - 1, line: this.line, column };
    }
    if (first) v.ending = null;
    v.repeatOpen = null;
    if (both) this.repeatStart(column);
    this.i = this.readEnding(j);
  }

  /**
   * `1` or `2` right after a bar line, or `[1` and `[2` (core_09.AC45): a first ending inside an open repeat, which its
   * `:|` ends, or the second ending right after that `:|`. A third ending is refused. Returns the position after it.
   */
  private readEnding(from: number): number {
    const s = this.s;
    let j = from;
    if (s[j] === '[' && /[0-9]/.test(s[j + 1] ?? '')) j++;
    if (!/[0-9]/.test(s[j] ?? '')) return from;
    const column = from + 1;
    let digits = '';
    while (/[0-9]/.test(s[j] ?? '')) digits += s[j++];
    const v = this.voice;
    const n = Number(digits);
    if (v.tick !== v.barStart) {
      this.error(column, 'an ending starts right after a bar line');
      return j;
    }
    if (n === 1) {
      if (v.ending || v.awaitSecond) this.error(column, 'a first ending cannot start inside another ending');
      else if (v.repeatOpen === null && v.repeats.length > 0) this.error(column, 'a first ending needs a repeat to end (add a |: where the repeat starts)');
      else v.ending = { n: 1, startBar: v.bars, line: this.line, column };
    } else if (n === 2) {
      if (!v.awaitSecond) this.error(column, 'a second ending needs a first ending right before it (|1 ... :|2)');
      else {
        v.ending = { n: 2, startBar: v.bars, first: v.awaitSecond.first, repeat: v.awaitSecond.repeat, line: this.line, column };
        v.awaitSecond = null;
      }
    } else this.error(column, n === 3 ? 'a third ending is not supported' : `ending ${digits} is not supported (only first and second endings)`);
    return j;
  }

  /** A first ending whose :| was not followed by a second ending (core_09.AC45). */
  private noSecondEnding(): void {
    const wait = this.voice.awaitSecond;
    if (!wait) return;
    this.host.error(wait.line, wait.column, 'a first ending needs a second ending (:|2) right after its :|');
    this.voice.awaitSecond = null;
  }

  /** The second ending being read ends with the bar just closed (core_09.AC45). */
  private closeSecondEnding(): void {
    const v = this.voice;
    if (v.ending?.n !== 2) return;
    closeSecond(v, v.bars - 1);
  }

  private repeatStart(column: number): void {
    const v = this.voice;
    if (v.pendingTie) this.error(column, 'a tie cannot cross a repeat sign');
    if (v.openSlur) this.error(column, 'a slur cannot cross a repeat sign');
    if (v.other.pendingTie || v.other.openSlur) this.error(column, 'a tie or slur in voice 2 cannot cross a repeat sign');
    if (v.repeatOpen !== null) this.error(column, 'nested repeats are not supported (this |: comes before the :| of the last one)');
    v.repeatOpen = v.bars;
  }

  /** `!1!` to `!5!`: a fingering for the next note. False when the decoration never closes (the rest of the line is skipped). */
  private readDecoration(): boolean {
    const close = this.s.indexOf('!', this.i + 1);
    if (close < 0) {
      this.error(this.i + 1, 'a decoration must end with a second "!"');
      this.i = this.s.length;
      return false;
    }
    const name = this.s.slice(this.i + 1, close);
    const ornament = ABC_ORNAMENTS[name];
    const mark = ABC_ARTICULATIONS[name];
    const span = abcSpan(name), octave = abcOctaveLine(name);
    const road = Object.hasOwn(ABC_ROAD_SIGNS, name) ? ABC_ROAD_SIGNS[name] : undefined;
    if (mark) this.addMark(mark, this.i + 1);
    else if (/^[1-5]$/.test(name)) this.finger = { value: Number(name), column: this.i + 1 };
    else if (span) this.readSpan(span, this.i + 1);
    else if (octave) this.readOctaveLine(octave, this.i + 1);
    else if (name === 'ped' || name === 'ped-up') this.readPedal(name === 'ped', this.i + 1);
    else if (name === 'across(' || name === 'across)') this.voice.across.push({ opens: name === 'across(', tick: this.voice.tick, line: this.line, column: this.i + 1 });
    else if (name === 'breath') this.voice.openBreath = { line: this.line, column: this.i + 1 };
    else if (name === 'arpeggio') this.roll = this.i + 1;
    else if (name === '~(') this.startGliss(this.i + 1);
    else if (name === '~)') this.glissEnd = this.i + 1;
    else if (name === 'courtesy') this.courtesy = this.i + 1;
    else if (name === 'simile') this.readSimile(this.i + 1);
    else if (road) this.readRoadSign(road, this.i + 1, close + 1);
    else if ((isDynamic(name) || isSudden(name)) && this.dynamic && (isSudden(name) || isSudden(this.dynamic.value))) this.error(this.i + 1, `a note takes one loudness mark, not ${this.dynamic.value} and ${name}`);
    else if (isDynamic(name) || isSudden(name)) this.dynamic = { value: name, column: this.i + 1 };
    else if (ornament && this.ornament) this.error(this.i + 1, 'a note takes one ornament');
    else if (ornament) this.ornament = { kind: ornament, column: this.i + 1 };
    else this.unsupported(this.i + 1, `the decoration !${name}! (only fingerings !1! to !5!, dynamics, !sf!, !sfz!, !fp!, hairpins !<(! !<)! !>(! !>)!, !staccato!, !wedge!, !tenuto!, !accent! (!>!), !marcato! (!^!), !fermata! and !trill!, !mordent!, !uppermordent!, !turn!, !arpeggio! before a chord, !courtesy! before a note, !~(! and !~)! before the two notes of a glissando, !ped! and !ped-up! for the sustain pedal, !8va(! and !8va)! (8vb, 15ma, 15mb) round the notes of an octave line, !across(! and !across)! before the two end notes of a slur from one hand to the other, !breath! before the note a breath comes after, and the signs !segno!, !coda!, !dacoda!, !fine!, !D.C.! and !D.S.! with alfine or alcoda, and !simile! for a bar printed as a bar repeat sign)`);
    this.i = close + 1;
    return true;
  }

  /** `!simile!` right after a bar line (core_09.AC93): the bar, written out, is printed as a bar repeat sign. */
  private readSimile(column: number): void {
    const v = this.voice;
    if (v.tick !== v.barStart || v.layer === 2) this.error(column, '!simile! stands right after the bar line that starts its bar');
    else if (v.bars === 0) this.error(column, '!simile!: a bar repeat sign needs a bar before it');
    else v.barRepeats.push({ bar: v.bars, line: this.line });
  }

  /**
   * A sign of the road (core_09.AC91): the segno and the coda right after a bar line, the others right before the one that ends
   * their bar, or any of them inside a bar, as long before its end as the pick-up lasts (core_09.AC115).
   */
  private readRoadSign(sign: RoadSign, column: number, after: number): void {
    const v = this.voice;
    const starts = atBarStart(sign);
    // a whole-bar rest closes its bar itself
    const rested = /Z\d*\s*(![A-Za-z.]+!\s*)*$/.test(this.s.slice(0, column - 1)) && v.tick === v.barStart;
    const begun = rested || v.tick !== v.barStart || v.layer === 2;
    const next = /^(?:\s|![A-Za-z.]+!)*([|:]|$)/.exec(this.s.slice(after));
    // at a line's end the bar line may come on the next one: then the bar must be full
    const endsBar = next !== null && (next[1] !== '' || rested || v.tick - v.barStart >= this.host.barTicks(v));
    const first = v.shortBars[0], pickup = first?.bar === 0 && v.bars > 0 && v.layer !== 2 ? first.filled : 0, into = v.tick - v.barStart;
    if (!endsBar && into > 0 && pickup > 0 && into + pickup === this.host.barTicks(v)) v.roadMap.push({ sign, bar: v.bars, upbeat: pickup });
    else if (starts && begun) this.error(column, `${abcRoadSign(sign)} stands right after the bar line that starts its bar`);
    else if (!starts && !(begun && endsBar)) this.error(column, `${abcRoadSign(sign)} stands right before the bar line that ends its bar`);
    else v.roadMap.push({ sign, bar: rested ? v.bars - 1 : v.bars });
  }

  /** `"^dolce"`: words over the note after them (core_09.AC88); `"_..."` reads the same, the staff has its own place for each kind. `"Am7"` is a chord symbol (core_09.AC104). */
  private readWords(column: number): void {
    const { s, voice: v } = this;
    const close = s.indexOf('"', this.i + 1);
    const text = s.slice(this.i + 2, close < 0 ? s.length : close).trim(), place = s[this.i + 1];
    this.i = close < 0 ? s.length : close + 1;
    if (close < 0) return this.error(column, 'words need a second quotation mark');
    if (place !== '^' && place !== '_') return this.readChordSymbol(`${place ?? ''}${text}`, column);
    const kind = wordKind(text);
    if (!kind) this.error(column, `"${text}" is no word of music the game knows (src/core/chart/words.ts)`);
    else if (kind === 'tempo') this.error(column, `a tempo word goes in a Q: line: Q:"${text}" 1/4=${tempoFromWords(text) ?? 100}`);
    else v.directions.push({ kind: 'words', text, startTick: v.tick, endTick: v.tick });
  }

  private readChordSymbol(text: string, column: number): void {
    const v = this.voice, name = chordNameOf(text);
    if (name === undefined) return this.error(column, `"${text}" is no chord symbol the game knows (a root, b or #, then one of ${CHORD_SUFFIXES.join(', ')}, and a bass after a slash; words along the staff are written "^dolce")`);
    v.directions.push({ kind: 'chord', text: name, startTick: v.tick, endTick: v.tick });
  }

  /** The pedal goes down or comes up here (core_09.AC100); `!ped!` while it is down changes it: up and down at once. */
  private readPedal(down: boolean, column: number): void {
    const v = this.voice;
    if (v.layer === 2) return this.error(column, 'the pedal is written in the first of two lines (before the &)');
    if (!down && v.openPedal === null) return this.error(column, '!ped-up!: the pedal is not down (write !ped! where it goes down)');
    closePedal(v);
    v.openPedal = down ? v.tick : null;
  }

  /** An octave line's start before its first note, or its end after its last (core_09.AC103); the notes are written as they sound. */
  private readOctaveLine({ kind, opens }: { kind: OctaveLine; opens: boolean }, column: number): void {
    const v = this.voice, open = v.openOctave;
    if (v.layer === 2) return this.error(column, 'an octave line is written in the first of two lines (before the &)');
    if (opens) {
      if (open) this.error(column, 'an octave line must end before the next one starts');
      else v.openOctave = { kind, startTick: v.tick, line: this.line, column };
      return;
    }
    if (open?.kind !== kind) return this.error(column, `this ${kind} has no start (write !${kind}(! before its first note)`);
    v.openOctave = null;
    if (v.tick <= open.startTick) this.error(column, 'an octave line needs a note under it (write its end after the last note)');
    else v.directions.push({ kind, startTick: open.startTick, endTick: v.tick });
  }

  /** A hairpin's open side before its first note, or its close after its last (core_09.AC86). */
  private readSpan({ kind, opens }: { kind: Hairpin; opens: boolean }, column: number): void {
    const v = this.voice;
    const open = v.openSpan;
    if (opens) {
      if (open) this.error(column, 'a hairpin must end before the next one starts');
      else v.openSpan = { kind, startTick: v.tick, line: this.line, column };
      return;
    }
    if (open?.kind !== kind) return this.error(column, `this ${kind} has no start (write ${kind === 'crescendo' ? '!<(!' : '!>(!'} before its first note)`);
    v.openSpan = null;
    if (v.tick <= open.startTick) this.error(column, 'a hairpin needs a note under it (write its end after the last note)');
    else v.directions.push({ kind, startTick: open.startTick, endTick: v.tick });
  }

  /** An optional accidental and a pitch, spelled for this bar, with the fingering written before it. Null when no pitch follows. */
  private readSpelledNote(): AbcNote | null {
    const acc = readAccidental(this.s, this.i);
    const p = readPitch(this.s, acc.next);
    if (!p) {
      this.i = acc.next;
      return null;
    }
    this.i = p.next;
    const note = this.host.spellNote(this.voice, p.note, acc.alter);
    const f = this.takeFinger();
    if (f !== undefined) note.finger = f;
    if (this.courtesy !== undefined) note.courtesy = true;
    this.courtesy = undefined;
    return note;
  }

  private readNote(): void {
    const column = this.i + 1;
    const note = this.readSpelledNote();
    if (note) this.commitNotes([note], column);
    else this.error(column, 'an accidental must be followed by a note');
  }

  /** `[K:clef=bass]`: the voice's clef from here on. Any other inline field is `readChord`'s to refuse. */
  private readClefField(): boolean {
    const field = /^\[K:\s*((?:clef=\S*?|treble|bass))\s*\]/.exec(this.s.slice(this.i));
    if (!field) return false;
    this.host.changeClef(field[1]!, this.line, this.i + 1);
    this.i += field[0].length;
    return true;
  }

  /** `[CEG]2`: notes struck together, with their fingerings inside the brackets. False when the chord never closes. */
  private readChord(): boolean {
    const { s } = this;
    const column = this.i + 1;
    const ornament = this.takeOrnament();
    if (ornament) this.error(ornament.column, 'an ornament goes on a single note, not on a chord');
    this.flushFinger('put fingerings inside the chord brackets, before each note');
    let close = this.i + 1;
    while (close < s.length && s[close] !== ']' && s[close] !== '|') close++; // a chord never holds a bar line
    const inlineField = /^\[([A-Za-z]):([^\]|]*)\]/.exec(s.slice(this.i));
    if (inlineField) {
      const [text, letter, value] = inlineField;
      this.error(column, letter === 'K' || letter === 'M'
        ? `write the ${letter === 'K' ? 'key' : 'meter'} change on a line of its own after the bar line, "${letter}:${value!.trim()}", not as "${text}"`
        : `an inline field "${text}" is not supported`);
      this.i += text.length;
      return true;
    }
    if (s[close] !== ']') {
      this.error(column, 'a chord must end with "]"');
      this.voice.barErrored = true;
      return false;
    }
    this.i++;
    const notes: AbcNote[] = [];
    let lengthInChord = false;
    while (this.i < close) {
      const inner = s[this.i]!;
      if (inner === ' ') this.i++;
      else if (inner === '!') {
        if (!this.readDecoration()) break;
      } else {
        const at = this.i;
        const hasAccidental = readAccidental(s, at).alter !== undefined;
        const note = this.readSpelledNote();
        if (!note) {
          this.error(at + 1, hasAccidental ? 'an accidental must be followed by a note' : `unexpected "${inner}" inside a chord`);
          this.i = Math.max(this.i, at + 1);
          continue;
        }
        if (/[0-9/]/.test(s[this.i] ?? '')) {
          if (!lengthInChord) this.error(this.i + 1, 'write the length after the closing "]" of the chord');
          lengthInChord = true;
          while (/[0-9/]/.test(s[this.i] ?? '')) this.i++;
        }
        // `[C-EG]`: a tie on one key of the chord only, the keys that repeat in the next chord (core_09.AC75)
        if (s[this.i] === '-') {
          this.i++;
          note.tieNext = true;
        }
        if (notes.some((n) => n.midi === note.midi)) this.error(column, 'the same note appears twice in the chord');
        notes.push(note);
      }
    }
    this.flushFinger('a fingering needs a note after it');
    this.i = close + 1;
    if (notes.length === 0) {
      this.flushDynamic();
      this.error(column, 'an empty chord');
    }
    else this.commitNotes(notes.sort((a, b) => a.midi - b.midi), column);
    return true;
  }

  /** `z2` a rest of a length, `Z` or `Z3` whole-bar rests (the number counts bars). */
  private readRest(): void {
    const { s, voice, line } = this;
    const column = this.i + 1;
    const whole = s[this.i] === 'Z';
    const grace = this.takeGrace();
    if (grace) this.error(grace.column, 'a grace note cannot come before a rest');
    const ornament = this.takeOrnament();
    if (ornament) this.error(ornament.column, 'an ornament cannot go on a rest');
    const marks = this.takeMarks();
    if (marks) this.error(marks.column, 'a touch, accent or fermata mark cannot go on a rest');
    this.noRoll('cannot go on a rest');
    if (voice.openBreath) this.error(voice.openBreath.column, 'a breath mark goes before the note the breath comes after, not a rest');
    voice.openBreath = null;
    if (voice.openGliss && voice.layer === 1) this.host.error(voice.openGliss.line, voice.openGliss.column, 'a glissando goes from one note right to the next, with no rest between');
    if (voice.layer === 1) voice.openGliss = null;
    this.flushFinger('a rest cannot have a fingering');
    this.flushDynamic();
    this.i++;
    if (!whole) {
      const { dur, next } = this.host.readLength(s, this.i, line);
      this.i = next;
      if (dur === null) voice.barErrored = true;
      else this.host.addItem(voice, { kind: 'rest', tick: voice.tick, dur, line, column }, line, column);
      return;
    }
    const digitsStart = this.i;
    while (s[this.i] !== undefined && s[this.i]! >= '0' && s[this.i]! <= '9') this.i++;
    const bars = this.i > digitsStart ? Number(s.slice(digitsStart, this.i)) : 1;
    if (bars < 1) this.error(column, 'Z needs at least one bar');
    if (voice.tick !== voice.barStart) this.error(column, 'a whole-bar rest (Z) must start a bar');
    if (voice.layer === 2 && bars > 1) this.error(column, 'a whole-bar rest in voice 2 (after &) fills one bar: write Z, not Z' + bars);
    // `Z & C4`: voice 1 rests for the bar under voice 2, so its bar stays open for the overlay (d164)
    let next = this.i;
    while (s[next] === ' ' || s[next] === '\t') next++;
    const overlaid = s[next] === '&' && voice.layer === 1 && bars === 1;
    if (voice.openTuplet) {
      this.error(voice.openTuplet.column, 'a tuplet cannot hold a whole-bar rest (Z)');
      voice.openTuplet = null;
    }
    if (bars > 1) voice.restRuns.push({ startBar: voice.bars, endBar: voice.bars + bars - 1 });
    for (let b = 0; b < bars; b++) {
      const whole = this.host.barTicks(voice);
      voice.items.push({ kind: 'rest', tick: voice.tick, dur: whole, line, column, ...(voice.layer === 2 ? { voice: 2 as const } : {}) });
      voice.tick += whole;
      if (!overlaid) this.host.closeBar(voice, line, column);
    }
  }

  /** `(` opens a slur over the notes that follow; `)` closes it after the last one (core_09.AC26). */
  private readSlurMark(): void {
    const column = this.i + 1;
    const v = this.voice;
    if (this.s[this.i] === '(') {
      if (v.nextSlur || v.openSlur?.startTick === null) this.error(column, NESTED_SLURS);
      else if (v.openSlur) v.nextSlur = { line: this.line, column, startTick: null };
      else v.openSlur = { line: this.line, column, startTick: null };
      this.i++;
      return;
    }
    this.i++;
    const open = v.openSlur;
    if (!open) {
      this.error(column, 'a ")" has no slur to close (write "(" before the first note of the slur)');
      return;
    }
    // a slur may start on the note where this one ends, and nowhere before it
    const next = v.nextSlur, last = [...v.items].reverse().find((item) => item.kind === 'notes' && item.voice === (v.layer === 2 ? 2 : undefined));
    if (next && next.startTick !== last?.tick) this.host.error(next.line, next.column, NESTED_SLURS);
    v.openSlur = next;
    v.nextSlur = null;
    if (open.startTick === null) {
      this.host.error(open.line, open.column, 'a slur needs a note after its "(" (nothing is played under it)');
      return;
    }
    const layer = v.layer === 2 ? 2 : undefined;
    const notes = v.items.filter((item): item is Extract<AbcItem, { kind: 'notes' }> => item.kind === 'notes' && item.voice === layer && item.tick >= open.startTick!);
    const onsets = new Set(notes.map((item) => item.tick));
    const pitchSets = new Set(notes.map((item) => item.notes.map((n) => n.midi).join(',')));
    if (onsets.size < 2) this.host.error(open.line, open.column, 'a slur needs two different notes');
    else if (pitchSets.size < 2 && !isPortato(notes.map((item) => item.notes[0]?.articulations))) this.host.error(open.line, open.column, 'a slur over one pitch is a tie (write "-" between the notes)');
    else v.slurs.push({ startTick: open.startTick, endTick: Math.max(...onsets), ...(layer ? { voice: layer } : {}) });
  }

  /** `&` inside a bar: what follows, up to the bar line, is voice 2 of this hand (core_09.AC52, d164). */
  private readOverlay(): void {
    const column = this.i + 1;
    if (this.s[this.i + 1] === ')') return this.overlayBrackets(column);
    this.i++;
    this.flushFinger('a fingering needs a note after it');
    this.flushDynamic();
    this.flushGrace();
    this.host.startOverlay(this.voice, this.line, column);
  }

  private overlayBrackets(column: number): void {
    this.error(column, 'an overlay over several bars, (& and &), is not supported: write & in each bar');
    this.voice.barErrored = true;
    this.i += 2;
  }

  /**
   * `(3` opens a triplet over the next three notes, chords or rests (core_09.AC49, d163); `(p:q:r` opens a tuplet of r
   * members played as p in the time of q (r is p when left out), such as `(5:4:5` for five sixteenths in a beat or
   * `(3:2:2` for a triplet of a quarter and an eighth (core_09.AC81). `(2` and `(4` are played in the time of three
   * (core_09.AC101); any other bare number is refused: ABC's own default for it depends on the meter, so its ratio must be written. A tuplet inside a tuplet is refused.
   */
  private readTuplet(): void {
    const { s, voice } = this;
    const column = this.i + 1;
    let j = this.i + 1;
    while (/[\d:]/.test(s[j] ?? '')) j++;
    const text = s.slice(this.i, j);
    this.i = j;
    const [p, q, r] = text.slice(1).split(':').map((x) => (x === '' ? undefined : Number(x)));
    if (p === undefined || p < 2 || p > 9) return this.error(column, `the tuplet "${text}" is not supported (a tuplet holds 2 to 9 notes)`);
    if (q === undefined && !(p in FIXED_NORMAL)) return this.error(column, `the tuplet "${text}" needs its ratio: write "(${p}:${USUAL_NORMAL[p]}:${p}" (${countWord(p)} notes in the time of the number after the colon)`);
    const normal = q ?? FIXED_NORMAL[p]!;
    const members = r ?? p;
    if (normal < 1 || normal > 9 || normal === p || members < 1 || members > 12) return this.error(column, `the tuplet "${text}" is not supported`);
    if (voice.openTuplet) {
      voice.barErrored = true;
      voice.openTuplet = null;
      return this.error(column, 'nested tuplets are not supported (a tuplet needs its notes before the next one opens)');
    }
    voice.openTuplet = { line: this.line, column, startTick: voice.tick, actual: p, normal, members, written: 0, count: 0 };
  }

  /** Everything outside the subset, reported and skipped so the rest of the line is still read. */
  private readOther(ch: string): void {
    const { s } = this;
    const column = this.i + 1;
    if (ch === '(' && s[this.i + 1] !== undefined && /\d/.test(s[this.i + 1]!)) {
      this.readTuplet();
    } else if (ch === '(' && s[this.i + 1] === '&') {
      this.overlayBrackets(column);
    } else if (ch === '(' || ch === ')') {
      this.readSlurMark();
    } else if (ch === '.' && (s[this.i + 1] === '(' || s[this.i + 1] === ')')) {
      this.error(column, 'a dotted slur (.( or .)) is not supported');
      this.i++; // the slur mark after it is read as a slur
    } else if (ch === '}') {
      this.error(column, 'unexpected "}" (a grace note starts with "{")');
      this.i++;
    } else if (ch === '"') {
      this.readWords(column);
    } else if (ch === '&') {
      this.readOverlay();
    } else if (ch === '\\') {
      this.i++; // line continuation: the music simply goes on
    } else if (ch === '.') {
      this.addMark('staccato', column);
      this.i++;
    } else if (ch === '~' || ch === '-') {
      this.unsupported(column, `"${ch}"`);
      this.i++;
    } else {
      this.error(column, `unexpected character "${ch}"`);
      this.voice.barErrored = true;
      this.i++;
    }
  }

  /** Read the length and an optional tie after notes, then add them. A tie is only pending once the notes are in. */
  private commitNotes(notes: AbcNote[], column: number): void {
    const { s, voice, line } = this;
    const grace = this.takeGrace();
    const ornamentMark = this.takeOrnament();
    const marks = this.takeMarks();
    // the marks of a tied note are written on its first note: one on the second would be drawn but never heard or judged.
    // A fermata alone may stand there: the held bar of a tied chord is where the beat stops (core_09.AC113). In a chord that
    // holds some keys and strikes others the mark is the struck keys' (core_09.AC79).
    const held = (n: AbcNote) => voice.pendingTie?.midis.includes(n.midi) ?? false;
    if (marks && [...marks.kinds].some((kind) => kind !== 'fermata') && notes.every(held)) this.error(marks.column, 'a touch or accent mark cannot go on the second note of a tie (write it on the first)');
    else if (marks) {
      for (const n of notes) {
        const kinds = sortedMarks(marks.kinds).filter((kind) => kind === 'fermata' || !held(n));
        if (kinds.length > 0) n.articulations = kinds;
      }
    }
    this.rollChord(notes);
    const sliding = voice.openGliss !== null && voice.layer === 1;
    this.slide(notes, column);
    const { dur, next } = this.host.readLength(s, this.i, line);
    this.i = next;
    let tie: { midis: number[]; pitches: string[]; line: number; column: number } | null = null;
    if (s[this.i] === '-') {
      this.i++;
      for (const n of notes) n.tieNext = true;
    }
    // a tie after the chord ties every key; one inside it only its own key (core_09.AC75)
    const tied = notes.filter((n) => n.tieNext);
    if (tied.length > 0) tie = { midis: tied.map((n) => n.midi), pitches: tied.map((n) => `${n.spelling.step}${n.spelling.octave}`), line, column: this.i };
    if (dur === null) {
      voice.barErrored = true;
      return;
    }
    // A chord carries its dynamic on its lowest note only, so the mark is drawn once.
    const dynamic = this.takeDynamic();
    if (dynamic !== undefined && notes[0]) Object.assign(notes[0], isSudden(dynamic) ? { sudden: dynamic } : { dynamic });
    const { before, main } = this.placeGrace(grace, notes, dur, column, sliding);
    const ornament = ornamentMark ? this.ornamentOn(ornamentMark, notes) : undefined;
    const from = voice.tick, breathes = voice.openBreath !== null;
    voice.openBreath = null;
    this.host.addItem(voice, { kind: 'notes', tick: voice.tick, dur: main, notes, line, column, ...(before ? { graces: before } : {}), ...(ornament ? { ornament } : {}) }, line, column);
    // where the note ends, a tuplet's shorter
    if (breathes && voice.tick > from) voice.directions.push({ kind: 'breath', startTick: from, endTick: voice.tick });
    if (tie) voice.pendingTie = tie;
  }

  /**
   * The graces written before these notes: not where a tie holds every key of them, and the last never with the pitch of the
   * note or the chord's lowest (core_09.AC31, AC125). `main` is what is left of the length, which a long appoggiatura shortens.
   */
  private placeGrace(grace: GraceMark | undefined, notes: AbcNote[], dur: number, column: number, sliding: boolean): { before?: AbcGrace[]; main: number } {
    if (!grace) return { main: dur };
    const tie = this.voice.pendingTie, long = grace.long !== undefined;
    const refused = tie && (long || notes.every((n) => tie.midis.includes(n.midi))) ? 'a grace note cannot come before the second note of a tie'
      : notes[0] && grace.notes.at(-1)!.midi === notes[0].midi ? 'a grace note cannot have the same pitch as its main note'
        : long && notes.length > 1 ? 'a long appoggiatura cannot come before a chord'
          : long && sliding ? 'a glissando cannot start or end at a long appoggiatura' : undefined;
    if (refused) {
      this.error(grace.column, refused);
      return { main: dur };
    }
    if (long) return { main: this.leanOn(grace, notes, dur, column) };
    return { before: grace.notes.map((note) => ({ note, slash: grace.slash, line: this.line, column: grace.column })), main: dur };
  }

  /**
   * The small note of a long appoggiatura goes in before its main note, with the loudness mark written before both and a slur
   * to the main note (core_09.AC97). Returns what is left of the main note's length.
   */
  private leanOn(grace: GraceMark, notes: AbcNote[], dur: number, column: number): number {
    const { voice: v, line } = this, long = grace.long!, main = notes[0]!;
    const refused = v.openTuplet ? 'a long appoggiatura cannot stand in a tuplet' : long >= dur ? 'a long appoggiatura must be shorter than the note it leans on' : undefined;
    if (refused) {
      this.error(grace.column, refused);
      return dur;
    }
    const small: AbcNote = { ...grace.notes[0]!, leaning: true, ...(main.dynamic ? { dynamic: main.dynamic } : {}), ...(main.sudden ? { sudden: main.sudden } : {}) };
    delete main.dynamic;
    delete main.sudden;
    const from = v.tick;
    const slurred = v.openSlur !== null;
    this.host.addItem(v, { kind: 'notes', tick: from, dur: long, notes: [small], line, column }, line, column);
    if (!slurred) v.slurs.push({ startTick: from, endTick: v.tick, ...(v.layer === 2 ? { voice: 2 as const } : {}) });
    return dur - long;
  }

  /**
   * The sign on a single note with its neighbours (core_09.AC60, d306): the letter a step above or below, with the alter
   * the key and the bar's accidentals give it. Refused on the second note of a tie. AX-3 provisional: TODO(R2) in core_09:
   * an accidental written over the sign (a turn with a sharp below) is not in the subset yet.
   */
  private ornamentOn(mark: OrnamentMark, notes: AbcNote[]): AbcOrnament | undefined {
    const refuse = (message: string): undefined => {
      this.error(mark.column, message);
      return undefined;
    };
    if (notes.length !== 1) return refuse('an ornament goes on a single note, not on a chord');
    if (this.voice.pendingTie) return refuse('an ornament cannot go on the second note of a tie');
    const main = notes[0]!;
    const near = (dir: 1 | -1): AbcNote => this.host.spellNote(this.voice, { midi: 0, spelling: { ...neighbourLetter(main.spelling, dir), alter: 0 } }, undefined);
    // a neighbour must sound above (below) the note: a B sharp's C above is the same key, so the sign cannot be played
    const upper = near(1);
    const lower = near(-1);
    if ((usesUpper(mark.kind) && upper.midi <= main.midi) || (usesLower(mark.kind) && lower.midi >= main.midi)) {
      return refuse('an ornament needs a neighbour note that sounds above (or below) its note; here the key gives the same key');
    }
    return {
      kind: mark.kind,
      ...(usesUpper(mark.kind) ? { upper } : {}),
      ...(usesLower(mark.kind) ? { lower } : {}),
    };
  }
}

/** A note letter with its octave marks (`c'`, `C,`), natural; null when there is no letter at `from`. */
function readPitch(s: string, from: number): { note: AbcNote; next: number } | null {
  const ch = s[from];
  if (ch === undefined || !/[A-Ga-g]/.test(ch)) return null;
  const upper = ch.toUpperCase();
  let octave = ch === upper ? 4 : 5;
  let i = from + 1;
  while (s[i] === ',' || s[i] === "'") {
    octave += s[i] === "'" ? 1 : -1;
    i++;
  }
  const spelling: Spelling = { step: upper as Spelling['step'], alter: 0, octave };
  return { note: { midi: spellingToMidi(spelling), spelling }, next: i };
}

/** The open second ending ends at `endBar`: its repeat gets both endings (core_09.AC45). */
function closeSecond(voice: VoiceState, endBar: number): void {
  const ending = voice.ending;
  voice.ending = null;
  if (ending?.n !== 2 || !ending.first || ending.repeat === undefined) return;
  const repeat = voice.repeats[ending.repeat];
  if (repeat && endBar >= ending.startBar) repeat.endings = { first: ending.first, second: { startBar: ending.startBar, endBar } };
}

/** The road signs that say how long the bars of `voice` are: a Fine inside a bar is written in one hand (core_09.AC115) but says of every voice why the pick-up has no rest at the end. */
function roadOf(voice: VoiceState, voices: Iterable<VoiceState>): readonly RoadMark[] {
  const road = [...voices].flatMap((v) => v.roadMap);
  return road.some((r) => r.upbeat !== undefined) ? road : voice.roadMap;
}

export function parseAbc(text: string, file = 'piece.abc'): ParsedAbc {
  const diagnostics: Diagnostic[] = [];
  const error = (line: number, column: number, message: string) => void diagnostics.push({ severity: 'error', file, line, column, message });
  const warn = (line: number, column: number, message: string) => void diagnostics.push({ severity: 'warning', file, line, column, message });

  const voices = new Map<string, VoiceState>();
  const newVoice = (id: string, line: number): VoiceState => ({
    id, items: [], bars: 0, pickup: 0, endTick: 0, barLengths: [], barMeters: [], shortBars: [], lastBar: null, repeats: [], repeatOpen: null, ending: null, awaitSecond: null, openSlur: null, nextSlur: null, slurs: [], tuplets: [], directions: [], roadMap: [], barRepeats: [], restRuns: [], clefChanges: [], tempos: [], openPedal: null, openOctave: null, across: [], openBreath: null, openSpan: null, openGliss: null, openTuplet: null, tupletStarts: [], line, tick: 0, barStart: 0, barErrored: false, pendingTie: null, accidentals: new Map(), keyChanges: [], meterChanges: [],
    layer: 1, other: newLayer(), overlaid: false, mainFilled: 0,
  });

  let title: string | undefined;
  let meter: Meter | undefined;
  let bpm: number | undefined;
  let tempoWord: string | undefined;
  const swingMark: { at?: { line: number; column: number } } = {};
  let unit: { num: number; den: number } | undefined;
  let keySeen = false;
  let keyInfo: KeyName = { fifths: 0, mode: 'major' };
  let signature = keyAlters(0);
  let meterBroken = false;
  let barTicks = 0;
  let current: VoiceState | undefined;
  let clefFromKey: 'treble' | 'bass' | undefined;

  const lines = text.replace(/\r\n?/g, '\n').split('\n');

  const setClef = (voice: VoiceState | null, value: string, line: number, column: number): 'treble' | 'bass' | undefined => {
    if (value !== 'treble' && value !== 'bass') {
      error(line, column, `clef "${value}" is not supported (use treble or bass)`);
      return undefined;
    }
    // once the voice has music, a clef holds from where it stands
    if (voice && (voice.tick > 0 || voice.layer === 2)) voice.clefChanges.push({ tick: voice.tick, clef: value });
    else if (voice) voice.clef = value;
    return value;
  };

  /** "1/4=70" or "70": quarter-note beats per minute. */
  const readTempo = (value: string, line: number, column: number): number | undefined => {
    const m = /^(?:(\d+)\/(\d+)\s*=\s*)?(\d+)$/.exec(value.trim());
    if (!m) {
      error(line, column, `tempo "${value}" is not understood (write Q:1/4=70)`);
      return undefined;
    }
    const n = m[1] ? Number(m[1]) : 1;
    const d = m[2] ? Number(m[2]) : 4;
    const perMinute = Number(m[3]) * ((n / d) / (1 / 4));
    if (!(perMinute > 0)) {
      error(line, column, 'tempo must be above zero');
      return undefined;
    }
    return perMinute;
  };

  /** "3/4", "C", "C|" or, with its groups written out (core_09.AC99), "3+2+2/8" or "(3+2+2)/8" as a meter the game reads, or undefined after reporting it. */
  const readMeter = (value: string, line: number, column: number): Meter | undefined => {
    const grouped = /^(\()?([1-9]\d?(?:\+[1-9]\d?)+)(\))?\/(\d+)$/.exec(value);
    const written = grouped && !grouped[1] === !grouped[3] ? groupedMeter(grouped[2]!.split('+').map(Number), Number(grouped[4])) : undefined;
    const sign = METER_SIGNS.find((s) => s.abc === value);
    if (sign) return { ...sign.meter };
    const normalised = written ? meterName(written) : value;
    if (!SUPPORTED_METERS.includes(normalised)) {
      error(line, column, `meter "${value}" is not supported yet (use ${SUPPORTED_METERS.join(', ')})`);
      return undefined;
    }
    if (written) return written;
    const [num, den] = normalised.split('/').map(Number) as [number, number];
    return { num, den };
  };

  /** The meter in force for `voice` where it stands: its latest change, or the header's. */
  const meterNowOf = (voice: VoiceState): Meter => voice.meterChanges[voice.meterChanges.length - 1] ?? meter!;
  const barTicksOf = (voice: VoiceState): number => ticksPerBar(meterNowOf(voice));

  /**
   * An M: line in the music (core_09.AC78): the bars are of the new meter from the bar line the voice stands at. Every voice
   * writes it at the same bar (checked at the end), as with a key change.
   */
  const readMeterChange = (value: string, line: number, column: number): void => {
    const voice = current;
    if (!meter) return; // the header's meter is broken and already reported
    if (!voice || voice.tick === 0) return error(line, column, 'the first meter goes in the header: write it in the M: line before K:');
    if (voice.tick !== voice.barStart || voice.layer === 2) return error(line, column, 'a meter change must stand at a bar line: write the M: line on its own line after a |');
    const named = readMeter(value, line, column);
    if (!named) {
      voice.barErrored = true;
      return;
    }
    const now = meterNowOf(voice);
    if (sameMeter(now, named)) return;
    voice.meterChanges.push({ tick: voice.tick, bar: voice.bars, ...named, line, column });
  };

  const readMeterField = (value: string, line: number, column: number): void => {
    if (keySeen) return readMeterChange(value, line, column);
    meter = readMeter(value, line, column);
    if (!meter) meterBroken = true;
  };

  const readUnitField = (value: string, line: number, column: number): void => {
    if (keySeen) return error(line, column, 'changing the default note length inside the piece is not supported');
    const m = /^(\d+)\/(\d+)$/.exec(value);
    if (!m || Number(m[1]) === 0) return error(line, column, `default note length "${value}" is not understood (write L:1/4)`);
    unit = { num: Number(m[1]), den: Number(m[2]) };
  };

  /** The key in force for `voice` where it stands: its latest change, or the header's. */
  const keyNowOf = (voice: VoiceState): KeyName => voice.keyChanges[voice.keyChanges.length - 1] ?? keyInfo;

  /**
   * A K: line in the music (core_09.AC56): the key changes from the bar line the voice stands at. Every voice writes it at
   * the same bar (checked at the end), so each hand reads its own notes in the key it is in, as a written score does. A
   * clef on it (`K:clef=bass`, or after the key) is this voice's alone (core_09.AC90).
   */
  const readKeyChange = (value: string, line: number, column: number): void => {
    const words = value.split(/\s+/), clef = /^(?:clef=)?(treble|bass)$|^clef=(\S+)$/.exec(words.at(-1)!);
    if (clef) {
      if (!current || current.tick === 0) return error(line, column, 'the first clef goes in the header: write it in the V: line, e.g. V:LH clef=bass');
      setClef(current, clef[1] ?? clef[2]!, line, column);
      words.pop();
      if (words.length === 0) return;
    }
    const [key, ...rest] = words;
    if (rest.length > 0) return error(line, column, `"${rest[0]}" is not supported in a key change (write only the key and a clef, e.g. K:G clef=bass)`);
    const named = readKey(key ?? '');
    if (!named) return error(line, column, `key "${key ?? ''}" is not supported yet (use a key such as C, G, F#m, Bb or Ddor)`);
    const voice = current;
    if (!voice || voice.tick === 0) return error(line, column, 'the first key goes in the header: write it in the K: line before the music');
    if (voice.tick !== voice.barStart || voice.layer === 2) return error(line, column, 'a key change must stand at a bar line: write the K: line on its own line after a |');
    if (sameKey(keyNowOf(voice), named)) return;
    voice.keyChanges.push({ tick: voice.tick, bar: voice.bars, ...named, name: key!, line, column });
  };

  /** K: ends the header: the key, an optional clef, and from the meter the bar length and default note length. */
  const readKeyField = (value: string, line: number, column: number): void => {
    if (keySeen) return readKeyChange(value, line, column);
    const [key, ...rest] = value.split(/\s+/);
    const named = readKey(key ?? '');
    if (named) {
      keyInfo = named;
      signature = keyAlters(named.fifths);
    } else error(line, column, `key "${key ?? ''}" is not supported yet (use a key such as C, G, F#m, Bb or Ddor)`);
    for (const token of rest) {
      const clef = /^clef=(\S+)$/.exec(token);
      if (clef) clefFromKey = setClef(null, clef[1]!, line, column);
      else error(line, column, `"${token}" is not supported in the K: line`);
    }
    keySeen = true;
    if (!meter) {
      if (!meterBroken) error(line, column, 'missing meter: write M:4/4 before K:');
      return;
    }
    barTicks = (WHOLE_NOTE_TICKS * meter.num) / meter.den;
    unit ??= meter.num / meter.den < 0.75 ? { num: 1, den: 16 } : { num: 1, den: 8 }; // the ABC default
  };

  const readVoiceField = (value: string, line: number, column: number): void => {
    const m = /^(\S+)\s*(.*)$/.exec(value);
    if (!m) return error(line, column, 'V: needs a voice name, e.g. V:RH clef=treble');
    const id = m[1]!;
    if (voices.has('')) return error(line, column, 'cannot mix music without V: lines and voices');
    const voice = voices.get(id) ?? newVoice(id, line);
    voices.set(id, voice);
    if (keySeen && current?.layer === 2 && current !== voice) error(line, column, 'voice 2 (after &) needs a bar line before the next V: line');
    if (keySeen) current = voice;
    for (const prop of m[2]!.matchAll(/(\w+)=("[^"]*"|\S+)/g)) {
      if (prop[1] === 'clef') setClef(voice, prop[2]!, line, column);
      else if (!['name', 'nm', 'snm', 'sname', 'subname'].includes(prop[1]!)) {
        error(line, column, `voice property "${prop[1]}" is not supported`);
      }
    }
  };

  const fieldReaders: Readonly<Record<string, (value: string, line: number, column: number) => void>> = {
    T: (value) => void (title ??= value),
    M: readMeterField,
    L: readUnitField,
    Q: (value, line, column) => {
      const read = readTempoLine(value, readTempo, line, column, error);
      if (keySeen) return writeTempoChange(current, read, line, column, error);
      ({ bpm, text: tempoWord } = read);
    },
    K: readKeyField,
    V: readVoiceField,
    // R: names a rhythm; only swing changes how the piece is played (core_09.AC80), any other is a note for the reader
    R: (value, line, column) => {
      if (!/^swing$/i.test(value)) return;
      if (keySeen) return error(line, column, 'swing goes in the header, before the K: line');
      swingMark.at = { line, column };
    },
  };

  const parseField = (letter: string, rawValue: string, line: number, valueColumn: number): void => {
    // only the table's own readers: a letter is the file's text, never a name on Object's prototype
    const read = Object.hasOwn(fieldReaders, letter) ? fieldReaders[letter] : undefined;
    if (read) read(rawValue.trim(), line, valueColumn);
    else if (!IGNORED_FIELDS.has(letter)) error(line, valueColumn - 2, `field "${letter}:" is not supported`);
  };

  /** Whether the bar being read starts a part of the piece, so it may be a pick-up (`misfitBars` holds it to its rule at the end). */
  const startsPart = ({ bars, repeats, repeatOpen, roadMap }: VoiceState): boolean =>
    repeatOpen === bars || repeats.some((r) => r.endBar === bars - 1 || r.endings?.second.endBar === bars - 1) || roadMap.some((r) => r.upbeat === undefined && r.bar === (atBarStart(r.sign) ? bars : bars - 1));

  /** Close the current bar at a bar line (or the end of the music). `line`/`column` locate the bar line; `atSeam`: a repeat sign stands at it. */
  const closeBar = (voice: VoiceState, line: number, column: number, atSeam = false): void => {
    if (voice.openTuplet) {
      error(voice.openTuplet.line, voice.openTuplet.column, `a tuplet cannot cross a bar line (its ${countWord(voice.openTuplet.members)} notes must be in one bar)`);
      voice.openTuplet = null;
      voice.barErrored = true;
    }
    if (voice.layer === 2) endOverlay(voice, line, column);
    const filled = voice.tick - voice.barStart;
    if (filled === 0) return; // doubled or leading bar lines hold no music
    if (!voice.overlaid) dropVoiceTwo(voice);
    voice.overlaid = false;
    voice.endTick = voice.barStart + filled;
    const whole = barTicksOf(voice);
    const short = filled < whole && !voice.barErrored;
    // Whether a short bar is allowed is known at the end: the first (a pick-up) and the last may be short (d120).
    if (short) voice.shortBars.push({ bar: voice.bars, filled, meter: meterNowOf(voice), line, column });
    voice.lastBar = { filled, errored: voice.barErrored, meter: meterNowOf(voice), line, column };
    // A pick-up's bar ends where its notes end, and so does a bar beside a repeat sign or a sign of the road, where a printed bar may be cut in two
    // (core_09.AC116); otherwise stay on the bar grid so one mistake does not shift every later bar.
    const parted = short && (voice.bars === 0 || atSeam || startsPart(voice));
    voice.tick = voice.barStart + (parted ? filled : whole);
    voice.barLengths.push(voice.tick - voice.barStart);
    voice.barMeters.push(meterNowOf(voice));
    voice.barStart = voice.tick;
    voice.bars++;
    voice.barErrored = false;
    carryAccidentals(voice);
  };

  /** Swap the voice's own time, tie, slur and accidentals with those kept in `other`: from one voice of the hand to the other. */
  const swapLayers = (voice: VoiceState): void => {
    const keep: Layer = { tick: voice.tick, barErrored: voice.barErrored, pendingTie: voice.pendingTie, openSlur: voice.openSlur, nextSlur: voice.nextSlur, openTuplet: voice.openTuplet, accidentals: voice.accidentals };
    Object.assign(voice, voice.other);
    voice.other = keep;
  };

  /** `&`: voice 1 has written its bar; voice 2 starts at the same bar line (core_09.AC52, d164). */
  const startOverlay = (voice: VoiceState, line: number, column: number): void => {
    if (voice.layer === 2) {
      error(line, column, 'more than two voices in one hand are not supported (one & per bar)');
      voice.barErrored = true;
      return;
    }
    if (voice.openTuplet) {
      error(voice.openTuplet.line, voice.openTuplet.column, `a tuplet needs its ${countWord(voice.openTuplet.members)} notes before the & (it cannot go on in the other voice)`);
      voice.openTuplet = null;
      voice.barErrored = true;
    }
    voice.mainFilled = voice.tick - voice.barStart;
    voice.overlaid = true;
    swapLayers(voice);
    voice.layer = 2;
    voice.tick = voice.barStart;
    voice.barErrored = voice.mainFilled === 0; // reported once here, not again for every note after it
    if (voice.mainFilled === 0) error(line, column, 'an & needs the music of voice 1 before it, in the same bar (after a whole-bar rest Z, write the & on the same line)');
  };

  /** The bar line ends voice 2: it holds as much as voice 1, and voice 1 goes on where it was. */
  const endOverlay = (voice: VoiceState, line: number, column: number): void => {
    const filled = voice.tick - voice.barStart;
    if (filled !== voice.mainFilled && !voice.barErrored && voice.mainFilled > 0) {
      error(line, column, `voice 2 of bar ${printedIn(voice, voice.bars)} has ${filled / PPQ} beats but voice 1 has ${voice.mainFilled / PPQ} (after & write as much as before it, with rests z)`);
    }
    carryAccidentals(voice);
    swapLayers(voice);
    voice.layer = 1;
  };

  /** A bar with no overlay: a tie or slur voice 2 left open has nowhere to go. */
  const dropVoiceTwo = (voice: VoiceState): void => {
    const two = voice.other;
    if (two.pendingTie) error(two.pendingTie.line, two.pendingTie.column, 'a tie in voice 2 needs voice 2 (&) in the next bar too');
    if (two.openSlur) error(two.openSlur.line, two.openSlur.column, 'a slur in voice 2 needs voice 2 (&) in the next bar too, up to its ")"');
    two.pendingTie = null;
    two.openSlur = null;
    carryAccidentals(two);
  };

  /** Read `2`, `/2`, `3/2`, `/`, `//` after a note. Returns the length in ticks, or null after reporting an error. */
  const readLength = (s: string, from: number, line: number): { dur: number | null; next: number } => {
    let i = from;
    const digits = (): string => {
      const start = i;
      while (i < s.length && s[i]! >= '0' && s[i]! <= '9') i++;
      return s.slice(start, i);
    };
    const n = digits();
    let multNum = n === '' ? 1 : Number(n);
    let multDen = 1;
    if (s[i] === '/') {
      let slashes = 0;
      while (s[i] === '/') {
        slashes++;
        i++;
      }
      const d = digits();
      multDen = d !== '' && slashes === 1 ? Number(d) : 2 ** slashes;
    }
    if (multNum === 0 || multDen === 0) {
      error(line, from + 1, 'a note length cannot be zero');
      return { dur: null, next: i };
    }
    const g = gcd(multNum, multDen);
    multNum /= g;
    multDen /= g;
    const ticksTimesDen = WHOLE_NOTE_TICKS * unit!.num * multNum;
    const ticksDen = unit!.den * multDen;
    if (ticksTimesDen % ticksDen !== 0) {
      error(line, from + 1, `this note length does not fit the ${PPQ} ticks per quarter note`);
      return { dur: null, next: i };
    }
    return { dur: ticksTimesDen / ticksDen, next: i };
  };

  /** An accidental written here holds for its pitch to the bar line; otherwise the key signature gives the alter. */
  const spellNote = (voice: VoiceState, note: AbcNote, written: number | undefined): AbcNote => {
    const { step, octave } = note.spelling;
    const pitch = `${step}${octave}`;
    if (written !== undefined) voice.accidentals.set(pitch, written);
    const alter = written ?? voice.accidentals.get(pitch) ?? (voice.keyChanges.length > 0 ? keyAlters(keyNowOf(voice).fifths) : signature)[step];
    const spelling: Spelling = { step, alter, octave };
    return { ...note, midi: spellingToMidi(spelling), spelling };
  };

  /**
   * A member of an open tuplet plays its written length times normal / actual (an eighth in a triplet two thirds of one,
   * core_09.AC49; a sixteenth of `(5:4:5` four fifths, AC81). Members may differ in length; together they must fill half a
   * beat or whole beats and each must come out in whole ticks.
   */
  const inTuplet = (voice: VoiceState, item: AbcItem): AbcItem => {
    const t = voice.openTuplet;
    if (!t) return item;
    if (t.count === 0) t.startTick = voice.tick;
    const fail = (message: string): AbcItem => {
      error(t.line, t.column, message);
      voice.openTuplet = null;
      voice.barErrored = true;
      return item;
    };
    if ((item.dur * t.normal) % t.actual !== 0) return fail(`a tuplet note that cannot be timed exactly (${countWord(t.actual)} in the time of ${countWord(t.normal)} of this length)`);
    t.count++;
    t.written += item.dur;
    if (t.count === t.members) {
      const span = (t.written * t.normal) / t.actual;
      voice.openTuplet = null;
      if (!fillsTuplet(span, meterNowOf(voice))) {
        voice.barErrored = true;
        error(t.line, t.column, `a tuplet must fill half a beat or whole beats (${countWord(t.actual)} notes of one length in the time of ${countWord(t.normal)})`);
        return item;
      }
      voice.tuplets.push({ startTick: t.startTick, endTick: voice.tick, actual: t.actual, normal: t.normal, ...(voice.layer === 2 ? { voice: 2 as const } : {}) });
      voice.tupletStarts.push({ bar: voice.bars, offset: t.startTick - voice.barStart, meter: meterNowOf(voice), line: t.line, column: t.column, span });
    }
    return { ...item, dur: (item.dur * t.normal) / t.actual };
  };

  const addItem = (voice: VoiceState, written: AbcItem, line: number, column: number): void => {
    const item = inTuplet(voice, written);
    const two = voice.layer === 2;
    if (voice.tick + item.dur > voice.barStart + (two ? voice.mainFilled : barTicksOf(voice)) && !voice.barErrored) {
      voice.barErrored = true;
      if (two) error(line, column, `this ${item.kind === 'rest' ? 'rest' : 'note'} in voice 2 runs past the end of bar ${printedIn(voice, voice.bars)} (voice 2 ends at the bar line)`);
      else error(line, column, `this ${item.kind === 'rest' ? 'rest' : 'note'} runs past the end of bar ${printedIn(voice, voice.bars)} (split it with a tie)`);
    }
    if (two) item.voice = 2;
    if (voice.pendingTie) {
      const tie = voice.pendingTie;
      voice.pendingTie = null;
      const ok = item.kind === 'notes' && tie.midis.every((m) => item.notes.some((n) => n.midi === m));
      if (!ok) error(tie.line, tie.column, 'a tie must join two notes of the same pitch');
    }
    if (item.kind === 'notes' && voice.openSlur?.startTick === null) voice.openSlur.startTick = item.tick;
    if (item.kind === 'notes' && voice.nextSlur?.startTick === null) voice.nextSlur.startTick = item.tick;
    voice.items.push(item);
    voice.tick += item.dur;
  };

  /** The next line of the voice's music after text line `line`, past fields like K: and Q:; '' at its end. */
  const musicAfter = (line: number): string => {
    const next = lines.slice(line).map((l) => l.replace(/%.*$/, '')).find((l) => l.trim() !== '' && !/^\s*[A-UW-Za-z]:/.test(l));
    return next === undefined || /^\s*V:/.test(next) ? '' : next;
  };

  for (let index = 0; index < lines.length; index++) {
    const lineNo = index + 1;
    const raw = lines[index]!;
    const noComment = raw.replace(/%.*$/, '');
    if (noComment.trim() === '') continue;
    const field = /^\s*([A-Za-z]):(.*)$/.exec(noComment);
    if (field) {
      const column = noComment.indexOf(':') + 2;
      parseField(field[1]!, field[2]!, lineNo, column);
      continue;
    }
    if (!keySeen) {
      error(lineNo, 1, 'music before the K: line (the header must end with K:C)');
      continue;
    }
    if (barTicks === 0) continue; // the header is broken and already reported
    if (!current) {
      if (voices.size > 0) {
        error(lineNo, 1, 'music before the first V: line');
        continue;
      }
      current = newVoice('', lineNo);
      voices.set('', current);
    }
    new MusicLine({ error, closeBar, musicAfter, readLength, spellNote, addItem, barTicks: barTicksOf, startOverlay, changeClef: (value, line, column) => readKeyChange(value, line, column) }, current, noComment.trimEnd(), lineNo).scan();
  }

  if (!keySeen) error(lines.length, 1, 'missing K:C line');
  const lastLine = lines.length;
  for (const voice of voices.values()) {
    if (voice.openTuplet) {
      error(voice.openTuplet.line, voice.openTuplet.column, `a tuplet needs ${countWord(voice.openTuplet.members)} notes after its "(${voice.openTuplet.actual}"`);
      voice.openTuplet = null;
      voice.barErrored = true;
    }
    if (voice.tick !== voice.barStart || voice.layer === 2) closeBar(voice, lastLine, 1);
    dropVoiceTwo(voice);
    checkUnisons(voice, error);
    if (meter) {
      // no meter: already reported, no music was read; the triplets' beats need the pick-up checkBarLengths finds
      checkBarLengths(voice, roadOf(voice, voices.values()), meter, error);
      checkTupletBeats(voice, error);
    }
    if (voice.pendingTie) error(voice.pendingTie.line, voice.pendingTie.column, 'a tie must join two notes of the same pitch');
    if (voice.repeatOpen !== null) error(lastLine, 1, `the repeat that starts at bar ${printedIn(voice, voice.repeatOpen)} needs a :| where it ends`);
    if (voice.awaitSecond) error(voice.awaitSecond.line, voice.awaitSecond.column, 'a first ending needs a second ending (:|2) right after its :|');
    if (voice.ending?.n === 1) error(voice.ending.line, voice.ending.column, 'a first ending needs a :| where it ends');
    // a second ending nothing closed holds one bar (core_09.AC45)
    if (voice.ending?.n === 2) closeSecond(voice, Math.min(voice.bars - 1, voice.ending.startBar));
    checkOpenSpans(voice, error);
    if (voice.items.length === 0 && voice.id !== '') warn(voice.line, 1, `voice ${voice.id} has no music`);
    if (clefFromKey) voice.clef ??= clefFromKey;
  }
  joinAcross([...voices.values()], error);
  const keyChanges = checkKeyChanges([...voices.values()], error);
  const meterChanges = checkMeterChanges([...voices.values()], error);
  const tempoChanges = checkTempoChanges([...voices.values()], error);

  const result: ParsedAbc = { voices: [...voices.values()].map(({ id, clef, items, bars, pickup, barLengths, endTick, repeats, slurs, tuplets, directions, roadMap, barRepeats, restRuns, clefChanges, line }) => ({ id, ...(clef ? { clef } : {}), items, bars, pickup, barLengths, endTick, repeats, slurs, tuplets, directions, roadMap, barRepeats, restRuns, clefChanges, line })), key: keyInfo, ...keyChanges, ...meterChanges, ...tempoChanges, diagnostics };
  if (title !== undefined) result.title = title;
  if (meter) result.meter = meter;
  if (bpm !== undefined) result.bpm = bpm;
  if (tempoWord !== undefined) result.tempoWord = tempoWord;
  return { ...result, ...swingField(swingMark.at, meter, error) };
}

/** The slurs from one hand to the other (core_09.AC126): each start with the next end, which the other voice wrote, as a direction of the voice it starts in. */
function joinAcross(voices: readonly VoiceState[], error: Report): void {
  const ends = voices.flatMap((voice) => voice.across.map((end) => ({ ...end, voice }))).sort((a, b) => a.tick - b.tick || Number(a.opens) - Number(b.opens));
  const strikes = (voice: VoiceState, tick: number) => voice.items.some((item) => item.kind === 'notes' && item.tick === tick);
  let open: (typeof ends)[number] | null = null;
  for (const end of ends) {
    if (!strikes(end.voice, end.tick)) error(end.line, end.column, 'a slur across the hands starts and ends on a note: write !across(! and !across)! right before it');
    else if (end.opens && open) error(end.line, end.column, 'a slur across the hands must end before the next one starts');
    else if (end.opens) open = end;
    else if (!open) error(end.line, end.column, 'this slur across the hands has no start (write !across(! before its first note, in the other hand)');
    else {
      if (open.voice === end.voice) error(end.line, end.column, 'a slur across the hands ends in the other hand (within one hand write "(" and ")")');
      else open.voice.directions.push({ kind: 'handSlur', startTick: open.tick, endTick: end.tick });
      open = null;
    }
  }
  if (open) error(open.line, open.column, 'a slur across the hands that starts here has no end (write !across)! before the last note, in the other hand)');
}

/** The pedal comes up where the voice stands, when it is down. */
function closePedal(v: Pick<VoiceState, 'openPedal' | 'directions' | 'tick'>): void {
  if (v.openPedal !== null && v.tick > v.openPedal) v.directions.push({ kind: 'pedal', startTick: v.openPedal, endTick: v.tick });
  v.openPedal = null;
}

/** A slur, a hairpin or a glissando still open at the end of its voice, and words with no music after them. */
function checkOpenSpans(voice: VoiceState, error: (line: number, column: number, message: string) => void): void {
  const { openSlur, openSpan, openGliss, openOctave, directions, tick, line } = voice;
  // a pedal with no end is down to the end of the piece
  closePedal(voice);
  if (openSlur) error(openSlur.line, openSlur.column, 'a slur that starts here is not closed with ")"');
  if (openSpan) error(openSpan.line, openSpan.column, `a ${openSpan.kind} that starts here has no end`);
  if (openOctave) error(openOctave.line, openOctave.column, `the ${openOctave.kind} that starts here has no end (write !${openOctave.kind})! after its last note)`);
  if (voice.openBreath) error(voice.openBreath.line, voice.openBreath.column, 'a breath mark needs a note after it');
  if (openGliss) error(openGliss.line, openGliss.column, 'a glissando that starts here has no end (write !~)! before the next note)');
  for (const d of directions) if (isAtPlace(d) && d.startTick >= tick) error(line, 1, `the ${d.kind === 'chord' ? 'chord symbol' : 'words'} "${d.text!}" need${d.kind === 'chord' ? 's' : ''} a note after them`);
}

type Report = (line: number, column: number, message: string) => void;

/** A Q: line's word and number (core_09.AC88): `"Allegro" 1/4=120`, a number alone, or a tempo word alone, which stands for its usual tempo. */
function readTempoLine(value: string, readNumber: (value: string, line: number, column: number) => number | undefined, line: number, column: number, error: Report): { bpm: number | undefined; text: string | undefined } {
  const [, text, number] = /^(?:"([^"]*)"\s*)?(.*)$/.exec(value)!;
  if (text === undefined) return { bpm: readNumber(value, line, column), text };
  const kind = wordKind(text), usual = tempoFromWords(text);
  if (kind !== 'tempo' && kind !== 'character') error(line, column, `"${text}" is no tempo word the game knows (src/core/chart/words.ts)`);
  else if (number === '' && usual === undefined) error(line, column, `"${text}" says no tempo by itself: write its number too, Q:"${text}" 1/4=100`);
  return { bpm: number === '' ? usual : readNumber(number!, line, column), text };
}

/** A Q: line in the music (core_09.AC89): the tempo from the bar line the voice stands at. One voice is enough. */
function writeTempoChange(voice: VoiceState | undefined, { bpm, text }: { bpm: number | undefined; text: string | undefined }, line: number, column: number, error: Report): void {
  if (!voice || voice.tick === 0) return error(line, column, 'the first tempo goes in the header: write it in the Q: line before K:');
  if (voice.tick !== voice.barStart || voice.layer === 2) return error(line, column, 'a tempo change must stand at a bar line: write the Q: line on its own line after a |');
  if (bpm !== undefined) voice.tempos.push({ tick: voice.tick, bpm, ...(text === undefined ? {} : { text }), line, column });
}

/** The tempo changes of the piece, in time order: voices that write one at the same place must agree, and it needs music after it. */
function checkTempoChanges(voices: readonly VoiceState[], error: Report): Pick<ParsedAbc, 'tempoChanges'> {
  const all = new Map<number, TempoWritten>();
  for (const voice of voices) for (const { line, column, ...change } of voice.tempos) {
    const other = all.get(change.tick);
    if (change.tick >= voice.tick) error(line, column, 'a tempo change needs music after it');
    else if (other && (other.bpm !== change.bpm || other.text !== change.text)) error(line, column, 'the voices write different tempos at this bar line');
    else all.set(change.tick, change);
  }
  return all.size === 0 ? {} : { tempoChanges: [...all.values()].sort((a, b) => a.tick - b.tick) };
}

/** `{ swing: true }` when `R:swing` was read and the meter swings (core_09.AC80): x/4 or 2/2; a meter in eighths is refused at the R: line. */
function swingField(at: { line: number; column: number } | undefined, meter: { den: number } | undefined, error: (line: number, column: number, message: string) => void): Pick<ParsedAbc, 'swing'> {
  if (!at) return {};
  if (!meter || SWING_METERS.includes(meter.den)) return { swing: true };
  error(at.line, at.column, 'swing is played in x/4 and 2/2 only (a meter in eighths already swings by its beat)');
  return {};
}

/**
 * Every voice changes key at the same bars (core_09.AC56): the key is the piece's, so a voice that leaves one out is
 * refused, named with the bar and the K: line it lacks, and a change needs music after it. The changes of the piece,
 * when they agree, as the parse result's `keyChanges`.
 */
function checkKeyChanges(written: readonly VoiceState[], error: (line: number, column: number, message: string) => void): Pick<ParsedAbc, 'keyChanges'> {
  for (const voice of written) {
    for (const change of voice.keyChanges) if (change.tick >= voice.tick) error(change.line, change.column, 'a key change needs music after it');
  }
  const voices = written.filter((v) => v.items.length > 0);
  const all = new Map<number, KeyChange>();
  for (const voice of voices) for (const change of voice.keyChanges) if (!all.has(change.tick)) all.set(change.tick, change);
  let agree = true;
  for (const change of [...all.values()].sort((a, b) => a.tick - b.tick)) {
    for (const voice of voices) {
      const own = voice.keyChanges.find((c) => c.tick === change.tick);
      if (own && sameKey(own, change)) continue;
      agree = false;
      const where = own ?? change;
      error(where.line, where.column, `every voice changes key at the same bar: voice ${voice.id} has no K:${change.name} at bar ${printedIn(voice, change.bar)}`);
    }
  }
  if (!agree || all.size === 0) return {};
  return { keyChanges: [...all.values()].sort((a, b) => a.tick - b.tick).map(({ tick, fifths, mode, colour }) => ({ tick, fifths, mode, ...(colour ? { colour } : {}) })) };
}

/**
 * Every voice changes meter at the same bars (core_09.AC78), as it changes key: a voice that leaves one out is refused,
 * named with the bar and the M: line it lacks, and a change needs music after it. The changes, when they agree.
 */
function checkMeterChanges(written: readonly VoiceState[], error: (line: number, column: number, message: string) => void): Pick<ParsedAbc, 'meterChanges'> {
  for (const voice of written) {
    for (const change of voice.meterChanges) if (change.tick >= voice.tick) error(change.line, change.column, 'a meter change needs music after it');
  }
  const voices = written.filter((v) => v.items.length > 0);
  const all = new Map<number, MeterChangeWritten>();
  for (const voice of voices) for (const change of voice.meterChanges) if (!all.has(change.tick)) all.set(change.tick, change);
  let agree = true;
  for (const change of [...all.values()].sort((a, b) => a.tick - b.tick)) {
    for (const voice of voices) {
      const own = voice.meterChanges.find((c) => c.tick === change.tick);
      if (own && sameMeter(own, change)) continue;
      agree = false;
      const where = own ?? change;
      error(where.line, where.column, `every voice changes meter at the same bar: voice ${voice.id} has no M:${meterText(change)} at bar ${printedIn(voice, change.bar)}`);
    }
  }
  if (!agree || all.size === 0) return {};
  return { meterChanges: [...all.values()].sort((a, b) => a.tick - b.tick).map(({ tick, num, den, groups, sign }) => ({ tick, num, den, ...(groups ? { groups } : {}), ...(sign ? { sign } : {}) })) };
}

/** AX-3 provisional (d164): one key cannot be held and pressed again, so a pitch the other voice still holds (or starts on the same tick) is refused. */
function checkUnisons(voice: VoiceState, error: (line: number, column: number, message: string) => void): void {
  const notes = voice.items.filter((item): item is Extract<AbcItem, { kind: 'notes' }> => item.kind === 'notes');
  const one = notes.filter((item) => item.voice === undefined);
  const two = notes.filter((item) => item.voice === 2);
  for (const a of one) {
    for (const b of two) {
      if (!(a.tick < b.tick + b.dur && b.tick < a.tick + a.dur)) continue;
      const sameLine = a.tick === b.tick && a.notes.some((n) => b.notes.some((m) => m.midi !== n.midi && m.spelling.step === n.spelling.step && m.spelling.octave === n.spelling.octave));
      if (sameLine) error(b.line, b.column, 'both voices start a note on the same line of the staff with different signs: it cannot be read');
      if (!a.notes.some((n) => b.notes.some((m) => m.midi === n.midi))) continue;
      const later = b.tick >= a.tick ? b : a;
      if (a.tick === b.tick) error(later.line, later.column, 'the same pitch starts at the same time in both voices: write it once, in one voice');
      else error(later.line, later.column, 'this key is still held in the other voice: one key cannot be held and struck again');
    }
  }
}

/** The voice's bars as `misfitBars` and `leadsOf` read them. */
const partsOf = ({ barLengths, barMeters, repeats, roadMap }: VoiceState): PartedBars => ({
  bars: barLengths.map((length, i) => ({ length, whole: ticksPerBar(barMeters[i]!), pulse: pulseTicks(barMeters[i]!) })), repeats, roadMap,
});

/**
 * d120: the first bar may be a short pick-up, and then the last bar holds the rest of
 * that whole bar; without a pick-up every bar, the last too, is whole. A repeated part may have both of its own
 * (core_09.AC116). Sets `voice.pickup`.
 */
function checkBarLengths(voice: VoiceState, roadMap: readonly RoadMark[], first: Meter, error: (line: number, column: number, message: string) => void): void {
  const lastIndex = voice.bars - 1, last = voice.lastBar;
  if (last) voice.barLengths[lastIndex] = last.filled;
  const pickupBar = voice.shortBars.find((sb) => sb.bar === 0 && voice.bars > 1);
  if (pickupBar) voice.pickup = pickupBar.filled;
  // a short bar away from any sign was given a whole bar's place (`closeBar`)
  for (const sb of voice.shortBars) voice.barLengths[sb.bar] = sb.filled;
  const misfits = new Set(misfitBars({ ...partsOf(voice), roadMap: [...roadMap] }));
  let told = false;
  const tell: typeof error = (line, column, message) => {
    told = true;
    error(line, column, message);
  };
  // counted in the time signature's own note: beats (quarters) in x/4, eighths in x/8, halves in 2/2 (core_09.AC67), each bar in its own meter (core_09.AC78)
  for (const sb of voice.shortBars) {
    if (!misfits.has(sb.bar) || sb === pickupBar || (sb.bar === lastIndex && voice.pickup > 0)) continue;
    tell(sb.line, sb.column, `bar ${printedIn(voice, sb.bar)} has ${inMeterNotes(sb.filled, sb.meter)} but ${meterName(sb.meter)} needs ${meterNotes(ticksPerBar(sb.meter), sb.meter)}`);
  }
  // AX-3 provisional (core_09.AC78): after a meter change the last bar makes up a whole bar of its own meter with the pick-up
  const lastMeter = last?.meter ?? first;
  const lastTicks = ticksPerBar(lastMeter);
  if ((misfits.has(0) || misfits.has(lastIndex)) && voice.pickup > 0 && last && !last.errored && last.filled !== lastTicks - voice.pickup) {
    tell(last.line, last.column, `with a pick-up of ${inMeterNotes(voice.pickup, lastMeter)} the last bar needs ${inMeterNotes(lastTicks - voice.pickup, lastMeter)}, so the two make one ${meterName(lastMeter)} bar (it has ${meterNotes(last.filled, lastMeter)})`);
    // the first bar may be a mistake rather than a pick-up: say so where it is
    if (misfits.has(0)) error(pickupBar!.line, pickupBar!.column, `bar 1 has ${inMeterNotes(pickupBar!.filled, first)}: if it is not a pick-up, ${meterName(first)} needs ${meterNotes(ticksPerBar(first), first)}`);
  }
  const off = voice.shortBars.find((sb) => misfits.has(sb.bar));
  if (!told && off && !last?.errored) error(off.line, off.column, `bar ${printedIn(voice, off.bar)} has ${inMeterNotes(off.filled, off.meter)}: with the bars it is played beside, the beat does not go on`);
}

/**
 * A tuplet is a beat group (core_09.AC49, AC81, d163): it starts on a beat of its bar, counted in a pick-up, and in the second half of a bar cut in two, from the bar's end
 * (d120), or half-way through one when it fills half a beat; in a compound meter one that fills
 * a dotted-quarter beat starts on such a beat (core_09.AC101). Runs after `checkBarLengths`, which knows the pick-up.
 */
function checkTupletBeats(voice: VoiceState, error: (line: number, column: number, message: string) => void): void {
  const leads = leadsOf(partsOf(voice));
  for (const t of voice.tupletStarts) {
    const fromBeat = t.offset + (leads[t.bar] ?? 0);
    if (startsTuplet(fromBeat, t.span, t.meter)) continue;
    error(t.line, t.column, isCompound(t.meter) ? `a tuplet must start on a beat (in this meter a beat is ${inMeterNotes(pulseTicks(t.meter), t.meter).replace('3', 'three')}, which the two notes of a "(2" fill)`
      : t.span < PPQ ? 'a tuplet in half a beat must start on a beat or half-way through one (three sixteenths fill an eighth)' : 'a tuplet must start on a beat (three eighths fill one beat, three quarters two)');
  }
}
