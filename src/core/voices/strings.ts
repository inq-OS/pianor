/**
 * The habits of strings that ring (ft_1_82 rule 20): a harp's rolled chords, its sweeps and its low drone, a guitarist's thumb and
 * the finger that slides. What was struck rings on, so they fill the tune's waits instead of cutting its last note short. Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import type { Random } from '../random.ts';
import type { FigureNote } from './figure.ts';
import { isFill, type Fill } from './habitNames.ts';
import { between, chanceOf, clearOf, HABIT_RULES, oneOf, type Dressed, type Round } from './habitRules.ts';
import { underTune } from './habits.ts';

/** How long each note of the tune stands before the next, or before the end. */
const waitsOf = (tune: readonly FigureNote[], seconds: number) => tune.map((n, i) => (tune[i + 1]?.at ?? seconds) - n.at);
/** A note that rings on under the tune. */
const RING = 2.8;
/** Seconds in which one string cannot be struck again. */
const STRUCK = 0.12;

/** The tune on strings with its player's habits; `picked`: what is picked under it by one who has none that goes on beneath, or not this time. */
export function strung(rung: readonly FigureNote[], round: Round, picked: (tune: readonly FigureNote[]) => readonly FigureNote[], random: Random): Dressed {
  const { habits, borrowed, seconds } = round;
  const named = (is: string) => habits.find((h) => h.is === is);
  const does = (is: string) => { const habit = named(is); return habit !== undefined && random.chance(chanceOf(habit, round)); };
  const slides = !borrowed && named('slide') !== undefined;
  const tune = slides ? slid(rung, round, random) : [...rung];
  // what goes on beneath is an accompaniment: there whenever the moment has it
  const goesOn = (is: 'roll' | 'thumb') => { const habit = named(is); return habit !== undefined && random.chance(Math.min(1, habit.likely)); };
  const did: string[] = slides && tune.some((n) => n.slide !== undefined) ? ['slide'] : [];
  const bed = goesOn('roll') ? 'roll' : goesOn('thumb') ? 'thumb' : null;
  if (bed) did.push(bed);
  const beneath = bed === 'roll' ? rolled(tune, round) : bed === 'thumb' ? thumbed(tune, round) : picked(tune);
  const fill = oneOf(habits.filter(({ is }) => isFill(is)), round, (is) => {
    const added = filling(is as Fill, tune, round, random);
    return added.length >= 3 ? added : null;
  }, random);
  const more: FigureNote[] = [];
  const add = (is: string, notes: readonly FigureNote[]) => { if (notes.length > 0) { did.push(is); more.push(...notes); } };
  if (fill) add(fill.is, fill.made);
  if (does('toll')) add('toll', tolled(tune, round));
  // a hand has only so many fingers: one of these beside what goes on beneath
  if (!fill && does('thirds')) add('thirds', underTune('thirds', tune, round, random).map((n) => ({ ...n, slur: false })));
  else if (!fill && does('spread')) add('spread', spread(tune, round));
  // one string is not struck twice at once: whoever has it first keeps it
  const notes = [...tune];
  for (const n of clearOf(tune, [...beneath, ...more])) if (!notes.some((m) => m.midi === n.midi && Math.abs(m.at - n.at) < STRUCK)) notes.push({ ...n, length: Math.min(n.length, seconds - n.at) });
  return { notes, did };
}

/** The chord's notes under the tune, from its root up. */
function belowOf(tune: readonly FigureNote[], n: FigureNote, { plain, bass }: Round): number[] {
  const lowest = Math.min(...tune.map((t) => t.midi));
  const root = plain.find((m) => pitchClass(m - bass) === 0 && lowest - m >= 3) ?? 0;
  return plain.filter((m) => n.midi - m >= 3 && m >= root);
}

/** Two low strings to begin with, and each long note reached through the chord under it. */
function rolled(tune: readonly FigureNote[], round: Round): FigureNote[] {
  const { spread, level } = HABIT_RULES.roll;
  const waits = waitsOf(tune, round.seconds);
  return clearOf(tune, tune.flatMap((n, i) => {
    const below = belowOf(tune, n, round), ring = { length: RING, level: n.level * level, slur: false };
    if (i === 0) return [below[0], below.find((m) => m - below[0]! >= 5)].filter((m) => m !== undefined).map((midi) => ({ ...ring, at: 0, midi }));
    return waits[i]! < HABIT_RULES.long ? [] : below.slice(-3).map((midi, k, all) => ({ ...ring, at: Math.max(0, n.at - (all.length - k) * spread), midi }));
  }));
}

/** What fills the tune's longest wait, or leads into it: a sweep up through the chord and past the tune, the chord broken slowly under it, a finger along all the strings, or a few small strings high over it. */
function filling(habit: Fill, tune: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  const { seconds, plain, scale } = round, { level, most, past } = HABIT_RULES.roll;
  const waits = waitsOf(tune, seconds), longest = waits.indexOf(Math.max(...waits)), n = tune[longest]!, wait = waits[longest]!;
  const ring = { length: RING, level: n.level * level, slur: false };
  if (habit === 'stream') {
    const { step, notes, level: soft, before } = HABIT_RULES.stream;
    const count = random.int(...notes), under = scale.filter((m) => m < n.midi).slice(-count);
    if (longest === 0 || waits[longest - 1]! < before || under.length < notes[0]) return [];
    return under.map((midi, k) => ({ at: n.at - (under.length - k) * step, length: 0.3, midi, level: n.level * soft * (0.7 + (0.3 * k) / under.length), slur: false }));
  }
  if (habit === 'sparkle') {
    const { after, every, notes, from, to, level: soft } = HABIT_RULES.sparkle;
    const apart = between(every, random.next()), high = random.shuffle(plain.filter((m) => m - n.midi >= from && m - n.midi <= to));
    const count = Math.min(high.length, random.int(...notes), Math.floor((wait - after - 0.4) / apart) + 1);
    return count < notes[0] ? [] : high.slice(0, count).map((midi, k) => ({ ...ring, at: n.at + after + k * apart, midi, level: n.level * soft * (1 - (0.4 * k) / count) }));
  }
  if (wait < 1.5) return [];
  const slow = habit === 'broken', step = between(HABIT_RULES[habit].step, random.next()), start = n.at + Math.min(0.7, wait / 3);
  const lowest = belowOf(tune, n, round)[0] ?? n.midi;
  const up = plain.filter((m) => m >= lowest && m !== n.midi && m < n.midi + (slow ? 0 : past)).slice(0, Math.min(most, Math.floor((wait - (start - n.at)) / step)));
  // it dies away toward the top
  return up.map((midi, k) => ({ ...ring, at: start + k * step, midi, level: ring.level * (1 - (0.5 * k) / most) }));
}

/** The last note reached slowly through the chord, the thumb first. */
function spread(tune: readonly FigureNote[], round: Round): FigureNote[] {
  const { step, level } = HABIT_RULES.spread;
  const n = tune.at(-1)!, chord = belowOf(tune, n, round).slice(-3);
  if (n.at < chord.length * step) return [];
  return chord.map((midi, k) => ({ at: n.at - (chord.length - k) * step, length: RING, midi, level: n.level * level, slur: false }));
}

/** One low string struck again and again under all of it, as slow as a bell. */
function tolled(tune: readonly FigureNote[], { plain, bass, seconds }: Round): FigureNote[] {
  const { every, level } = HABIT_RULES.toll;
  const lowest = Math.min(...tune.map((n) => n.midi));
  const midi = plain.find((m) => pitchClass(m - bass) === 0 && lowest - m >= 5);
  if (midi === undefined) return [];
  return Array.from({ length: Math.floor((seconds - 0.8) / every) }, (_, i) => ({ at: (i + 1) * every, length: RING, midi, level: tune[0]!.level * level, slur: false }));
}

/** What a guitarist's hand plays under a tune: the thumb to and fro between two low strings on the beat, and a finger between while the tune waits. */
function thumbed(tune: readonly FigureNote[], { plain, bass, seconds, beats }: Round): FigureNote[] {
  const { apart, level, finger } = HABIT_RULES.thumb;
  const lowest = Math.min(...tune.map((n) => n.midi));
  const below = plain.filter((m) => lowest - m >= 3);
  const root = below.find((m) => pitchClass(m - bass) === 0) ?? below[0];
  if (root === undefined) return [];
  // the fifth beside it, above or below; else the next of the chord
  const other = below.filter((m) => m !== root && pitchClass(m - bass) === 7).sort((a, b) => Math.abs(a - root) - Math.abs(b - root))[0] ?? below.find((m) => m > root) ?? root;
  const fingers = below.filter((m) => m !== root && m !== other);
  const on: number[] = [];
  for (const at of beats) if (on.length === 0 || at - on.at(-1)! >= apart) on.push(at);
  const times = on.filter((at) => seconds - at >= apart);
  let turn = 0;
  return clearOf(tune, times.flatMap((at, i) => {
    const now = tune.filter((n) => n.at <= at + 0.01).at(-1)!;
    const next = times[i + 1] ?? seconds, half = (at + next) / 2;
    const waiting = tune.every((n) => Math.abs(n.at - half) > 0.15) && (tune.find((n) => n.at > half)?.at ?? seconds) - now.at >= HABIT_RULES.long;
    const thumb = { at, length: Math.min(seconds, times[i + 2] ?? seconds) - at, midi: i % 2 === 0 ? root : other, level: now.level * level, slur: false };
    return waiting && fingers.length > 0 ? [thumb, { at: half, length: Math.min(1.6, seconds - half), midi: fingers[turn++ % fingers.length]!, level: now.level * finger, slur: false }] : [thumb];
  }));
}

/** Now and then a long note reached from below is slid up to on its string. */
function slid(tune: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  const { least, most } = HABIT_RULES.slide;
  const habit = round.habits.find(({ is }) => is === 'slide'), likely = habit ? chanceOf(habit, round) : 0;
  return tune.map((n, i) => {
    const up = i === 0 ? 0 : n.midi - tune[i - 1]!.midi;
    return up > 0 && n.length >= least && random.chance(likely) ? { ...n, slide: Math.min(most, up) } : n;
  });
}
