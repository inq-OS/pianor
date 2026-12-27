/**
 * The adventure's story as data (ft_1_84): parts of puzzles and waits, in the order their `after` lists give. Written by hand in
 * `content/story/*.story` and read by `parse.ts`. Pure.
 */
import type { Rect, SceneId } from '../contracts';
import type { Spelling } from '../chart';
import type { Skill } from '../progression/skillLevels';

/** The tools of the adventure, each the hand of one trained skill (ft_1_84 rule 3). */
export const TOOLS = { 'lamp': 'reading', 'mallet': 'rhythm', 'rope': 'technique', 'shell': 'ear', 'flags': 'theory', 'tune-book': 'repertoire' } as const satisfies Record<string, Skill>;
export type ToolId = keyof typeof TOOLS;

/** The skill levels at which a tool grows a step. `AX-3 provisional`. */
export const TOOL_LEVELS: readonly number[] = [2, 4, 7];

/** How far `level` of its skill has grown a tool: 0 as it was found, then a step at each of `TOOL_LEVELS`. */
export const toolStep = (level: number): number => TOOL_LEVELS.filter((at) => level >= at).length;

/** What the student reads and plays to solve a puzzle; `pitches` is empty for a rhythm on any key and for a rest, and holds the lowest first. */
export interface PlayedNote {
  /** Quarter notes. */
  readonly beats: number;
  readonly pitches: readonly Spelling[];
  readonly rest: boolean;
  /** The name over a chord, which stands on the staff as its root alone (rule 13). */
  readonly chord?: string;
}
/** What is written bar by bar in the part's file. */
export interface WrittenPlay {
  /** `rhythm`: the lengths alone, on any key. `notes`: from the staff, key by key. `chords`: each from its name and its root. */
  readonly kind: 'rhythm' | 'notes' | 'chords';
  readonly bars: readonly (readonly PlayedNote[])[];
  /** Quarter notes in a bar. */
  readonly beatsPerBar: number;
}
/** A whole piece of the piece book, by its id. */
export interface PiecePlay {
  readonly kind: 'piece';
  readonly piece: string;
}
export type StoryPlay = WrittenPlay | PiecePlay;

/** What each tool can help with. */
export const TOOL_PLAYS: Readonly<Record<ToolId, readonly StoryPlay['kind'][]>> = { lamp: ['rhythm', 'notes'], mallet: ['rhythm'], rope: ['notes'], shell: ['notes'], flags: ['chords'], 'tune-book': ['piece'] };

/** A line said in the scene, in both languages. */
export interface StoryText {
  readonly et: string;
  readonly en: string;
}

interface StoryThing {
  readonly id: string;
  readonly part: string;
  /** Where in which picture, fine pixels. */
  readonly scene: SceneId;
  readonly area: Rect;
  /** The puzzles and waits that come before it: all of them. */
  readonly after: readonly string[];
  /** What is said of it while it stands open. */
  readonly clue: StoryText;
  /** What is said once it is behind the student. */
  readonly done?: StoryText;
  /** The file and the line it begins at, for what the check says. */
  readonly from: string;
}

export interface Puzzle extends StoryThing {
  readonly kind: 'puzzle';
  /** The tool that helps, and the step from which it helps in full; the puzzle can be played without it (rule 2). */
  readonly tool?: { readonly id: ToolId; readonly step: number };
  readonly play: StoryPlay;
}

/** A bottleneck: the story waits here until something is written after it (rule 4). */
export interface Wait extends StoryThing {
  readonly kind: 'wait';
}

export type Thing = Puzzle | Wait;

/** The version of the `.story` format, written as `version` in `[part]`; without it a file is of version 1. */
export const STORY_VERSION = 1;

export interface StoryPart {
  readonly id: string;
  /** The file and the line it begins at. */
  readonly from: string;
  /** The maintainer opened it to students; else only a power user meets it. */
  readonly open: boolean;
  readonly things: readonly Thing[];
}

export interface Story {
  readonly parts: readonly StoryPart[];
}
