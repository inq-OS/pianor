/**
 * The teacher's own question (core_17 rule 11), as the desk edits its answer: keys pressed on the picture's keyboard or played
 * on the piano, together or one after another. Pure: no DOM.
 */
import { midiToSpelling, spellingToMidi, type Spelling } from '../chart/pitch';
import type { AskedKeys, LessonSource } from '../lessons/source';
import { strikesOf } from '../lessons/strikes';
import { setBlock } from './edit';

/** Whether all its keys are struck at once. */
export const isTogether = (ask: AskedKeys): boolean => ask.chords?.length === 1;

/** The answer as strikes, each its keys. */
export const strikeKeys = (ask: AskedKeys): number[][] => strikesOf(ask.notes.length, ask.chords).map((places) => places.map((i) => ask.notes[i]!));

/** The same question with these strikes; one with none is not made. */
function withStrikes(ask: AskedKeys, strikes: readonly (readonly number[])[], together: boolean): AskedKeys {
  const held = strikes.filter((s) => s.length > 0);
  if (held.length === 0) return ask;
  const alone = !together && held.every((s) => s.length === 1);
  return { notes: held.flat(), ...(alone ? {} : { chords: held.map((s) => s.length) }), ...(ask.anyOctave === undefined ? {} : { anyOctave: ask.anyOctave }) };
}

/** A line's keys as one chord: each once, from the lowest. */
const chordKeys = (notes: readonly number[]) => [...new Set(notes)].sort((a, b) => a - b);

/**
 * Its keys struck all together, or one after another from the first. A chord has no place for a key played twice, so `line`,
 * the answer it was made of, comes back whole while the chord is still that one's.
 */
export function setTogether(ask: AskedKeys, together: boolean, line: AskedKeys | null = null): AskedKeys {
  if (together) return withStrikes(ask, [chordKeys(ask.notes)], true);
  if (line && isTogether(ask) && chordKeys(line.notes).join() === ask.notes.join()) return withStrikes(ask, strikeKeys(line), false);
  return withStrikes(ask, ask.notes.map((n) => [n]), false);
}

/** A press on the picture's keyboard: a key of a chord goes in or out; one after another, a key is put after the others (the same one may come again). */
export function pressAnswer(ask: AskedKeys, midi: number): AskedKeys {
  if (!isTogether(ask)) return withStrikes(ask, [...strikeKeys(ask), [midi]], false);
  return withStrikes(ask, [ask.notes.includes(midi) ? ask.notes.filter((n) => n !== midi) : [...ask.notes, midi].sort((a, b) => a - b)], true);
}

/** The last strike taken off; the first stays. */
export const dropLast = (ask: AskedKeys): AskedKeys => (isTogether(ask) ? withStrikes(ask, [ask.notes.slice(0, -1)], true) : withStrikes(ask, strikeKeys(ask).slice(0, -1), false));

/** A key played on the piano: the first after `fresh` begins the answer anew, one `joined` to the key before is struck with it. */
export function playAnswer(ask: AskedKeys, midi: number, fresh: boolean, joined: boolean): AskedKeys {
  if (fresh) return withStrikes(ask, [[midi]], true);
  const strikes = strikeKeys(ask), last = strikes.at(-1)!;
  const next = joined ? [...strikes.slice(0, -1), last.includes(midi) ? last : [...last, midi].sort((a, b) => a - b)] : [...strikes, [midi]];
  return withStrikes(ask, next, next.length === 1);
}

/** The task `at` of step `step` asking the teacher's own question: at first the step's notes, else middle C. */
export function askOwn(lesson: LessonSource, step: number, at: number): LessonSource {
  const blocks = lesson.steps[step]?.blocks, task = blocks?.[at];
  if (task?.type !== 'task' || task.ask) return lesson;
  const staff = blocks!.find((b) => b.type === 'staff'), sound = blocks!.find((b) => b.type === 'sound'), keys = blocks!.find((b) => b.type === 'keys');
  const ask: AskedKeys = staff?.type === 'staff' ? { notes: [...staff.notes], ...(staff.chords === undefined ? {} : { chords: [...staff.chords] }) }
    : sound?.type === 'sound' ? { notes: [...sound.notes] } : setTogether({ notes: keys?.type === 'keys' ? [...keys.notes] : [60] }, true);
  return setBlock(lesson, step, at, { type: 'task', ...(task.when && { when: task.when }), ...(task.teacherOnly !== undefined && { teacherOnly: task.teacherOnly }), ask });
}

/**
 * How the answer's notes are written: sharps or flats, whichever spells its keys a third apart as thirds (C E♭ G, not C D♯ G).
 * `AX-3 provisional:` the teacher cannot choose yet.
 */
export function answerNames(ask: AskedKeys): Spelling[] {
  const thirds = (names: readonly Spelling[]) => names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b] as const))
    .filter(([a, b]) => [3, 4].includes(Math.abs(spellingToMidi(a) - spellingToMidi(b))) && Math.abs(staffStep(a) - staffStep(b)) === 2).length;
  const [sharps, flats] = [false, true].map((flat) => ask.notes.map((midi) => midiToSpelling(midi, flat))) as [Spelling[], Spelling[]];
  return thirds(flats) > thirds(sharps) ? flats : sharps;
}
const staffStep = ({ step, octave }: Spelling) => 'CDEFGAB'.indexOf(step) + 7 * octave;
