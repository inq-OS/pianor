import { AUTOTRAIN_AIDS, AUTOTRAIN_BOUNDS, AUTOTRAIN_ORDERS, AUTOTRAIN_RULES, type AutotrainAid, type AutotrainNumber, type AutotrainSettings } from '../../core/autotrain/rules';
import { backingOn, byEarOn, endingOn, joinedOn, learnNoteLoop, learnPulseHelp, learnPulseLoop, modesOn, pianoKeysOn, rhythmCountOn, rhythmOn, slowOn, steadyOn, suggestOn, tidyCardOn, transposeOn, waitSignOn, type LearnSettings, type Medal } from '../../core/learn/progress';
import { hearFirstOn } from '../../core/learn/hearFirst';
import { conceptFormOn } from '../../core/exchange/concept';
import { COUNTS_FROM } from '../../core/learn/performance';
import { NOTE_LOOP_RULES } from '../../core/learn/noteLoop';
import { PULSE_LOOP_RULES } from '../../core/learn/pulseLoop';
import { PULSE_RULES } from '../../core/learn/pulse';
import { TIDY_RULES } from '../../core/progression/worksets';
import { LAP_BOUNDS, LAP_RULES, lapRulesFor, type LapNumber, type LapSettings } from '../../core/transport/lapStreak';
import { NAV_STAVES } from '../../core/navigation/navStaves';
import { backKey, callKeys, nextKey, withNavKey, type EndKeys, type NavKeys } from '../../core/navigation/pianoNavigation';
import { t } from '../../core/text/strings';

/**
 * The teacher's Learn help page for one player (ft_1_64 rule 10, ft_1_35 rule 18): the aids of Learn's layers, each on or
 * off for the player, and the Tempo layer's numbers over the System config values. Every press changes the draft the page
 * shows; Save keeps it (d286). Pure; `TeacherLearnHelpScene` draws it. An aid on and a blank number are left out of the save
 * (absent reads as on, or as the System config value, d069.3).
 */

/** The aids, a Yes and No line each: a new piece heard once before it is learned, Notes' loop of a missed note, Pulse's, the book's, the room's next piece, the oak spirit's new questions, the stand's trainers on known tunes, the laps of marked bars, the way round the game by the piano's keys, then the Tempo layer's (`AUTOTRAIN_AIDS`). */
export const LEARN_HELP_LINES = ['hearFirst', 'noteLoop', 'pulseClick', 'pulseLoop', 'tidyCard', 'suggest', 'conceptExchange', 'transpose', 'ending', 'modes', 'steady', 'slow', 'joined', 'byEar', 'waitSign', 'rhythm', 'rhythmCount', 'backing', 'lapCount', 'lapSlower', 'pianoKeys', ...AUTOTRAIN_AIDS] as const;
export type LearnHelpLine = (typeof LEARN_HELP_LINES)[number];

/** The Tempo layer's numbers, a stepped line each, in the order of `AUTOTRAIN_RULES`. */
export const TEMPO_NUMBERS = Object.keys(AUTOTRAIN_RULES) as AutotrainNumber[];

const isTempoAid = (line: LearnHelpLine): line is AutotrainAid => (AUTOTRAIN_AIDS as readonly string[]).includes(line);

/** `settings` with the teacher's Tempo map `autotrain`, empty parts left out. */
function withAutotrain(settings: LearnSettings, autotrain: AutotrainSettings): LearnSettings {
  const next: LearnSettings = { ...settings };
  delete next.autotrain;
  const numbers = autotrain.numbers && Object.keys(autotrain.numbers).length > 0 ? autotrain.numbers : undefined;
  const aids = autotrain.aids && Object.keys(autotrain.aids).length > 0 ? autotrain.aids : undefined;
  if (numbers === undefined && aids === undefined) return next;
  return { ...next, autotrain: { ...(numbers ? { numbers } : {}), ...(aids ? { aids } : {}) } };
}

/** `settings` with the teacher's choices for the laps of marked bars, an empty map left out. */
function withLaps(settings: LearnSettings, laps: LapSettings): LearnSettings {
  const next: LearnSettings = { ...settings };
  delete next.laps;
  return Object.keys(laps).length > 0 ? { ...next, laps } : next;
}

/** The numbers of the laps of marked bars (core_03 rule 11), a stepped line each. */
export const LAP_NUMBERS = Object.keys(LAP_RULES) as LapNumber[];

/** The teacher's own value of a lap number for the player, or undefined when blank (the System config value holds). */
export const ownLapNumber = (settings: LearnSettings, key: LapNumber): number | undefined => settings.laps?.[key];

/** The value the line shows: the teacher's own, else the live System config value. */
export const shownLapNumber = (settings: LearnSettings, key: LapNumber): number => lapRulesFor(settings)[key];

/** Whether a step of `by` keeps the number within its bounds. */
export function canStepLapNumber(settings: LearnSettings, key: LapNumber, by: number): boolean {
  const value = shownLapNumber(settings, key) + by;
  return value >= LAP_BOUNDS[key].min && value <= LAP_BOUNDS[key].max;
}

/** The number `key` set `by` from the value shown; unchanged when that leaves its bounds. */
export function stepLapNumber(settings: LearnSettings, key: LapNumber, by: number): LearnSettings {
  return canStepLapNumber(settings, key, by) ? withLaps(settings, { ...settings.laps, [key]: shownLapNumber(settings, key) + by }) : settings;
}

/** The number `key` back to blank: the System config value holds again. */
export function clearLapNumber(settings: LearnSettings, key: LapNumber): LearnSettings {
  const laps = { ...settings.laps };
  delete laps[key];
  return withLaps(settings, laps);
}

/** Whether the aid of `line` is on in `settings`. */
export function helpOn(settings: LearnSettings, line: LearnHelpLine): boolean {
  if (isTempoAid(line)) return settings.autotrain?.aids?.[line] !== false;
  switch (line) {
    case 'hearFirst':
      return hearFirstOn(settings);
    case 'noteLoop':
      return learnNoteLoop(settings);
    case 'pulseClick':
      return learnPulseHelp(settings);
    case 'pulseLoop':
      return learnPulseLoop(settings);
    case 'tidyCard':
      return tidyCardOn(settings);
    case 'suggest':
      return suggestOn(settings);
    case 'conceptExchange':
      return conceptFormOn(settings.conceptExchange);
    case 'transpose':
      return transposeOn(settings);
    case 'ending':
      return endingOn(settings);
    case 'modes':
      return modesOn(settings);
    case 'steady':
      return steadyOn(settings);
    case 'slow':
      return slowOn(settings);
    case 'joined':
      return joinedOn(settings);
    case 'byEar':
      return byEarOn(settings);
    case 'waitSign':
      return waitSignOn(settings);
    case 'rhythm':
      return rhythmOn(settings);
    case 'rhythmCount':
      return rhythmCountOn(settings);
    case 'backing':
      return backingOn(settings);
    case 'lapCount':
      return lapRulesFor(settings).count;
    case 'lapSlower':
      return lapRulesFor(settings).slower;
    case 'pianoKeys':
      return pianoKeysOn(settings);
  }
}

/** The aid of `line` on or off; its default (on, or the System config's value for `conceptExchange`) leaves it out of the save. */
export function setLearnHelp(settings: LearnSettings, line: LearnHelpLine, on: boolean): LearnSettings {
  if (isTempoAid(line)) {
    const aids = { ...settings.autotrain?.aids };
    delete aids[line];
    return withAutotrain(settings, { ...settings.autotrain, aids: on ? aids : { ...aids, [line]: false } });
  }
  switch (line) {
    case 'pulseClick': {
      const next: LearnSettings = { ...settings };
      delete next.pulseHelp;
      return on ? next : { ...next, pulseHelp: false };
    }
    case 'conceptExchange': {
      const next: LearnSettings = { ...settings };
      delete next.conceptExchange;
      return on === conceptFormOn(undefined) ? next : { ...next, conceptExchange: on };
    }
    case 'hearFirst':
    case 'noteLoop':
    case 'pulseLoop':
    case 'tidyCard':
    case 'suggest':
    case 'transpose':
    case 'ending':
    case 'modes':
    case 'steady':
    case 'slow':
    case 'joined':
    case 'byEar':
    case 'waitSign':
    case 'rhythm':
    case 'rhythmCount':
    case 'pianoKeys':
    case 'backing': {
      const next: LearnSettings = { ...settings };
      delete next[line];
      return on ? next : { ...next, [line]: false };
    }
    case 'lapCount':
    case 'lapSlower': {
      const key = line === 'lapCount' ? 'count' : 'slower';
      const laps = { ...settings.laps };
      delete laps[key];
      return withLaps(settings, on ? laps : { ...laps, [key]: false });
    }
  }
}

/**
 * The teacher's lowest medal that counts for the player's Performance runs (ft_1_67 rule 5): the student's own choice (null),
 * or gold, silver or bronze, which then holds over it and greys the student's control.
 */
export const TEACHER_COUNTS: readonly (Medal | null)[] = [null, ...COUNTS_FROM];

/** The teacher's lowest counting medal in `settings`; null leaves it to the student. */
export function teacherCountsOf(settings: LearnSettings): Medal | null {
  return settings.teacherCounts ?? null;
}

/** The teacher's lowest counting medal set, or left to the student (null: left out of the save). */
export function setTeacherCounts(settings: LearnSettings, medal: Medal | null): LearnSettings {
  const next: LearnSettings = { ...settings };
  delete next.teacherCounts;
  return medal === null ? next : { ...next, teacherCounts: medal };
}

/** On how many staves the notes of the piano navigation stand (ft_1_90 rule 19): as the student reads them (null), or the first so many. */
export const PIANO_STAVES: readonly (number | null)[] = [null, ...NAV_STAVES.map((_, i) => i + 1)];
export const pianoStavesOf = (settings: LearnSettings): number | null => settings.pianoStaves ?? null;

/** The number of staves set, or left to grow (null: left out of the save). */
export function setPianoStaves(settings: LearnSettings, staves: number | null): LearnSettings {
  const next: LearnSettings = { ...settings };
  delete next.pianoStaves;
  return staves === null ? next : { ...next, pianoStaves: staves };
}

/** What keys of the player's own can do (ft_1_90 rule 22), a line each: call the notes up, go back, turn to the next notes. */
export const NAV_KEY_LINES = ['call', 'back', 'next'] as const satisfies readonly (keyof NavKeys)[];
export type NavKeyLine = (typeof NAV_KEY_LINES)[number];

/** The keys that do it now, on the piano `range`. */
export function navKeysOf(settings: LearnSettings, key: NavKeyLine, range: EndKeys): number[] {
  const ends = { ...range, own: settings.navKeys };
  return key === 'call' ? callKeys(ends) : [key === 'back' ? backKey(ends) : nextKey(ends)];
}

const withKeys = (settings: LearnSettings, own: NavKeys): LearnSettings => {
  const next: LearnSettings = { ...settings };
  delete next.navKeys;
  return Object.values(own).some((v) => v !== undefined) ? { ...next, navKeys: { ...(own.call ? { call: [...own.call] } : {}), ...(own.back === undefined ? {} : { back: own.back }), ...(own.next === undefined ? {} : { next: own.next }) } } : next;
};

/** `pressed` made the keys of this line; null when they cannot be. */
export function setNavKeys(settings: LearnSettings, key: NavKeyLine, range: EndKeys, pressed: readonly number[]): LearnSettings | null {
  const own = withNavKey({ ...range, own: settings.navKeys }, key, pressed);
  return own && withKeys(settings, own);
}

/** The standard keys of this line again. */
export const clearNavKeys = (settings: LearnSettings, key: NavKeyLine, range: EndKeys): LearnSettings =>
  setNavKeys(settings, key, range, navKeysOf({ ...settings, navKeys: undefined }, key, range)) ?? settings;

/** The teacher's own value of a Tempo number for the player, or undefined when blank (the System config value holds). */
export function ownTempoNumber(settings: LearnSettings, key: AutotrainNumber): number | undefined {
  return settings.autotrain?.numbers?.[key];
}

/** The value the line shows: the teacher's own, else the live System config value (read at each call, never copied). */
export function shownTempoNumber(settings: LearnSettings, key: AutotrainNumber): number {
  return ownTempoNumber(settings, key) ?? AUTOTRAIN_RULES[key];
}

/** `value` on its tunable's grid: a whole number, or a share kept to its step's decimals. */
const onGrid = (key: AutotrainNumber, value: number): number => {
  const { unit, step } = AUTOTRAIN_BOUNDS[key];
  if (unit !== 'share') return Math.round(value);
  return Math.round(Math.round(value / step) * step * 10000) / 10000;
};

/** The number `key` one step (`by` -1 or 1) from the value shown, or null when that leaves its bounds or breaks an order (rule 20). */
function stepped(settings: LearnSettings, key: AutotrainNumber, by: number): number | null {
  const { min, max, step } = AUTOTRAIN_BOUNDS[key];
  const value = onGrid(key, shownTempoNumber(settings, key) + by * step);
  if (value < min - 1e-9 || value > max + 1e-9) return null;
  for (const order of AUTOTRAIN_ORDERS) {
    const i = order.indexOf(key);
    if (i < 0) continue;
    const below = order[i - 1], above = order[i + 1];
    if (below !== undefined && !(value > shownTempoNumber(settings, below))) return null;
    if (above !== undefined && !(value < shownTempoNumber(settings, above))) return null;
  }
  return value;
}

/** Whether a step of `by` is allowed: it keeps the number within its tunable's bounds and the orders. */
export const canStepTempoNumber = (settings: LearnSettings, key: AutotrainNumber, by: number): boolean => stepped(settings, key, by) !== null;

/** The number `key` set one step (`by`) from the value shown, kept within its bounds; unchanged when it cannot move. */
export function stepTempoNumber(settings: LearnSettings, key: AutotrainNumber, by: number): LearnSettings {
  const value = stepped(settings, key, by);
  if (value === null) return settings;
  return withAutotrain(settings, { ...settings.autotrain, numbers: { ...settings.autotrain?.numbers, [key]: value } });
}

/** The number `key` back to blank: the System config value holds again. */
export function clearTempoNumber(settings: LearnSettings, key: AutotrainNumber): LearnSettings {
  const numbers = { ...settings.autotrain?.numbers };
  delete numbers[key];
  return withAutotrain(settings, { ...settings.autotrain, numbers });
}

/** A Tempo number as the page writes it: a share or a step in percent, a count as it is. */
export function tempoNumberText(key: AutotrainNumber, value: number): string {
  const { unit } = AUTOTRAIN_BOUNDS[key];
  if (unit === 'share') return `${Math.round(value * 100)}%`;
  return unit === 'percent' ? `${value}%` : String(value);
}

/** The unit a count is written with, as the string key of its words, or null for a share or a percent (which carry their %). */
const COUNT_UNIT: Partial<Record<AutotrainNumber, 'laps' | 'bars' | 'passes'>> = {
  fixLaps: 'laps', fixWaitAfter: 'laps', lapsMax: 'laps', struggleBars: 'bars', holdPasses: 'passes', plateauPasses: 'passes',
};

/** A Tempo number with its unit as the page shows it: 6%, 2 laps, 3 passes. */
export function tempoNumberShown(key: AutotrainNumber, value: number): string {
  const unit = COUNT_UNIT[key];
  return unit === undefined ? tempoNumberText(key, value) : t(`teacher.learnHelp.unit.${unit}`, { n: value });
}

/** Whether the aid of `line` has been changed from its default (on, or the System config's value for `conceptExchange`). */
export const helpChanged = (settings: LearnSettings, line: LearnHelpLine): boolean => helpOn(settings, line) !== (line === 'conceptExchange' ? conceptFormOn(undefined) : true);

/** Whether the draft differs from the saved settings in anything the page sets. */
export function learnHelpChanged(saved: LearnSettings, draft: LearnSettings): boolean {
  return LEARN_HELP_LINES.some((line) => helpOn(saved, line) !== helpOn(draft, line))
    || TEMPO_NUMBERS.some((key) => ownTempoNumber(saved, key) !== ownTempoNumber(draft, key))
    || LAP_NUMBERS.some((key) => ownLapNumber(saved, key) !== ownLapNumber(draft, key))
    || teacherCountsOf(saved) !== teacherCountsOf(draft)
    || pianoStavesOf(saved) !== pianoStavesOf(draft)
    || NAV_KEY_LINES.some((key) => String(saved.navKeys?.[key]) !== String(draft.navKeys?.[key]));
}

/** What the aid of `line` does, under its line: its numbers read from the rules at call time (System config can change them); none for the Tempo aids, whose names say it. */
export function learnHelpNote(line: LearnHelpLine): string | null {
  if (isTempoAid(line)) return null;
  switch (line) {
    case 'hearFirst':
      return t('teacher.learnHelp.note.hearFirst');
    case 'noteLoop':
      return t('teacher.learnHelp.note.noteLoop', { n: NOTE_LOOP_RULES.after, clean: NOTE_LOOP_RULES.clean, most: NOTE_LOOP_RULES.most, bar: NOTE_LOOP_RULES.barAfter, long: NOTE_LOOP_RULES.barAfterLong });
    case 'pulseClick':
      return t('teacher.learnHelp.note.pulseClick', { n: PULSE_RULES.helpAfter });
    case 'pulseLoop':
      return t('teacher.learnHelp.note.pulseLoop', { n: PULSE_LOOP_RULES.after, most: PULSE_LOOP_RULES.most });
    case 'tidyCard':
      return t('teacher.learnHelp.note.tidyCard', { n: TIDY_RULES.overPieces });
    case 'suggest':
      return t('teacher.learnHelp.note.suggest');
    case 'conceptExchange':
      return t('teacher.learnHelp.note.conceptExchange');
    case 'transpose':
      return t('teacher.learnHelp.note.transpose');
    case 'ending':
      return t('teacher.learnHelp.note.ending');
    case 'modes':
      return t('teacher.learnHelp.note.modes');
    case 'steady':
      return t('teacher.learnHelp.note.steady');
    case 'slow':
      return t('teacher.learnHelp.note.slow');
    case 'joined':
      return t('teacher.learnHelp.note.joined');
    case 'byEar':
      return t('teacher.learnHelp.note.byEar');
    case 'waitSign':
      return t('teacher.learnHelp.note.waitSign');
    case 'rhythm':
      return t('teacher.learnHelp.note.rhythm');
    case 'rhythmCount':
      return t('teacher.learnHelp.note.rhythmCount');
    case 'backing':
      return t('teacher.learnHelp.note.backing');
    case 'lapCount':
      return t('teacher.learnHelp.note.lapCount');
    case 'lapSlower':
      return t('teacher.learnHelp.note.lapSlower');
    case 'pianoKeys':
      return t('teacher.learnHelp.note.pianoKeys');
  }
}

/** A line of the page: an aid's Yes and No, a Tempo number's steps, a lap number's steps, Performance's lowest counting medal (ft_1_67 rule 5), the staves of the piano navigation, or one of its keys (ft_1_90 rule 22). */
export type LearnHelpEntry = { readonly aid: LearnHelpLine } | { readonly number: AutotrainNumber } | { readonly lap: LapNumber } | { readonly counts: true } | { readonly staves: true } | { readonly key: NavKeyLine };

/** The page's parts, each starting a page of its own: the new piece heard first and Notes' aid, Pulse's aids, Performance's lowest counting medal (apart, so each page has room to say what its lines do), the book's and the oak spirit's aids, the stand's exercises on what a tune's notes are, those on how they are played, the rhythm trainer with its numbers and the note trainer's next goal, the band, the laps of marked bars, the way round the game by the piano's keys, those keys themselves, the Tempo layer's aids, its numbers. */
export const LEARN_HELP_PARTS = ['notes', 'learn', 'counts', 'book', 'stand', 'playing', 'rhythm', 'band', 'laps', 'piano', 'keys', 'tempo', 'numbers'] as const;
export type LearnHelpPart = (typeof LEARN_HELP_PARTS)[number];

/**
 * The page's pages for `rows` ruled lines a page: each part from a new page, a part longer than `rows` cut evenly over as
 * few pages as it takes. Pure, so the scene only draws them.
 */
export function learnHelpPages(rows: number): { part: LearnHelpPart; entries: LearnHelpEntry[] }[] {
  const per = Math.max(1, Math.floor(rows));
  const parts: Record<LearnHelpPart, LearnHelpEntry[]> = {
    notes: (['hearFirst', 'noteLoop'] as const).map((aid) => ({ aid })),
    learn: [{ aid: 'pulseClick' }, { aid: 'pulseLoop' }],
    counts: [{ counts: true }],
    book: (['tidyCard', 'suggest', 'conceptExchange'] as const).map((aid) => ({ aid })),
    stand: (['transpose', 'ending', 'modes', 'byEar'] as const).map((aid) => ({ aid })),
    playing: (['steady', 'slow', 'joined'] as const).map((aid) => ({ aid })),
    rhythm: (['rhythm', 'rhythmCount', 'waitSign'] as const).map((aid) => ({ aid })),
    band: [{ aid: 'backing' }],
    laps: [{ aid: 'lapCount' }, { lap: 'inRow' }, { aid: 'lapSlower' }, { lap: 'slowerAfter' }],
    piano: [{ aid: 'pianoKeys' }, { staves: true }],
    keys: NAV_KEY_LINES.map((key) => ({ key })),
    tempo: AUTOTRAIN_AIDS.map((aid) => ({ aid })),
    numbers: TEMPO_NUMBERS.map((number) => ({ number })),
  };
  return LEARN_HELP_PARTS.flatMap((part) => {
    const entries = parts[part];
    // a long part is cut evenly, so each of its pages keeps room under its lines for the part's note
    const size = Math.ceil(entries.length / Math.ceil(entries.length / per));
    return Array.from({ length: Math.ceil(entries.length / size) }, (_, i) => ({ part, entries: entries.slice(i * size, (i + 1) * size) }));
  });
}
