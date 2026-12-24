/**
 * The habits of a player (ft_1_82 rule 20): what the hands of someone who plays this instrument in this style do round a tune, a fiddler's
 * open string under it, a clarinet's run down the chord, a guitarist's thumb. The tune is made first and stays what it is; a habit
 * only adds to it, softer, so the tune is always the one heard. Which character has which is data (`content/music/voices.json`). Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import type { Random } from '../random.ts';
import type { FigureNote } from './figure.ts';
import { isAfter, isTouch, isUnder, type After, type Touch, type Under } from './habitNames.ts';
import { between, chanceOf, clearOf, endOf, HABIT_RULES, oneOf, type Dressed, type Round } from './habitRules.ts';
import { touched } from './touches.ts';

/** The beats inside a note after its beginning, no closer than `apart`, the last one early enough to be over with the note. */
function beatsIn(n: FigureNote, beats: readonly number[], apart: number): number[] {
  const inside: number[] = [];
  for (const at of beats) if (at - (inside.at(-1) ?? n.at) >= apart && endOf(n) - at >= apart / 2) inside.push(at);
  return inside;
}

/** The tune on a blown or bowed instrument with its player's habits. The tune's own notes come first, in their order; what sounds with them follows. */
export function dressed(melody: readonly FigureNote[], round: Round, random: Random): Dressed {
  const { habits, borrowed } = round;
  const after = oneOf(habits.filter(({ is }) => isAfter(is)), round, (is) => {
    const line = goesOn(is as After, [...melody], melody, round, random);
    return line.length > melody.length ? line : null;
  }, random);
  const kinds = borrowed ? [] : habits.filter((h) => isTouch(h.is) && !(h.is === 'tongue' && round.line > 0) && random.chance(chanceOf(h, round))).map(({ is }) => is as Touch);
  const { notes: line, did } = touched(after?.made ?? melody, melody.length, kinds, round.scale, random);
  // the tune in two voices, or something that goes on under it: one at most
  const under = oneOf(habits.filter(({ is }) => isUnder(is)), round, (is) => {
    const added = underTune(is as Under, line, round, random);
    return added.length > 0 ? added : null;
  }, random);
  return { notes: [...line, ...(under?.made ?? [])], did: [...did, ...(after ? [after.is] : []), ...(under ? [under.is] : [])] };
}

/** `line` going on after the tune in one way, or as it was where there is no room. */
function goesOn(habit: After, line: FigureNote[], melody: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  return { call: () => called(line, round, random), pipe: () => piped(line, round, random), run: () => run(line, round, random), climb: () => climbed(line, round, random), echo: () => echoed(line, melody, round), fade: () => faded(line, round) }[habit]();
}

/** What a habit puts under `line`, a tune or a part of one over one chord; `random` is only asked where thirds begin. */
export function underTune(habit: Under, line: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  const added = { thirds: () => thirds(line, round, random), drone: () => drone(line, round), dance: () => dance(line, round), vamp: () => vamp(line, round), chatter: () => chatter(line, round), octave: () => octave(line, round) }[habit]();
  return clearOf(line, added);
}

/** The tune with its last note cut short at `at`, and `then` after it. */
const goingOn = (line: readonly FigureNote[], at: number, then: readonly FigureNote[]): FigureNote[] => [...line.slice(0, -1), { ...line.at(-1)!, length: at - line.at(-1)!.at }, ...then];

/** A bird's call after the tune: a falling third or fourth of the chord, high, two or three times, each softer. */
function called(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { high, low, every, level } = HABIT_RULES.call;
  const last = line.at(-1)!;
  const falls = plain.flatMap((from) => plain.filter((to) => from - to >= 3 && from - to <= 5 && to >= last.midi).map((to) => [from, to] as const));
  const room = Math.floor((seconds - last.at - HABIT_RULES.alone) / every);
  if (falls.length === 0 || room < 2) return line;
  const [from, to] = random.pick(falls), times = Math.min(room, random.chance(0.5) ? 2 : 3);
  const start = seconds - times * every;
  return goingOn(line, start - 0.05, Array.from({ length: times }, (_, i) => {
    const at = start + i * every, loud = last.level * level * 0.85 ** i;
    return [{ at, length: high, midi: from, level: loud, slur: false }, { at: at + high + 0.02, length: low, midi: to, level: loud * 0.85, slur: false }];
  }).flat());
}

/** One high note of the chord again and again, two, three or four times, always as far apart: how many there are changes, the pause does not. */
function piped(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { every, length, times, level } = HABIT_RULES.pipe;
  const last = line.at(-1)!;
  const midi = plain.filter((m) => m - last.midi >= 3 && m - last.midi <= 12).at(-1);
  const room = Math.floor((seconds - last.at - HABIT_RULES.alone) / every);
  if (midi === undefined || room < times[0]) return line;
  const count = Math.min(room, random.int(...times)), start = seconds - count * every;
  return goingOn(line, start - 0.05, Array.from({ length: count }, (_, i) => ({ at: start + i * every, length, midi, level: last.level * level, slur: false })));
}

/** Slowly up through the chord to a high soft note, which is held. */
function climbed(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { step, notes, ends, level } = HABIT_RULES.climb;
  const last = line.at(-1)!;
  const slow = between(step, random.next()), above = plain.filter((m) => m > last.midi);
  const count = Math.min(above.length, Math.floor((seconds - last.at - HABIT_RULES.alone - ends) / slow) + 1, random.int(...notes));
  if (count < notes[0]) return line;
  const start = last.at + HABIT_RULES.alone;
  // softer the higher it gets
  return goingOn(line, start, above.slice(0, count).map((midi, i) => ({ at: start + i * slow, length: i < count - 1 ? slow : seconds - start - i * slow, midi, level: last.level * level * (1 - (0.3 * i) / count), slur: true })));
}

/** The last note struck twice more, each softer, as a light that goes out. */
function faded(line: FigureNote[], { seconds }: Round): FigureNote[] {
  const { every, levels, ends } = HABIT_RULES.fade;
  const last = line.at(-1)!, start = last.at + Math.max(HABIT_RULES.alone, (seconds - last.at) / 3);
  if (start + every + ends > seconds) return line;
  return goingOn(line, start - 0.06, levels.map((level, i) => ({ at: start + i * every, length: i === 0 ? every - 0.06 : seconds - start - every, midi: last.midi, level: last.level * level, slur: false })));
}

/** Down through the chord from the tune's last note, or up where there is no room below, and the note it comes to is held. */
function run(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { step, notes, ends, level } = HABIT_RULES.run;
  const last = line.at(-1)!;
  const below = plain.filter((m) => m < last.midi).reverse(), above = plain.filter((m) => m > last.midi);
  const way = below.length >= notes[0] ? below : above;
  const quick = between(step, random.next()), room = seconds - last.at - HABIT_RULES.alone - ends;
  const count = Math.min(way.length, Math.floor(room / quick) + 1, random.chance(0.5) ? notes[0] : notes[1]);
  if (count < notes[0]) return line;
  // the tune's note is held as long as the one the run comes to
  const start = last.at + Math.max(HABIT_RULES.alone, (seconds - last.at - (count - 1) * quick) / 2);
  return goingOn(line, start, way.slice(0, count).map((midi, i) => {
    const at = start + i * quick;
    return { at, length: i < count - 1 ? quick : seconds - at, midi, level: last.level * level, slur: true };
  }));
}

/** The tune's last notes once more, soft, as from the other shore. */
function echoed(line: FigureNote[], melody: readonly FigureNote[], { seconds }: Round): FigureNote[] {
  const { notes, level, quicker, ends } = HABIT_RULES.echo;
  const last = line.at(-1)!;
  for (let count = notes; count >= 2; count--) {
    const again = melody.slice(-count), takes = (last.at - again[0]!.at) * quicker;
    const start = last.at + Math.max(HABIT_RULES.alone, (seconds - last.at - takes) / 2);
    if (new Set(again.map((n) => n.midi)).size < 2 || start + takes + ends > seconds) continue;
    return goingOn(line, start - 0.06, again.map((n, i) => {
      const at = start + (n.at - again[0]!.at) * quicker;
      return { at, length: i < count - 1 ? n.length * quicker : seconds - at, midi: n.midi, level: n.level * level, slur: i > 0 && n.slur };
    }));
  }
  return line;
}

/** The end of the tune in two voices: a third below it, or a sixth. */
function thirds(line: readonly FigureNote[], { scale, held, whole }: Round, random: Random): FigureNote[] {
  const from = whole ? 0 : random.int(0, Math.floor(line.length / 2));
  let before = { on: -1, midi: 0 };
  return line.flatMap((n, i) => {
    if (i < from) return [];
    // under a tune's resting note a third from outside the chord would turn it into another
    const fits = n.length >= (whole ? HABIT_RULES.thirds.rests : HABIT_RULES.long) || (whole && i === line.length - 1) ? held : scale;
    const by = HABIT_RULES.thirds.apart.find((d) => fits.includes(n.midi - d));
    if (by === undefined) return [];
    const midi = n.midi - by, slur = n.slur && before.on === i - 1 && before.midi !== midi;
    before = { on: i, midi };
    return [{ ...n, midi, level: n.level * HABIT_RULES.thirds.level, slur }];
  });
}

/** An open string under as much of the tune as it fits, from there to the end, bowed anew with each new bow of the tune. */
function drone(line: readonly FigureNote[], { held }: Round): FigureNote[] {
  const { strings, under, furthest, level } = HABIT_RULES.drone;
  const from = (string: number) => line.reduce((after, n, i) => (n.midi - string < under || n.midi - string > furthest ? i + 1 : after), 0);
  // the string that goes along longest, the higher one of two
  const string = strings.filter((s) => held.includes(s)).sort((a, b) => from(a) - from(b) || b - a)[0];
  if (string === undefined) return [];
  const along = line.slice(from(string));
  return along.flatMap((n, i) => {
    if (i > 0 && n.slur) return [];
    const next = along.findIndex((later, j) => j > i && !later.slur);
    const end = next < 0 ? endOf(along.at(-1)!) : endOf(along[next - 1]!);
    return [{ at: n.at, length: end - n.at, midi: string, level: n.level * level, slur: false }];
  });
}

/** Under the tune's held notes a dance goes on: a low note and two chords. */
function dance(line: readonly FigureNote[], { plain, bass, beats }: Round): FigureNote[] {
  const { apart, waits, most } = HABIT_RULES.beats;
  const { length, level } = HABIT_RULES.dance;
  return line.filter((n) => n.length >= waits).flatMap((n) => {
    const below = plain.filter((m) => n.midi - m >= 3);
    const low = below.find((m) => pitchClass(m - bass) === 0) ?? below[0];
    const chord = below.filter((m) => m !== low).slice(-2);
    if (low === undefined || chord.length === 0) return [];
    // whole rounds of three where they fit, so that it does not break off on the low note
    const times = beatsIn(n, beats, apart).slice(0, most);
    const kept = times.length % 3 === 1 ? times.slice(0, -1) : times;
    return kept.flatMap((at, i) => (i % 3 === 0 ? [low] : chord).map((midi) => ({ at, length, midi, level: n.level * level, slur: false })));
  });
}

/** Between the beats of a held note the tongue lets the chord beside it breathe through. */
function vamp(line: readonly FigureNote[], { plain, beats }: Round): FigureNote[] {
  const { apart, waits, most } = HABIT_RULES.beats;
  const { length, level } = HABIT_RULES.vamp;
  return line.filter((n) => n.length >= waits).flatMap((n) => {
    const chord = plain.filter((m) => m < n.midi).slice(-2);
    return beatsIn(n, beats, apart).slice(0, most).flatMap((at, i) => chord.map((midi) => ({ at, length, midi, level: n.level * level * (i % 2 === 0 ? 1 : 0.7), slur: false })));
  });
}

/** One chord a few times quickly beside the longest note, tongued. */
function chatter(line: readonly FigureNote[], { plain }: Round): FigureNote[] {
  const { waits, after, strokes, every, length, level } = HABIT_RULES.chatter;
  const n = line.reduce((a, b) => (b.length > a.length ? b : a));
  const chord = plain.filter((m) => m < n.midi).slice(-2);
  if (n.length < waits || chord.length < 2) return [];
  return Array.from({ length: strokes }, (_, i) => chord.map((midi) => ({ at: n.at + after + i * every, length, midi, level: n.level * level * (i === 0 ? 1.15 : 1), slur: false }))).flat();
}

/** The last note with the one an octave below it. */
function octave(line: readonly FigureNote[], { held }: Round): FigureNote[] {
  const n = line.at(-1)!;
  return n.length >= HABIT_RULES.octave.least && held.includes(n.midi - 12) ? [{ ...n, midi: n.midi - 12, level: n.level * HABIT_RULES.octave.level, slur: false }] : [];
}
