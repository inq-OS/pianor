import { isStringKey, strings, t, type StringKey } from '../text/strings';
import { stringsEt } from '../text/strings.et';
import { HELP_LEADS, HELP_SIGNS, HELP_TOPICS, type HelpMark, type HelpTopic } from './topics';

/**
 * Help on every screen (ft_1_97): everything that can be pressed is lit, and a press on it says what it does; a card says what the
 * screen is for, what to do and how it ends. Which screens there are is `topics.ts`, the words are `core/text/help.ts`; the
 * words of a topic are found by its name, so a topic without them fails a test and never a player.
 */
export const HELP_RULES = {
  /** The "?" beside the gear shows; F1 opens the help either way. */
  sign: 1,
  /** The "?" pulses on the first visits to a screen whose help the player has not opened. `AX-3 provisional:` */
  pulseVisits: 2,
};

/** The three things a card says, in their order. */
export const HELP_ROWS = ['what', 'do', 'end'] as const;
export type HelpRow = (typeof HELP_ROWS)[number];

/** One thing a screen's help points at: its name, and the buttons and pictures it is found by (none: the screen says where it is). */
export interface HelpPart {
  readonly id: string;
  readonly marks: readonly HelpMark[];
}

const text = (key: string): StringKey => {
  if (!isStringKey(key)) throw new Error(`no text ${key}`);
  return key;
};

export const helpTitleKey = (topic: HelpTopic): StringKey => text(`help.${topic}.title`);
export const helpRowKey = (topic: HelpTopic, row: HelpRow): StringKey => text(`help.${topic}.${row}`);
export const helpPartKey = (topic: HelpTopic, part: string): StringKey => HELP_SIGNS[part] ?? text(`help.${topic}.at.${part}`);

/** What the help says of a thing: its line and, where it opens a screen of its own, what to do there and, for one that is played, how that ends. */
export function helpPartKeys(topic: HelpTopic, part: string): readonly StringKey[] {
  const leads: Readonly<Record<string, HelpTopic | undefined>> = HELP_LEADS[topic] ?? {}, to = leads[part];
  // the room's things are places to go to, not rounds with an end
  const rows = topic === 'room' ? (['do'] as const) : (['do', 'end'] as const);
  return [helpPartKey(topic, part), ...(to ? rows.map((row) => helpRowKey(to, row)) : [])];
}

/** The things `topic` points at, in the order they are shown. */
export function helpParts(topic: HelpTopic): readonly HelpPart[] {
  const parts: Readonly<Record<string, HelpMark | readonly HelpMark[] | null>> = HELP_TOPICS[topic];
  return Object.entries(parts).map(([id, mark]) => ({ id, marks: mark === null ? [] : typeof mark === 'string' ? [mark] : mark }));
}

/** Whether a button's words `label` are the text of `key` in either language, whatever stands in its `{places}`, in small letters or capitals. */
export function isLabelOf(label: string, key: StringKey): boolean {
  const shown = label.toLowerCase();
  return [strings[key], stringsEt[key], t(key)].some((words) => {
    const said = words.toLowerCase();
    return shown === said || (said.includes('{') && pattern(said).test(shown));
  });
}

function pattern(words: string): RegExp {
  return new RegExp(`^${words.split(/\{[^{}]*\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'u');
}
