/**
 * Chord from its name (ft_1_29 slice B). A chord name stands large; the student plays it, in any inversion and any octave,
 * with all its notes held together; a key kept down from the last chord counts when it is in the next. A key outside the chord costs one of three lives and names itself; every right chord's
 * XP is kept when the round is lost. The chords and their steps are content (`content/trainer/chords.json`), validated here.
 * Pure: no DOM, no engine. Never saved.
 */
import { TRAINER_LIVES } from './lives';
import { z } from 'zod';
import { midiToSpelling, STEP_SEMITONES, type Spelling, type Step } from '../chart/pitch';
import type { NoteEvent } from '../judge/types';
import { EXERCISE_PAY, flatExercisePay, QUICK_MS, type ExerciseAnswer, type ExercisePay, type ExerciseWorth } from '../progression/exercisePay';
import type { AskByNeed } from './askByNeed';
import { nextInDrill, type DrillQueue } from './practiceRecord';
import { Random } from '../random';
import { noteLabel, type NoteNaming } from '../text/noteName';
import { strings, type StringKey } from '../text/strings';

/**
 * What a right chord pays until its chord has paid all it holds (ft_0_10.AC11), ten times this: 1 XP for a triad on white keys only, 2 when a
 * black key is among its notes, 3 for a chord of four notes. AX-3 provisional: a seventh on black keys pays 3 as well.
 */
export const CHORD_REWARD = { triad: 1, black: 2, four: 3 } as const;

/** The pitch classes of the black keys. */
const BLACK_PITCH_CLASSES: ReadonlySet<number> = new Set([1, 3, 6, 8, 10]);

/** The XP of a right `chord` before what the chord has paid already: by its notes (four), else by a black key among them, else a plain triad. */
export function chordXp(chord: Pick<Chord, 'pitchClasses'>): number {
  if (chord.pitchClasses.length >= 4) return CHORD_REWARD.four;
  return chord.pitchClasses.some((pc) => BLACK_PITCH_CLASSES.has(pc)) ? CHORD_REWARD.black : CHORD_REWARD.triad;
}

const qualitySchema = z.object({
  id: z.string().min(1),
  /** What follows the root in a name: `m` for minor, `7`, `m7`, `maj7`, `6`, `m6`, `dim`, `m7b5`; empty for a major triad. */
  suffix: z.string(),
  intervals: z.array(z.number().int().min(0).max(11)).min(3),
});

/**
 * A step's name is a string key, so the step button names it in the player's language. `staffNote`: each chord also shows one
 * of its notes on the staff, and that key itself must be held (ft_1_29.AC6); optional, so the file keeps its version.
 */
const stepSchema = z.object({
  id: z.string().min(1),
  nameKey: z.string().min(1),
  chords: z.array(z.string().min(1)).min(1),
  staffNote: z.boolean().optional(),
  /**
   * A step of two chords in a row (ft_1_29.AC11): the second must follow the first within `limitMs` of the first being
   * complete to earn `bonus` XP more; a slower change still counts, with no more than the chords' own XP. Optional, so the file keeps its version.
   */
  progression: z.object({ limitMs: z.int().positive(), bonus: z.int().nonnegative() }).optional(),
});

export const CHORD_CONTENT_VERSION = 2;

const contentSchema = z
  .object({
    schemaVersion: z.literal(CHORD_CONTENT_VERSION),
    note: z.string().optional(),
    qualities: z.array(qualitySchema).min(1),
    steps: z.array(stepSchema).min(1),
  })
  .superRefine((content, ctx) => {
    content.steps.forEach((step, i) => {
      if (!(step.nameKey in strings)) ctx.addIssue({ code: 'custom', message: `"${step.nameKey}" is no string key in src/core/text/strings.ts`, path: ['steps', i, 'nameKey'] });
    });
  });

/** Version 1: a minor quality was written with a small root letter (`a`, `f#7`) and a step's name was English text. */
const v1Schema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  qualities: z.array(z.object({ id: z.string(), minor: z.boolean(), suffix: z.string(), intervals: z.array(z.number()) })),
  steps: z.array(z.object({ id: z.string(), name: z.string(), chords: z.array(z.string()) })),
});

export type ChordProgression = { limitMs: number; bonus: number };
export type ChordContent = Omit<z.infer<typeof contentSchema>, 'steps'> & {
  steps: { id: string; nameKey: StringKey; chords: string[]; staffNote?: boolean | undefined; progression?: ChordProgression | undefined }[];
};

/**
 * A version 1 file as version 2 (frozen: never change a step once released). A minor quality's suffix gets an `m` in front
 * (`7` becomes `m7`, `7b5` becomes `m7b5`) except the diminished ones, which keep `dim`; a chord with a small root letter is
 * written with the capital and its quality's new suffix (`a` is `Am`, `f#` is `F#m`). A step is named by the key
 * `chords.step.<id>`. Anything else is passed on as it is.
 */
export function migrateChordContent(json: unknown): unknown {
  if ((json as { schemaVersion?: unknown } | null)?.schemaVersion !== 1) return json;
  const v1 = v1Schema.parse(json);
  const newSuffix = (q: { minor: boolean; suffix: string }) => (q.minor && !q.suffix.startsWith('dim') ? `m${q.suffix}` : q.suffix);
  const rename = (name: string) => {
    const match = /^([A-Ga-g])(b|#)?(.*)$/.exec(name);
    if (!match || match[1] === match[1]!.toUpperCase()) return name;
    const quality = v1.qualities.find((q) => q.minor && q.suffix === match[3]);
    return quality ? match[1]!.toUpperCase() + (match[2] ?? '') + newSuffix(quality) : name;
  };
  return {
    schemaVersion: 2,
    ...(v1.note === undefined ? {} : { note: v1.note }),
    qualities: v1.qualities.map((q) => ({ id: q.id, suffix: newSuffix(q), intervals: q.intervals })),
    steps: v1.steps.map((step) => ({ id: step.id, nameKey: `chords.step.${step.id}`, chords: step.chords.map(rename) })),
  };
}

export interface Chord {
  /** The name as the content writes it: `C`, `Am`, `Bb`, `G7`, `Bm7b5`. */
  name: string;
  root: Spelling;
  quality: string;
  /** True when its third is minor (three semitones over the root): it is spelled from the minor key of its root. */
  minor: boolean;
  suffix: string;
  /** The pitch classes from the root up, in the order of the quality's intervals. */
  pitchClasses: number[];
}

/** A capital root letter, an optional sign and the quality's suffix: a small letter is a note name, never a chord's. */
const NAME = /^([A-G])(b|#)?(.*)$/;

/** The chord a name stands for in `content`'s dictionary; throws for a name it does not know. */
export function parseChord(content: Pick<ChordContent, 'qualities'>, name: string): Chord {
  const match = NAME.exec(name);
  const letter = match?.[1];
  const quality = letter === undefined ? undefined : content.qualities.find((q) => q.suffix === match![3]);
  if (!letter || !quality) throw new RangeError(`unknown chord name: ${name}`);
  const step = letter as Step;
  const alter = match[2] === 'b' ? -1 : match[2] === '#' ? 1 : 0;
  const root = (STEP_SEMITONES[step] + alter + 12) % 12;
  return {
    name,
    root: { step, alter, octave: 4 },
    quality: quality.id,
    minor: quality.intervals.includes(3),
    suffix: quality.suffix,
    pitchClasses: quality.intervals.map((i) => (root + i) % 12),
  };
}

/**
 * Validate the chord file (a version 1 file is migrated first): its shape, that every step's name is a string key, and that
 * every chord of every step is a name its dictionary knows.
 */
export function loadChordContent(json: unknown): ChordContent {
  const content = contentSchema.parse(migrateChordContent(json)) as ChordContent;
  for (const step of content.steps) for (const name of step.chords) parseChord(content, name);
  return content;
}

/** The chord's name on screen: the root in the letter naming with a flat sign, then its suffix (`Am`, `B♭m`, `Bm7♭5`). */
export function chordLabel(chord: Chord, naming: NoteNaming): string {
  // the letter is a capital, so the first small b is the flat sign (in H naming a B flat is already the letter B); the pixel
  // font has a flat sign and no sharp sign, so a sharp stays #
  return noteLabel(chord.root, naming).replace('b', '♭') + chord.suffix.replace('b', '♭');
}

const MAJOR_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const MINOR_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] as const;

/**
 * The practice record's key of the chord on `rootPc` (0 is C) of `quality` (ft_1_51 slice 2): one key whatever the spelling,
 * the root named as the content writes it (flats, and sharps for C#, F# and G# minor): `chord:Bb-minor`.
 */
export function chordItem(rootPc: number, quality: Pick<ChordContent['qualities'][number], 'id' | 'intervals'>): string {
  const roots = quality.intervals.includes(3) ? MINOR_ROOTS : MAJOR_ROOTS;
  return `chord:${roots[((rootPc % 12) + 12) % 12]}-${quality.id}`;
}

/** The practice record's key of a chord. */
export function itemOfChord(content: Pick<ChordContent, 'qualities'>, chord: Chord): string {
  return chordItem(chord.pitchClasses[0]!, content.qualities.find((q) => q.id === chord.quality)!);
}

/** The chord a record key stands for, named in the content's dictionary; null for an item of another kind or a quality it lacks. */
export function chordOfItem(content: Pick<ChordContent, 'qualities'>, item: string): Chord | null {
  const m = /^chord:([A-G](?:b|#)?)-(.+)$/u.exec(item);
  const quality = m ? content.qualities.find((q) => q.id === m[2]) : undefined;
  return m && quality ? parseChord(content, `${m[1]}${quality.suffix}`) : null;
}

/** Each letter's place on the circle of fifths, C at 0: its major key's sharps, or flats when below 0. */
const LETTER_FIFTHS: Readonly<Record<Step, number>> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };

/**
 * A wrong key spelled on the side of the chord's key (ft_1_29.AC2): the key signature of the chord's root as a major key
 * (a major quality) or a minor key (a minor one). Flats for a key with flats (F, Bb, Cm, Dm), sharps otherwise (G, Em, and C
 * and Am, which have neither), so the key between C and D reads Db against F and C# against G.
 */
export function wrongKeySpelling(chord: Chord, midi: number): Spelling {
  const fifths = LETTER_FIFTHS[chord.root.step] + 7 * chord.root.alter - (chord.minor ? 3 : 0);
  return midiToSpelling(midi, fifths < 0);
}

export type ChordPress =
  | { verdict: 'held' }
  /** `transition` is set when this chord completed a pair: how long the change took and what it paid. */
  | { verdict: 'correct'; chord: Chord; transition?: ChordTransition }
  | { verdict: 'wrong'; midi: number }
  /** A key let go, or one that changes nothing. */
  | { verdict: 'ignored' }
  | { verdict: 'over' };

/** The change from the first chord of a pair to the second: its time from the first chord being complete, whether it made the step's limit, and the bonus XP it paid (0 when late or already known). */
export interface ChordTransition {
  ms: number;
  inTime: boolean;
  bonus: number;
}

export interface ChordRoundState {
  lives: number;
  xp: number;
  /** Chords played right this round. */
  solved: number;
  over: boolean;
  /** The last pair's change (a progression step only); null before the first pair is done. */
  transition: ChordTransition | null;
}

/** The pair a progression step asks: both chords, and which one is to be played now (0 the first, 1 the second). */
export interface ChordPair {
  first: Chord;
  second: Chord;
  phase: 0 | 1;
  /** The time the change may take, in ms. */
  limitMs: number;
}

/**
 * The note of the chord the staff shows (ft_1_29.AC6): its key and how it is written. AX-3 provisional: in octave 4, on the
 * treble staff from middle C up, spelled on the side of the chord's key (`wrongKeySpelling`).
 */
export interface StaffNote {
  midi: number;
  spelling: Spelling;
}

/** The staff note's octave starts at middle C. */
const STAFF_NOTE_LOW = 60;

/** The XP a chord holds: its own by `chordXp`, as many times as a note holds. */
const chordFull = (chord: Chord): number => chordXp(chord) * EXERCISE_PAY.full;

/** What the chords of a step hold, and on a step of two in a row each change between them (ft_0_10.AC11). */
export function chordWorth(content: ChordContent, stepIndex: number): ExerciseWorth {
  const { chords, progression } = content.steps[stepIndex]!;
  const worth: Record<string, number> = Object.fromEntries(chords.map((name) => parseChord(content, name)).map((chord) => [itemOfChord(content, chord), chordFull(chord)]));
  if (progression) for (const a of chords) for (const b of chords) if (a !== b) worth[`pair:${a}>${b}`] = progression.bonus;
  return worth;
}

/** One round on step `stepIndex` of `content`: chords drawn from the step by `seed`, never the same one twice in a row. */
export class ChordRound {
  private readonly chords: Chord[];
  private current: Chord;
  /** The chords asked every other time; none in a drill. */
  private wanted: readonly Chord[] = [];
  private readonly withStaffNote: boolean;
  private note: StaffNote | null = null;
  /** Keys pressed for the current chord, or kept down from the last one and in this one, and still down. */
  private readonly fresh = new Set<number>();
  private lives = TRAINER_LIVES.chord;
  private xp = 0;
  private solved = 0;
  private readonly progression: ChordProgression | undefined;
  /** In a progression step: the pair's second chord while the first is asked, and the first with the time it was completed while the second is. */
  private second: Chord | null = null;
  private opened: { chord: Chord; atMs: number; given: boolean } | null = null;
  private transition: ChordTransition | null = null;

  /** A drill being played (ft_1_51 rule 5): the chords still to play; null in a step's round. */
  private drill: DrillQueue<string> | null = null;
  /** Keys outside the current chord pressed for it: each halves what it pays, and in a drill it comes back later. */
  private misses = 0;
  /** The current chord's keys were lit (ft_1_61 rule 20): playing them now pays nothing. */
  private given = false;
  private readonly content: ChordContent;

  /**
   * `pay` pays a right chord (by its key in the practice record) and a pair's change in time (`pair:<a>><b>`), each by what the
   * student has shown of it (ft_0_10.AC11). Given a drill's queue of chord keys instead of a step (ft_1_51 rule 5), the
   * round asks them in order with no lives: a chord with a wrong key comes back a few chords later, and the round is over
   * when the queue is empty. Of a step's chords, every other one asked is one of `wanted` (their items; core_26 rule 11).
   * `needs` brings a missed chord back and asks the needier ones more often (ft_1_29.AC12); without it every chord is as likely.
   */
  constructor(content: ChordContent, stepIndex: number | DrillQueue<string>, private readonly seed: string, private readonly pay: ExercisePay = flatExercisePay, wanted: readonly string[] = [], private readonly needs?: AskByNeed) {
    this.content = content;
    if (typeof stepIndex !== 'number') {
      const chords = stepIndex.queue.flatMap((item) => chordOfItem(content, item) ?? []);
      if (chords.length !== stepIndex.queue.length || chords.length === 0) throw new RangeError('a chord drill needs chords the content knows');
      this.drill = stepIndex;
      this.chords = chords;
      this.withStaffNote = false;
      this.progression = undefined;
      this.current = chords[0]!;
      return;
    }
    const step = content.steps[stepIndex];
    if (!step) throw new RangeError(`no chord step ${stepIndex}`);
    this.chords = step.chords.map((name) => parseChord(content, name));
    this.withStaffNote = step.staffNote === true;
    this.progression = step.progression;
    this.wanted = this.chords.filter((chord) => wanted.includes(itemOfChord(content, chord)));
    this.current = this.pick(null);
    if (this.progression) this.second = this.partnerOf(this.current);
  }

  /** In a drill, how many chords are still to play (the current one with them); null in a step's round. */
  drillLeft(): number | null {
    return this.drill === null ? null : this.drill.queue.length;
  }

  /** The pair of a progression step, else null. */
  pair(): ChordPair | null {
    if (!this.progression) return null;
    return this.opened
      ? { first: this.opened.chord, second: this.current, phase: 1, limitMs: this.progression.limitMs }
      : { first: this.current, second: this.second!, phase: 0, limitMs: this.progression.limitMs };
  }

  /** The note of the current chord shown on the staff, whose key must be held; null on a step without one. */
  staffNote(): StaffNote | null {
    return this.note;
  }

  target(): Chord {
    return this.current;
  }

  /**
   * One voicing of the current chord the round takes as right (ft_1_57.AC5, for the power user's auto-player): the staff
   * note where the step shows one, else the root from middle C up, with the chord's other notes in the octave above it.
   */
  awaitedKeys(): number[] {
    const low = this.note?.midi ?? STAFF_NOTE_LOW + this.current.pitchClasses[0]!;
    const keys = this.current.pitchClasses.map((pc) => low + ((pc - low) % 12 + 12) % 12);
    return [...new Set(keys)].sort((a, b) => a - b);
  }

  /** The current chord's keys were lit (ft_1_61 rule 20): it counts and takes no life, but pays nothing and in a drill comes back. */
  giveKeys(): void {
    if (!this.state().over) this.given = true;
  }

  state(): ChordRoundState {
    const over = this.drill === null ? this.lives === 0 : this.drill.queue.length === 0;
    return { lives: this.lives, xp: this.xp, solved: this.solved, over, transition: this.transition };
  }

  press(event: NoteEvent): ChordPress {
    if (event.kind === 'off' || event.velocity === 0) {
      this.fresh.delete(event.midi);
      return { verdict: 'ignored' };
    }
    if (this.state().over) return { verdict: 'over' };
    const chord = this.current;
    if (!chord.pitchClasses.includes(event.midi % 12)) {
      this.misses += 1;
      // a drill takes no life: the chord comes back later instead (ft_1_51 rule 5)
      if (!this.drill) this.lives -= 1;
      // the chord that ends the round is never found: its miss is told now
      if (this.lives === 0) this.pay(itemOfChord(this.content, chord), { ...this.answerTo(chord), share: 0 });
      return { verdict: 'wrong', midi: event.midi };
    }
    this.fresh.add(event.midi);
    const held = new Set([...this.fresh].map((k) => k % 12));
    if (!chord.pitchClasses.every((pc) => held.has(pc))) return { verdict: 'held' };
    // the note on the staff is read, so its own key counts, not the same letter in another octave (AX-0.1)
    if (this.note && !this.fresh.has(this.note.midi)) return { verdict: 'held' };
    const { misses, given } = this;
    this.xp += this.pay(itemOfChord(this.content, chord), this.answerTo(chord));
    this.misses = 0;
    this.given = false;
    this.solved += 1;
    let transition: ChordTransition | undefined;
    if (this.drill) {
      this.drill = nextInDrill(this.drill, misses === 0 && !given);
      const head = this.drill.queue[0];
      if (head !== undefined) this.current = chordOfItem(this.content, head)!;
    } else if (this.progression && this.second) {
      // the first chord of a pair is done: the second is asked, and the clock of the change runs from now
      this.opened = { chord, atMs: event.timeMs, given };
      this.current = this.second;
      this.second = null;
    } else {
      if (this.progression && this.opened) transition = this.finishPair(this.opened, chord, event.timeMs, this.progression, misses, this.opened.given || given);
      this.opened = null;
      this.current = this.pick(chord);
      if (this.progression) this.second = this.partnerOf(this.current);
    }
    // a key still down that is in the next chord counts for it too: keeping a common tone is good technique; the others
    // count for nothing and cost nothing until they are let go and pressed again
    for (const key of [...this.fresh]) if (!this.current.pitchClasses.includes(key % 12)) this.fresh.delete(key);
    return transition ? { verdict: 'correct', chord, transition } : { verdict: 'correct', chord };
  }

  private answerTo(chord: Chord): ExerciseAnswer {
    return { how: this.misses > 0 || this.given ? 'missed' : 'right', full: chordFull(chord), share: this.given ? 0 : 0.5 ** this.misses, quickMs: QUICK_MS.chord };
  }

  /** The change between the pair's chords: its time against the limit, and the bonus paid when it was in time and neither chord's keys were lit (`given`). */
  private finishPair(opened: { chord: Chord; atMs: number }, chord: Chord, atMs: number, progression: ChordProgression, misses: number, given: boolean): ChordTransition {
    const ms = Math.max(0, atMs - opened.atMs);
    const inTime = ms <= progression.limitMs;
    const bonus = inTime && !given && progression.bonus > 0 ? this.pay(`pair:${opened.chord.name}>${chord.name}`, { how: misses > 0 ? 'missed' : 'right', full: progression.bonus, share: 0.5 ** misses, whole: true }) : 0;
    this.xp += bonus;
    this.transition = { ms, inTime, bonus };
    return this.transition;
  }

  /** The chord that follows `first` in its pair: another one of the step when it has one. */
  private partnerOf(first: Chord): Chord {
    const others = this.chords.filter((c) => c !== first);
    const from = others.length > 0 ? others : this.chords;
    const random = Random.derive(this.seed, this.solved, 'pair');
    return this.needs ? this.needs.next(random, from, (c) => itemOfChord(this.content, c)) : random.pick(from);
  }

  private pick(previous: Chord | null): Chord {
    const random = Random.derive(this.seed, this.solved);
    const itemOf = (c: Chord) => itemOfChord(this.content, c);
    const but = (list: readonly Chord[]) => (list.some((c) => c !== previous) ? list.filter((c) => c !== previous) : list);
    const from = but(this.wanted.length > 0 && this.solved % 2 === 0 ? this.wanted : this.chords);
    const back = this.needs?.due((item) => but(this.chords).some((c) => itemOf(c) === item));
    const chord = back ? this.chords.find((c) => itemOf(c) === back)! : this.needs ? this.needs.draw(random, from, itemOf) : random.pick(from);
    if (this.withStaffNote) {
      const pc = random.pick(chord.pitchClasses);
      const midi = STAFF_NOTE_LOW + pc;
      this.note = { midi, spelling: wrongKeySpelling(chord, midi) };
    }
    return chord;
  }
}
