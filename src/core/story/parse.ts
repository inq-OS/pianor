/**
 * Reads a `.story` file (ft_1_84 rule 5): sections in square brackets with `key = value` lines, `#` begins a remark. Every
 * mistake is told with its line, all of them at once, so a file is mended in one go. The guide is docs/authoring/au12-story.md. Pure.
 */
import { idSchema, type Rect } from '../contracts';
import { parseNoteName, PIECE_HIGH, PIECE_LOW, spellingToMidi, type Spelling } from '../chart';
import { STORY_VERSION, TOOL_LEVELS, TOOLS, type PlayedNote, type Puzzle, type Story, type StoryPart, type StoryPlay, type StoryText, type Thing, type ToolId, type Wait } from './model.ts';

export interface StoryIssue {
  /** File and line, `part-1.story:12`. */
  readonly at: string;
  readonly message: string;
}

const KINDS = ['part', 'puzzle', 'wait'] as const;
type Kind = (typeof KINDS)[number];
const KEYS: Readonly<Record<Kind, readonly string[]>> = {
  part: ['version', 'open'],
  puzzle: ['at', 'after', 'tool', 'meter', 'play', 'clue.et', 'clue.en', 'done.et', 'done.en'],
  wait: ['at', 'after', 'clue.et', 'clue.en', 'done.et', 'done.en'],
};
const BEATS: readonly number[] = [0.5, 1, 1.5, 2, 3, 4];
/** Two taps have one gap and nothing to hold it against. */
const LEAST_TAPS = 3;
/** Quarter notes in a bar, by the meter as written. */
const METERS: Readonly<Record<string, number>> = { '2/4': 2, '3/4': 3, '4/4': 4 };

interface Section {
  readonly kind: Kind;
  readonly id: string;
  readonly line: number;
  readonly values: Map<string, { readonly value: string; readonly line: number }>;
}

/** The files of `content/story/` (name and text) as one story, in the order of their names. */
export function parseStory(files: readonly (readonly [name: string, text: string])[]): { story: Story; issues: StoryIssue[] } {
  const read = [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, text]) => parseStoryPart(text, name));
  return { story: { parts: read.flatMap(({ part }) => part ?? []) }, issues: read.flatMap(({ issues }) => issues) };
}

/** One file as a part of the story, and what is wrong in it; a thing with a mistake is left out. */
export function parseStoryPart(text: string, file: string): { part: StoryPart | null; issues: StoryIssue[] } {
  const issues: StoryIssue[] = [];
  const wrong = (line: number, message: string): null => {
    issues.push({ at: `${file}:${line}`, message });
    return null;
  };
  const sections = sectionsOf(text, wrong);
  const [head, ...rest] = sections;
  if (head?.kind !== 'part') {
    wrong(head?.line ?? 1, 'the file begins with [part <name>]');
    return { part: null, issues };
  }
  const open = head.values.get('open');
  if (open && open.value !== 'yes' && open.value !== 'no') wrong(open.line, `open is yes or no, not "${open.value}"`);
  const version = head.values.get('version');
  if (version && version.value !== String(STORY_VERSION)) wrong(version.line, `the version is ${STORY_VERSION}, not "${version.value}"`);
  const things = rest.flatMap((section): Thing[] => {
    if (section.kind === 'part') {
      wrong(section.line, 'a file holds one part; a second one goes in a file of its own');
      return [];
    }
    const thing = thingOf(section, head.id, file, wrong);
    return thing ? [thing] : [];
  });
  return { part: { id: head.id, from: `${file}:${head.line}`, open: open?.value === 'yes', things }, issues };
}

type Wrong = (line: number, message: string) => null;

function sectionsOf(text: string, wrong: Wrong): Section[] {
  const sections: Section[] = [];
  let at: Section | null = null, headed = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    // a remark begins at the line's start or after a space, so the sharp of `F#4` is none
    const line = raw.replace(/(^|\s)#.*$/, '').trim(), number = i + 1;
    if (line === '') return;
    const head = /^\[\s*(\S+)\s+(\S+)\s*\]$/.exec(line);
    if (head) {
      const kind = KINDS.find((k) => k === head[1]);
      at = null;
      headed = true;
      if (!kind) wrong(number, `[${head[1]} ...] is none of ${KINDS.map((k) => `[${k}]`).join(', ')}`);
      else if (!idSchema.safeParse(head[2]).success) wrong(number, `the name "${head[2]}" is small letters, digits and single dashes only`);
      else sections.push(at = { kind, id: head[2]!, line: number, values: new Map() });
      return;
    }
    if (line.startsWith('[')) {
      // the lines under a broken heading are its own, not the section's before it
      at = null;
      headed = true;
      wrong(number, `"${line}" is no heading; it is [kind name]`);
      return;
    }
    const pair = /^([^=\s]+)\s*=\s*(.*)$/.exec(line);
    if (!pair) wrong(number, `"${line}" is neither [kind name] nor key = value`);
    else if (at) {
      const key = pair[1]!, value = pair[2]!;
      if (!KEYS[at.kind].includes(key)) wrong(number, `a ${at.kind} has no "${key}"; it has ${KEYS[at.kind].join(', ')}`);
      else if (at.values.has(key)) wrong(number, `"${key}" stands twice in [${at.kind} ${at.id}]`);
      else if (value === '') wrong(number, `"${key}" is empty`);
      else at.values.set(key, { value, line: number });
    } else if (!headed) wrong(number, 'the file begins with [part <name>]');
  });
  return sections;
}

function thingOf(section: Section, part: string, file: string, wrong: Wrong): Thing | null {
  const { kind, id, line, values } = section, name = `[${kind} ${id}]`;
  const needed = (key: string) => values.get(key) ?? wrong(line, `${name} has no "${key}"`);
  const at = needed('at'), place = at && placeOf(at.value, at.line, wrong);
  const clue = textOf(section, 'clue', wrong) ?? (values.has('clue.et') || values.has('clue.en') ? null : wrong(line, `${name} has no "clue.et" and "clue.en"`));
  const done = textOf(section, 'done', wrong);
  const base = { id, part, after: values.get('after')?.value.split(/[\s,]+/).filter(Boolean) ?? [], from: `${file}:${line}`, ...(done ? { done } : {}) };
  if (kind === 'wait') return place && clue ? { kind, ...base, ...place, clue } satisfies Wait : null;
  const written = needed('play'), meter = values.get('meter');
  const beats = METERS[meter?.value ?? '4/4'] ?? wrong(meter!.line, `the meter is one of ${Object.keys(METERS).join(', ')}`);
  const play = written && beats !== null ? playOf(written.value, beats, written.line, wrong) : null;
  const helped = values.get('tool'), tool = helped ? toolOf(helped.value, helped.line, wrong) : undefined;
  if (tool?.id === 'mallet' && play?.kind === 'notes') return wrong(helped!.line, 'the mallet helps with a rhythm, not with notes');
  if (tool?.id === 'shell' && play?.kind === 'rhythm') return wrong(helped!.line, 'the shell helps with notes, not with a rhythm');
  return place && clue && play && tool !== null ? { kind: 'puzzle', ...base, ...place, clue, play, ...(tool ? { tool } : {}) } satisfies Puzzle : null;
}

/** `plaza 188 214 40 30`: the scene, then x, y, width and height in its picture. */
function placeOf(value: string, line: number, wrong: Wrong): { scene: string; area: Rect } | null {
  const [scene, ...box] = value.split(/\s+/), [x, y, w, h] = box.map(Number);
  if (box.length !== 4 || ![x, y, w, h].every((n) => Number.isInteger(n) && n! >= 0) || w === 0 || h === 0) return wrong(line, 'at = <scene> <x> <y> <width> <height>, whole pixels of the picture');
  return { scene: scene!, area: { x: x!, y: y!, w: w!, h: h! } };
}

/** Both languages, or neither. */
function textOf(section: Section, key: string, wrong: Wrong): StoryText | null {
  const et = section.values.get(`${key}.et`), en = section.values.get(`${key}.en`);
  if (!et && !en) return null;
  if (!et || !en) return wrong((et ?? en)!.line, `"${key}" is missing in ${et ? `English (${key}.en)` : `Estonian (${key}.et)`}`);
  return { et: et.value, en: en.value };
}

/** `lamp 1`: the tool, and the step from which it helps in full. */
function toolOf(value: string, line: number, wrong: Wrong): { id: ToolId; step: number } | null {
  const [id, step = '1', ...more] = value.split(/\s+/);
  if (!Object.hasOwn(TOOLS, id!)) return wrong(line, `the tool "${id}" is none of ${Object.keys(TOOLS).join(', ')}`);
  if (more.length > 0 || !/^\d$/.test(step) || Number(step) < 1 || Number(step) > TOOL_LEVELS.length) return wrong(line, `tool = <tool> <step>, the step from 1 to ${TOOL_LEVELS.length}`);
  return { id: id as ToolId, step: Number(step) };
}

/** `rhythm 1 1 2 | 1 1 r1 1` or `notes C4 D4 E4:2 | F#4 G4 r1 C5`: bars between strokes, lengths in quarter notes, `r` a rest. */
function playOf(value: string, beatsPerBar: number, line: number, wrong: Wrong): StoryPlay | null {
  const kind = (['rhythm', 'notes'] as const).find((k) => value.startsWith(`${k} `));
  if (!kind) return wrong(line, 'play begins with rhythm or notes');
  const bars: PlayedNote[][] = [];
  for (const [i, bar] of value.slice(kind.length).split('|').entries()) {
    const notes: PlayedNote[] = [];
    for (const word of bar.trim().split(/\s+/).filter(Boolean)) {
      const note = noteOf(word, kind);
      if (!note) return wrong(line, kind === 'rhythm' ? `"${word}" is no length: ${BEATS.join(', ')}, or r and a length for a rest` : `"${word}" is no note: C4, F#4 or Bb3, then :2 for its length, or r1 for a rest`);
      if (note.pitch && !onKeys(note.pitch)) return wrong(line, `"${word}" is not on the keyboard, which goes from C2 to C7`);
      notes.push(note);
    }
    const sum = notes.reduce((total, n) => total + n.beats, 0);
    if (sum !== beatsPerBar) return wrong(line, `bar ${i + 1} holds ${sum} quarter notes, not ${beatsPerBar}`);
    bars.push(notes);
  }
  const sounds = bars.flat().filter((n) => !n.rest).length;
  if (kind === 'rhythm' && sounds < LEAST_TAPS) return wrong(line, `a rhythm has at least ${LEAST_TAPS} notes: between fewer no length can be told from another`);
  if (sounds === 0) return wrong(line, 'there is nothing to play');
  return { kind, bars, beatsPerBar };
}

function noteOf(word: string, kind: StoryPlay['kind']): PlayedNote | null {
  const rest = /^r([\d.]+)$/.exec(word);
  if (rest) return lengthOf(rest[1]!, null, true);
  if (kind === 'rhythm') return lengthOf(word, null, false);
  const note = /^([A-G](?:#|b)?\d)(?::([\d.]+))?$/.exec(word);
  return note && lengthOf(note[2] ?? '1', parseNoteName(note[1]!), false);
}

const onKeys = (pitch: Spelling): boolean => {
  const midi = spellingToMidi(pitch);
  return midi >= PIECE_LOW && midi <= PIECE_HIGH;
};

const lengthOf = (written: string, pitch: PlayedNote['pitch'], rest: boolean): PlayedNote | null => {
  const beats = Number(written);
  return BEATS.includes(beats) ? { beats, pitch, rest } : null;
};
