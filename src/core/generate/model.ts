import type { LevelDefinition, Spelling } from '../chart/index';

export type Hand = 'RH' | 'LH';

export interface Meter {
  num: number;
  den: number;
}

/**
 * The meters a generator writes at `level`: its quarter-beat meters only (x/4). AX-3 provisional: the generators count in
 * quarters, so 2/2, 3/8 and the compound meters (d332) are written by hand or imported.
 */
export function generatorMeters(level: LevelDefinition): Meter[] {
  return level.meters.filter((m) => m.den === 4);
}

/** One note or rest of a voice. `midi` null is a rest. `beats` counts quarter notes (0.5 is an eighth). */
export interface Slot {
  midi: number | null;
  beats: number;
  /** How the note is written when not as the key spells it: a chromatic neighbour keeps its letter (F# beside G in C). */
  spelling?: Spelling;
}

/** What one hand plays: a list of bars, each a list of slots that fill the bar exactly. */
export interface DraftVoice {
  hand: Hand;
  bars: Slot[][];
}

/** A generated piece before it is written as ABC and a meta file. */
export interface Draft {
  title: string;
  /** One line for the comment at the top of the ABC file. */
  comment: string;
  meter: Meter;
  bpm: number;
  /** The key signature as fifths (major); the key of C when absent. */
  fifths?: number;
  voices: DraftVoice[];
  /** Bars are 1-based and inclusive, like the meta file. */
  phrases: { name: string; bars: [number, number] }[];
  tags: string[];
}

/** What a generator knows about the piece it is asked for. */
export interface Setup {
  level: LevelDefinition;
  hand: Hand;
  meter: Meter;
  /** Bars wanted, within the level's limits. */
  bars: number;
  /** True when the request named the number of bars; otherwise `bars` is only the generator's usual size. */
  barsGiven: boolean;
  /** The key signature as fifths (major); the key of C when absent. Only the First sight lines read it so far. */
  fifths?: number;
}

/** A generator asks for another attempt with `Rejected`; any other error is a bug or a bad request. */
export class Rejected extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'Rejected';
  }
}

/** A request that cannot be met (unknown level, a hand the level does not use, bars outside the level's limits). */
export class BadRequest extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequest';
  }
}
