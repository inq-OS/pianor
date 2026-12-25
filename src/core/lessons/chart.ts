/**
 * The staff of a lesson step (ft_1_39): what `LessonRun.current()` holds, as a chart the staff view draws. Notes to copy
 * are drawn all at once; an asked item (Try, Check) shows its given note and then only the answer played so far, so the
 * staff never gives the answer away. Pure: no DOM, no engine. Never saved.
 */
import type { Chart, ChartNote } from '../chart/schema.ts';
import { sortedMarks, type Articulation } from '../chart/articulations.ts';
import { midiToSpelling, parseNoteName, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { LessonItem } from './lesson.ts';
import type { LessonSource } from './source.ts';
import { chartRepeats, isLoudness, isSuddenSign } from './phrase.ts';
import { isOrnamentSign, neighbourOf } from './ornament.ts';
import { ORNAMENT_KINDS, usesLower, usesUpper, type OrnamentKind } from '../chart/ornaments.ts';
import type { Direction } from '../chart/directions.ts';
import { voiceLengths } from './form.ts';
import { startsOf, startsShown, strikeBegun, strikesOf } from './strikes.ts';

/** Of a grand staff, the notes below this go on the bass staff. */
export const MIDDLE_C = 60;
/** Notes from here down, with others from middle C up, take the grand staff: B3 to G3 under middle C stay on the treble staff's ledger lines. */
const GRAND_FROM = 54;

/** Whether a lesson's staff reminds of signs already given (`StaffLayoutOptions.reminders`): not where notes are read from it, for how long a sign holds is then what is asked (D4), nor where a phrase moves to a key whose signature says it (E17). */
export const remindsOfSigns = (source: Pick<LessonSource, 'steps'>): boolean => !source.steps.some((step) => step.blocks.some((block) => block.type === 'task' && (block.items?.kind === 'read' || block.items?.kind === 'transpose')));

/** Whether a question is of two hands from the start: a bass under a chord, or a chord under the melody given. */
const inTwoHands = ({ turns, under }: Pick<LessonItem, 'turns' | 'under'>): boolean => turns === 'overBass' || under === true;

/** The beat what is still asked falls on, `last` being the last one written: its bar is there though it is empty yet. The rest of a chord already begun falls on that chord's own beat. */
const nextBeat = (now: LessonItem & { played: number }, last: number): number => (!now.under && now.played < now.answer.length && !strikeBegun(now) ? last + 1 : last);

/** The beat a new key signature is written at: before the staff's note it names, or in a question before the answer's first note (`after` the ones given) though that is not played yet; null when its note is not drawn. */
const changeBeat = (note: number, after: number | null, from: number, beatAt: (i: number) => number, drawn: number): number | null => (after !== null && note === 0 ? after : from + note < drawn ? beatAt(from + note) : null);

/** Both staves, or the bass one alone: as the lesson names them (`clefs`), else as the notes lie, two hands always on both. */
const stavesOf = (now: LessonItem, low: number, high: number, question: boolean): { grand: boolean; bass: boolean } => (now.clefChanges
  // one staff goes through both clefs, from the one its first change leaves
  ? { grand: false, bass: now.clefChanges[0]![1] === 'treble' }
  : now.clefs ? { grand: now.clefs === 'both', bass: now.clefs === 'bass' }
  : { grand: (question && inTwoHands(now)) || (low <= GRAND_FROM && high >= MIDDLE_C), bass: high < MIDDLE_C });
/** The staves of a phrase: both, or the one it stands on. */
const tracksOf = (grand: boolean, hand: LessonItem['hand'], bass: boolean): Chart['tracks'] => (grand
  ? [{ id: 'play', role: 'play', hand: 'RH', clef: 'treble' }, { id: 'left', role: 'play', hand: 'LH', clef: 'bass' }]
  : [{ id: 'play', role: 'play', hand: hand === 'L' ? 'LH' : 'RH', clef: bass ? 'bass' : 'treble' }]);

/** The signs of the note at `i`, as a chart's note carries them. */
function signedAs(i: number, signs: LessonItem['signs'] = []): Pick<ChartNote, 'articulations' | 'dynamic' | 'sudden' | 'courtesy' | 'leaning'> {
  const own = signs.filter(([at]) => at === i).map(([, sign]) => sign), touches = own.filter((sign): sign is Articulation => !isLoudness(sign) && !isSuddenSign(sign) && !isOrnamentSign(sign)), dynamic = own.find(isLoudness), sudden = own.find(isSuddenSign);
  return { ...(touches.length > 0 ? { articulations: sortedMarks(touches) } : {}), ...(dynamic ? { dynamic } : {}), ...(sudden ? { sudden } : {}), ...(own.includes('courtesy') ? { courtesy: true } : {}), ...(own.includes('leaning') ? { leaning: true } : {}) };
}

/** The bows over the notes: the slurs, and one from each note that leans on the next, unless a slur goes over both. */
function bowsOf(slurs: readonly (readonly [number, number])[], signs: LessonItem['signs'] = []): (readonly [number, number])[] {
  const leans = signs.flatMap(([at, sign]): (readonly [number, number])[] => (sign === 'leaning' && !slurs.some(([first, end]) => first <= at && end > at) ? [[at, at + 1]] : []));
  return [...slurs, ...leans].sort((a, b) => a[0] - b[0]);
}

type Pitched = NonNullable<Chart['ornaments']>[number]['upper'];
/** The ornaments over the notes `heads` and the grace notes before them, as a chart has them; a rolled chord's sign and a slide's on their notes. */
function ornamentsOf({ signs = [], graces, fifths, given, chords }: Partial<LessonItem>, heads: ChartNote[]): Pick<Chart, 'ornaments' | 'graces'> {
  const pitch = (spelling: Spelling): NonNullable<Pitched> => ({ midi: spellingToMidi(spelling), spelling }), on = (at: number) => { const { track, voice, tick } = heads[at]!; return { track, voice, tick }; };
  for (const [at, sign] of signs) {
    if (sign === 'gliss' && heads[at + 1]) heads[at] = { ...heads[at]!, gliss: heads[at + 1]!.midi - heads[at]!.midi };
    if (sign === 'rolled') for (const i of strikesOf(heads.length, given ?? chords).find((strike) => strike.includes(at)) ?? []) heads[i] = { ...heads[i]!, rolled: true };
  }
  const ornaments = signs.filter((said): said is [number, OrnamentKind] => (ORNAMENT_KINDS as readonly string[]).includes(said[1])).map(([at, kind]) => {
    const near = (dir: 1 | -1) => pitch(neighbourOf(heads[at]!.spelling, dir, fifths));
    return { ...on(at), kind, ...(usesUpper(kind) ? { upper: near(1) } : {}), ...(usesLower(kind) ? { lower: near(-1) } : {}) };
  });
  const small = (graces ?? []).flatMap(([at, names]) => { const group = names.split(' ').map(parseNoteName); return group.map((note) => ({ ...on(at), pitch: pitch(note), slash: group.length === 1 })); });
  return { ...(ornaments.length > 0 ? { ornaments } : {}), ...(small.length > 0 ? { graces: small } : {}) };
}

/** How long each note lasts, in quarters: as its strike, or of two voices to the next note of its own; `strikeOf`, the strike each is in. */
function noteLengths({ lower, given, chords = given }: Partial<LessonItem>, lengths: readonly number[], strikeOf: readonly number[]): readonly number[] {
  return lower ? voiceLengths(strikeOf.length, { beats: lengths, lower, ...(given ?? chords ? { chords: (given ?? chords)! } : {}) }) : strikeOf.map((s) => lengths[s]!);
}

/** The bars played twice, and their two endings, as a chart has them. */
const repeatsOf = (repeats: LessonItem['repeats']): Pick<Chart, 'repeats'> => (repeats ? { repeats: chartRepeats(repeats) } : {});
/** What goes along the notes `heads`: hairpins, words and octave lines, new clefs, and the signs that send the player round the bars. */
function alongOf({ hairpins = [], words = [], octaves = [], pedals = [], symbols = [], clefChanges, road }: Partial<LessonItem>, heads: readonly ChartNote[]): Pick<Chart, 'directions' | 'clefChanges' | 'roadMap'> {
  const span = ([from, to, kind]: readonly [number, number, Direction['kind']]): Direction => ({ kind, track: heads[from]!.track, startTick: heads[from]!.tick, endTick: heads[to]!.tick + heads[to]!.dur });
  const directions = [...hairpins.map(span), ...octaves.map(span), ...pedals.map(([from, to]) => span([from, to, 'pedal'])), ...symbols.map(([at, text]): Direction => ({ kind: 'chord', text, track: 'play', startTick: heads[at]!.tick, endTick: heads[at]!.tick })), ...words.map(([at, text]): Direction => ({ kind: 'words', text, track: heads[at]!.track, startTick: heads[at]!.tick, endTick: heads[at]!.tick }))].sort((a, b) => a.startTick - b.startTick);
  return {
    ...(directions.length > 0 ? { directions } : {}), ...(road ? { roadMap: road.map((sign) => ({ ...sign })) } : {}),
    ...(clefChanges ? { clefChanges: clefChanges.map(([at, clef]) => ({ track: heads[at]!.track, tick: heads[at]!.tick, clef })) } : {}),
  };
}

/**
 * The notes of `now` on the staff: quarters in 4/4 (or as its `measure` says), written as the item spells them (else sharps for the black keys) under its
 * key signature; notes far on both sides of middle C on the grand staff, unless the lesson names the staff (`clefs`).
 */
export function lessonChart(now: LessonItem & { played: number }, asked: boolean): Chart {
  const write = (midis: readonly number[], spelled: readonly Spelling[] | undefined, fingers: readonly number[] | undefined) => midis.map((midi, i) => ({ midi, spelling: spelled?.[i] ?? midiToSpelling(midi), ...(fingers?.[i] === undefined ? {} : { finger: fingers[i] }) }));
  const shown = write(now.shown, now.spelled?.shown, now.fingers?.shown);
  // an asked scale starts on its shown tonic, which the answer plays again: that note is drawn once
  const again = startsShown(now) ? 1 : 0;
  const BEATS = now.measure === 'three' ? 3 : 4, BAR = BEATS * PPQ, STRIKE = now.measure === 'whole' ? BAR : PPQ;
  const question = asked && !now.read;
  const drawn = question ? [...shown, ...write(now.answer, now.spelled?.answer, now.fingers?.answer).slice(again, Math.max(again, now.played))] : shown;
  // the beat each note is struck on, a chord's notes on one
  const answered = strikesOf(now.answer.length, now.chords);
  const given = strikesOf(shown.length, now.given), over = now.under ? 0 : given.length;
  const beats = question ? [...given.flatMap((strike, i) => strike.map(() => i)), ...answered.flatMap((strike, i) => strike.map(() => over + i - again)).slice(again)] : strikesOf(shown.length, now.given ?? now.chords).flatMap((strike, i) => strike.map(() => i));
  // a tied note takes two beats, so what comes after it stands a beat later
  // they are told by the answer's notes, which in a question stand after the ones given, only as far as they are drawn
  const from = question ? shown.length - again : 0;
  const ties = (now.ties ?? []).map((tie) => from + tie).filter((tie) => tie < drawn.length);
  const slurs = (now.slurs ?? []).map(([first, end]) => [from + first, from + end] as const).filter(([, end]) => end < drawn.length);
  // a staff with lengths of its own: each strike begins where the ones before it end
  const own: Partial<LessonItem> = question ? {} : now, lengths = own.beats, starts = lengths && startsOf(lengths);
  const beatAt = (i: number) => (starts ? starts[beats[i]!]! : beats[i]! + ties.filter((tie) => tie < i).length);
  const last = Math.max(0, ...drawn.map((_, i) => beatAt(i) + (ties.includes(i) ? 1 : 0)));
  const moved = now.change ? changeBeat(now.change[0], question ? over : null, from, beatAt, drawn.length) : null;
  const end = question ? nextBeat(now, last) : last;
  const bars = lengths ? Math.ceil(lengths.reduce((sum, n) => sum + n, 0) / BEATS) : Math.max(1, Math.ceil((Math.max(end, moved ?? 0) + 1) * STRIKE / BAR));
  const midis = drawn.map((n) => n.midi);
  const low = Math.min(...midis), high = Math.max(...midis);
  // a slash chord is asked with both staves there from the start: its bass has a place to be read in
  const { grand, bass } = stavesOf(now, low, high, question);
  const tracks = tracksOf(grand, now.hand, bass);
  // two voices on one staff: each note lasts to the next of its own voice
  const each = lengths && noteLengths(own, lengths, beats);
  const heads: ChartNote[] = drawn.map(({ midi, spelling, finger }, i) => ({ i, k: beatAt(i), midi, spelling, finger })).map(({ i, k, midi, spelling, finger }) => ({
    ...(ties.includes(i) ? { tieNext: true } : {}), ...(finger === undefined ? {} : { finger }), ...signedAs(i, own.signs), tick: k * STRIKE, dur: each ? each[i]! * PPQ : STRIKE, midi, spelling, track: grand && midi < MIDDLE_C ? 'left' : 'play', voice: own.lower?.includes(i) ? 2 : 1, bar: Math.floor((k * STRIKE) / BAR),
  }));
  const small = ornamentsOf(own, heads);
  // the second heads of the tied notes come after all the others, so a note keeps its place in the lesson's list
  const held = ties.map((i): ChartNote => {
    const { dur, midi, spelling, track, voice } = heads[i]!, tick = heads[i]!.tick + STRIKE;
    return { tick, dur, midi, spelling, track, voice, bar: Math.floor(tick / BAR) };
  });
  const notes = [...heads, ...held];
  const bows = bowsOf(slurs, own.signs);
  return {
    schemaVersion: 2,
    id: 'lesson',
    contentVersion: 1,
    title: 'Lesson',
    level: 1,
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 80 }],
    meterMap: [{ tick: 0, num: BEATS, den: 4 }],
    keyMap: [{ tick: 0, fifths: now.fifths ?? 0, mode: 'major' }, ...(now.change && moved !== null ? [{ tick: moved * STRIKE, fifths: now.change[1], mode: 'major' as const }] : [])],
    tracks,
    notes,
    rests: [],
    ...(bows.length > 0 ? { slurs: bows.map(([first, end]) => ({ track: heads[first]!.track, voice: 1, startTick: heads[first]!.tick, endTick: heads[end]!.tick })) } : {}),
    ...repeatsOf(own.repeats),
    ...small,
    ...alongOf(own, heads),
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })),
    phrases: [{ name: 'lesson', startBar: 0, endBar: bars - 1 }],
    range: { low, high },
  };
}
