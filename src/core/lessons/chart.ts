/**
 * The staff of a lesson step (ft_1_39): what `LessonRun.current()` holds, as a chart the staff view draws. Notes to copy
 * are drawn all at once; an asked item (Try, Check) shows its given note and then only the answer played so far, so the
 * staff never gives the answer away. Pure: no DOM, no engine. Never saved.
 */
import type { Chart, ChartNote } from '../chart/schema.ts';
import { midiToSpelling, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { LessonItem } from './lesson.ts';
import type { LessonSource } from './source.ts';
import { startsShown, strikesOf } from './strikes.ts';

/** Of a grand staff, the notes below this go on the bass staff. */
export const MIDDLE_C = 60;
/** Notes from here down, with others from middle C up, take the grand staff: B3 to G3 under middle C stay on the treble staff's ledger lines. */
const GRAND_FROM = 54;

/** Whether a lesson's staff reminds of signs already given (`StaffLayoutOptions.reminders`): not where notes are read from it, for how long a sign holds is then what is asked (D4). */
export const remindsOfSigns = (source: Pick<LessonSource, 'steps'>): boolean => !source.steps.some((step) => step.blocks.some((block) => block.type === 'task' && block.items?.kind === 'read'));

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
  const given = strikesOf(shown.length, now.given), over = given.length;
  const beats = question ? [...given.flatMap((strike, i) => strike.map(() => i)), ...answered.flatMap((strike, i) => strike.map(() => over + i - again)).slice(again)] : strikesOf(shown.length, now.chords).flatMap((strike, i) => strike.map(() => i));
  // a tied note takes two beats, so what comes after it stands a beat later
  // they are told by the answer's notes, which in a question stand after the ones given, only as far as they are drawn
  const from = question ? shown.length - again : 0;
  const ties = (now.ties ?? []).map((tie) => from + tie).filter((tie) => tie < drawn.length);
  const slurs = (now.slurs ?? []).map(([first, end]) => [from + first, from + end] as const).filter(([, end]) => end < drawn.length);
  const beatAt = (i: number) => beats[i]! + ties.filter((tie) => tie < i).length;
  const last = drawn.length === 0 ? 0 : beatAt(drawn.length - 1) + (ties.includes(drawn.length - 1) ? 1 : 0);
  const bars = Math.max(1, Math.ceil(((last + 1) * STRIKE) / BAR));
  const midis = drawn.map((n) => n.midi);
  const low = Math.min(...midis), high = Math.max(...midis);
  // a slash chord is asked with both staves there from the start: its bass has a place to be read in
  const grand = now.clefs ? now.clefs === 'both' : (question && now.turns === 'overBass') || (low <= GRAND_FROM && high >= MIDDLE_C);
  const tracks: Chart['tracks'] = grand
    ? [{ id: 'play', role: 'play', hand: 'RH', clef: 'treble' }, { id: 'left', role: 'play', hand: 'LH', clef: 'bass' }]
    : [{ id: 'play', role: 'play', hand: now.hand === 'L' ? 'LH' : 'RH', clef: now.clefs === 'bass' || (now.clefs === undefined && high < MIDDLE_C) ? 'bass' : 'treble' }];
  const heads: ChartNote[] = drawn.map(({ midi, spelling, finger }, i) => ({ i, k: beatAt(i), midi, spelling, finger })).map(({ i, k, midi, spelling, finger }) => ({
    ...(ties.includes(i) ? { tieNext: true } : {}), ...(finger === undefined ? {} : { finger }), tick: k * STRIKE, dur: STRIKE, midi, spelling, track: grand && midi < MIDDLE_C ? 'left' : 'play', voice: 1, bar: Math.floor((k * STRIKE) / BAR),
  }));
  // the second heads of the tied notes come after all the others, so a note keeps its place in the lesson's list
  const held = ties.map((i): ChartNote => {
    const { dur, midi, spelling, track, voice } = heads[i]!, tick = heads[i]!.tick + STRIKE;
    return { tick, dur, midi, spelling, track, voice, bar: Math.floor(tick / BAR) };
  });
  const notes = [...heads, ...held];
  return {
    schemaVersion: 2,
    id: 'lesson',
    contentVersion: 1,
    title: 'Lesson',
    level: 1,
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 80 }],
    meterMap: [{ tick: 0, num: BEATS, den: 4 }],
    keyMap: [{ tick: 0, fifths: now.fifths ?? 0, mode: 'major' }, ...(now.change && from + now.change[0] < heads.length ? [{ tick: heads[from + now.change[0]]!.tick, fifths: now.change[1], mode: 'major' as const }] : [])],
    tracks,
    notes,
    rests: [],
    ...(slurs.length > 0 ? { slurs: slurs.map(([first, end]) => ({ track: heads[first]!.track, voice: 1, startTick: heads[first]!.tick, endTick: heads[end]!.tick })) } : {}),
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })),
    phrases: [{ name: 'lesson', startBar: 0, endBar: bars - 1 }],
    range: { low, high },
  };
}
