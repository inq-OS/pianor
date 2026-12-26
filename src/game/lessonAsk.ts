import { itemsSchema, type Lesson, type LessonItem, type LessonItems } from '../core/lessons/lesson';
import { CADENCES, NUMERALS, type CadenceKind, type ScaleKind } from '../core/lessons/parts';
import { MARK } from '../core/text/marks';
import { t, type StringKey } from '../core/text/strings';
import type { RecallCard } from '../core/recall/cards';
import type { Chart } from '../core/chart/schema';
import { playedMark } from '../core/layout/playedMark';
import type { StaffLayout } from '../core/layout/staff';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { LESSONS } from './lessonContent';
import { doneHeads } from '../core/lessons/phrase';
import { startsShown, strikeLeft, struckPlaces } from '../core/lessons/strikes';
import { awaitsShown } from '../core/lessons/run';
import type { Bitmap } from './ui/pixel/bitmap';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type { StaffView } from './ui/staff/StaffView';

/** How far an answer is played, and the places in it where a wrong key came first. */
type Played = { played: number; slipped?: readonly number[] };
type Asked = Pick<LessonItem, 'shown' | 'answer' | 'chords' | 'heard'> & Played;

/** How many keys are still to strike at once: a "?" each in the answer's box. */
export const keysWaiting = (item: Asked): number => strikeLeft(item.answer.length, item.chords, item.played).length;

/** Which finger numbers the staff shows: every one the lesson wrote. */
export const LESSON_FINGERS = { fingers: true, chordFingers: true } as const;

/** A cadence's two chords, "V→I". */
export const cadenceSign = (cadence: CadenceKind): string => CADENCES[cadence].map((numeral) => NUMERALS[numeral]).join(MARK.to);

/** The icon of what is asked, where it is no single step: a scale or a place in one, notes read from the staff, a chord, a bar tapped with the click. */
const ASK_ICONS: Readonly<Partial<Record<LessonItems['kind'], keyof typeof TOOL_ICONS>>> = {
  majorScale: 'scale', minorScale: 'scale', scale: 'scale', place: 'scale', parallel: 'scale', signature: 'scale', resolve: 'scale', read: 'staff', dynamics: 'staff', tempos: 'staff', find: 'staff',
  triad: 'triad', seventh: 'triad', numeral: 'triad', cadence: 'triad', progression: 'triad', pattern: 'triad', figured: 'triad', slash: 'triad', blues: 'triad', tone: 'staff', staffPlace: 'staff', symbol: 'triad', harmony: 'staff', secondary: 'triad', nearest: 'triad', rhythm: 'click',
};

/** A scale's name on its first note, "D Dorian". */
export const scaleName = (scale: ScaleKind, key: string): string => t(`lessons.scale.${scale}`, { key });

/** The name of what is asked and what helps after it; the thumb's keys are helped by all the fingers up to them, after the key alone. */
function namedLine({ named, sign = '', number = 0, helped: help }: Pick<LessonItem, 'sign' | 'helped' | 'named' | 'number'>, helped: boolean): string {
  if (named === 'scaleThumbs' || named === 'arpeggioThumbs') return helped && help ? `${sign}: ${help}` : t(`lessons.named.${named}`, { key: sign });
  return `${t(`lessons.named.${named!}`, { key: sign, number })}${helped && help ? ` ${help}` : ''}`;
}

/**
 * What an asked item's line says (d312), the same in a lesson, a test and on Kiur's shoulder: the item's own sign ("5▲", a cadence's key and name, a scale's or a figure's name) or
 * else the step's mark (none when the staff says it all), after the icon of what is asked when it is no single step: a scale, a chord, a bar tapped with the click, a hand, notes read from the staff, or played with the eyes off it; `helped`, a cadence's chords after its name, or the sign with its answer filled in.
 */
export function askLine(kind: LessonItems['kind'] | null, line: string, item: Pick<LessonItem, 'sign' | 'helped' | 'hand' | 'cadence' | 'scale' | 'named' | 'number' | 'memory' | 'unseen'> | undefined, helped = false): (string | Bitmap)[] {
  const icon = kind === 'heard' || item?.unseen ? [ICONS.ear] : item?.memory ? [TOOL_ICONS.staff, TOOL_ICONS.eyeShut] : kind !== null && ASK_ICONS[kind] ? [TOOL_ICONS[ASK_ICONS[kind]]] : item?.hand ? [item.hand === 'L' ? TOOL_ICONS.handLeft : TOOL_ICONS.handRight] : [];
  const said = item?.named ? namedLine(item, helped) : item?.scale ? `${scaleName(item.scale, item.sign!)}${!helped ? MARK.up : item.helped ? ` ${item.helped}` : ''}` : item?.cadence ? `${item.sign} ${t(`lessons.cadence.${item.cadence}`)}${helped ? ` ${cadenceSign(item.cadence)}` : ''}` : (helped ? item?.helped : undefined) ?? item?.sign ?? line;
  return said === '' ? icon : [...icon, said];
}

/** The mark of a step card no lesson words: "½▼". */
const stepSign = ({ semitones, direction }: { semitones: number; direction: string }): string => `${semitones === 1 ? MARK.half : MARK.whole}${direction === 'up' ? MARK.up : MARK.down}`;

/** The lesson a recall card is of: its own, or on a teacher's card the one that asks the same. */
export function lessonOfCard(card: Pick<RecallCard, 'id' | 'ask'>): Lesson | undefined {
  const asked = JSON.stringify(itemsSchema.parse({ ...card.ask.args, kind: card.ask.generator }));
  return LESSONS.find((l) => `${l.id}#check` === card.id) ?? LESSONS.find((l) => JSON.stringify(l.check.items) === asked);
}

/** What a recall card's line says (ft_1_46): its lesson's check line, and on a teacher's card the same for what it asks, so no card stands with only a "?". */
export function cardLine(card: Pick<RecallCard, 'id' | 'ask'>, item: LessonItem): (string | Bitmap)[] {
  const items = itemsSchema.parse({ ...card.ask.args, kind: card.ask.generator }), lesson = lessonOfCard(card);
  const line = lesson?.check.line ? t(lesson.check.line as StringKey) : items.kind === 'step' ? stepSign(items) : '';
  return askLine(items.kind, line, item);
}

/**
 * An item asked from its notes: they stand as given and what was played after them turns green (pale where a wrong key came first, d384), but a scale's tonic is played first too, so the cursor waits on it
 * until it is, and only then does the answer's "?" mean the next note.
 */
export function drawGiven(staff: StaffView, count: number, given: number, item: Asked): void {
  // an answer that begins on the note shown draws it once
  const from = given - (startsShown(item) ? 1 : 0);
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < given ? 'pending' : item.slipped?.includes(i - from) ? 'retried' : 'correct');
  if (awaitsShown(item)) staff.setCursor([0]);
}

/** What just went wrong on a staff: the wrong key (`midi`), or none for a bar played in time that does not count. */
export interface WrongNow {
  readonly midi: number | null;
  readonly layout: StaffLayout;
  readonly chart: Chart;
  readonly naming: NoteNaming;
  /** The head the key was struck for, where that is no longer the one waited for: the phrase begins again. */
  readonly at?: number | undefined;
}

/**
 * A wrong key stands on the staff as in practice, red with its name beside the notes `at`, which keep their colour (d384); a bar
 * missed turns them red. `asked`: they are the notes waited for, so a key an octave off carries its 8.
 */
export function drawWrong(staff: StaffView, at: readonly number[], wrong: WrongNow | null, asked = true): void {
  if (!wrong) return;
  const { midi, layout, chart, naming } = wrong, by = wrong.at === undefined ? at : [wrong.at];
  if (midi === null) return staff.flashWrong(at);
  const mark = playedMark(layout, chart, by, midi);
  const octave = asked && by.some((i) => chart.notes[i]!.midi !== midi && (chart.notes[i]!.midi - midi) % 12 === 0);
  staff.setPlayed(mark, mark ? noteLabel(mark.spelling, naming) : '', octave);
}

/**
 * Notes played in an order the student is to know (bars repeated, the softest first): the cursor stands on the awaited one while the lesson
 * `leads`, else on the last one played, and a wrong key stands by the note nearest to it, for which one was meant is the question.
 */
function drawPath(staff: StaffView, { shown, played, lengths, slipped = [] }: Pick<LessonItem, 'shown' | 'lengths'> & Played, path: readonly number[], wrong: WrongNow | null, leads: boolean): void {
  const done = doneHeads({ path, ...(lengths ? { lengths } : {}) }, played), at = path[leads ? played : played - 1];
  // a head played again goes by its latest time; all keys of an ornament are one time
  const late = shown.map((_, head) => {
    let place = played > 0 ? path.lastIndexOf(head, played - 1) : -1;
    if (!lengths) return slipped.includes(place);
    for (; place >= 0 && path[place] === head; place--) if (slipped.includes(place)) return true;
    return false;
  });
  shown.forEach((_, i) => staff.setNoteState(i, !done.has(i) ? 'pending' : late[i] ? 'retried' : 'correct'));
  staff.setCursor(at === undefined ? null : [at]);
  if (leads && at !== undefined) drawWrong(staff, [at], wrong);
  else drawWrong(staff, shown.map((_, i) => i), wrong, false);
}

/**
 * Notes read whole from the staff: those played are green, the cursor stands on the awaited one, a wrong key beside it. The second head of a
 * tied note (`lessonChart` writes them last) is held on from the first, and turns green with it only while the lesson `leads`: else the cursor goes to
 * it as to any other head, and whether it is struck again is the student's to know.
 */
export function drawRead(staff: StaffView, item: Pick<LessonItem, 'shown' | 'chords' | 'ties' | 'path' | 'lengths'> & { answer?: readonly number[] } & Played, wrong: WrongNow | null, leads: boolean): void {
  const { shown, ties = [], path, played, slipped = [] } = item;
  if (path) return drawPath(staff, item, path, wrong, leads);
  const held = leads ? -1 : ties.indexOf(played - 1);
  const places = struckPlaces(item), awaited = held >= 0 ? [shown.length + held] : places.awaited;
  // the keys of a strike in two voices stand at their own places
  const late = slipped.map((place) => places.struck[place]), right = (i: number) => (late.includes(i) ? 'retried' : 'correct');
  shown.forEach((_, i) => staff.setNoteState(i, places.struck.includes(i) ? right(i) : 'pending'));
  ties.forEach((tie, i) => staff.setNoteState(shown.length + i, tie < played && i !== held ? right(tie) : 'pending'));
  staff.setCursor(awaited.length > 0 ? awaited : null);
  drawWrong(staff, awaited, wrong);
}
