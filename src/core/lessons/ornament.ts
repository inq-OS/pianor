/**
 * The signs of a lesson's staff that stand for more keys than it writes, or for keys in an order (ft_1_39 slice 4): grace notes, a
 * trill, a mordent, a turn, a glissando, a rolled chord; and what they make of the notes: the keys to play one after another, the
 * place on the staff each belongs to and how long it lasts. Pure: no DOM, no engine. Never saved.
 */
import { keyAlters } from '../chart/key';
import { neighbourLetter, ornamentNotes, ORNAMENT_KINDS, ORNAMENT_QUICK_TICKS, usesLower, usesUpper, type OrnamentKind } from '../chart/ornaments';
import { isWhiteKey, midiToSpelling, noteName, parseNoteName, spellingToMidi, type Spelling } from '../chart/pitch';
import { PPQ } from '../chart/time';
import { KEY_RANGE } from './keyRange';
import type { LessonItem } from './lesson';
import type { StaffWriting } from './parts';
import { beatsInBar, startBars, strikesOf } from './strikes';

/** The signs of a note that say which keys to play, or how a note is written: a small note that leans on the next, a chord rolled from its lowest note, a slide to the next note, an accidental printed again as a reminder, and the four ornaments. */
export const ORNAMENT_SIGNS = ['leaning', 'rolled', 'gliss', 'courtesy', ...ORNAMENT_KINDS] as const;
export type OrnamentSign = (typeof ORNAMENT_SIGNS)[number];
export const isOrnamentSign = (sign: string): sign is OrnamentSign => (ORNAMENT_SIGNS as readonly string[]).includes(sign);
const isOrnament = (sign: string | undefined): sign is OrnamentKind => (ORNAMENT_KINDS as readonly (string | undefined)[]).includes(sign);

/** A quick note of an ornament, in quarters: a thirty-second, as computer playback plays it. */
const QUICK = ORNAMENT_QUICK_TICKS / PPQ;
/** The keys a slide goes over take at most this share of the note it leaves, and a roll of its chord. */
const SLIDE_SHARE = 1 / 2;

type Staff = Pick<StaffWriting, 'beats' | 'chords' | 'fifths' | 'graces' | 'measure' | 'repeats' | 'road' | 'ties' | 'rhythm' | 'change'> & { signs?: readonly (readonly [number, string])[] };

const signsAt = ({ signs = [] }: Pick<Staff, 'signs'>, at: number): OrnamentSign[] => signs.flatMap(([on, sign]) => (on === at && isOrnamentSign(sign) ? [sign] : []));
const gracesAt = ({ graces = [] }: Pick<Staff, 'graces'>, at: number): Spelling[] => graces.filter(([on]) => on === at).flatMap(([, names]) => names.split(' ').map(parseNoteName));

/** The neighbour note a sign uses, a letter above or below, as the key signature writes it. */
export function neighbourOf(main: Spelling, dir: 1 | -1, fifths = 0): Spelling {
  const letter = neighbourLetter(main, dir);
  return { ...letter, alter: keyAlters(fifths)[letter.step] };
}
/** The white keys a slide meets between two notes. */
const keysBetween = (from: number, to: number): number[] => {
  const way = Math.sign(to - from);
  return Array.from({ length: Math.max(0, Math.abs(to - from) - 1) }, (_, i) => from + way * (i + 1)).filter(isWhiteKey);
};

/** What is wrong with the ornaments over `count` notes, or null. */
export function wrongOrnaments(count: number, staff: Staff): string | null {
  const { signs = [], graces = [], beats, chords, measure } = staff, on = [...signs.filter(([, sign]) => isOrnamentSign(sign)).map(([at]) => at), ...graces.map(([at]) => at)];
  if (on.length === 0) return null;
  if (staff.repeats || staff.road || staff.ties || staff.rhythm || staff.change || measure === 'whole') return 'ornaments go over plain notes written once';
  if (new Set(on).size !== on.length || graces.some(([at], i) => at >= count || at < (graces[i - 1]?.[0] ?? 0))) return 'two ornaments on one note, or a grace note past the notes';
  const strikes = strikesOf(count, chords), lengths = beats ?? strikes.map(() => 1), bars = startBars(lengths, beatsInBar(measure));
  for (const at of on) {
    const s = strikes.findIndex((strike) => strike.includes(at)), strike = strikes[s]!, [sign] = signsAt(staff, at), next = strikes[s + 1];
    if (sign === 'courtesy') continue;
    if (sign === 'rolled' ? strike.length < 2 || strike[0] !== at : strike.length > 1) return 'a rolled chord of one note, or another ornament on a chord';
    if ((sign === 'trill' || sign === 'gliss' || sign === 'leaning') && next?.length !== 1) return 'a trill, a slide or a leaning note with no single note after it';
    if (sign === 'leaning' && (bars[s] !== bars[s + 1] || lengths[s] !== lengths[s + 1] || signsAt(staff, next![0]!).includes('leaning'))) return 'a leaning note that takes no half of the note after it';
    if (sign !== 'leaning' && lengths[s]! < 1) return 'an ornament on a note too short for it';
  }
  return null;
}

/** What is wrong with the notes themselves for the ornaments over them, or null: a slide between two white keys with some between them, a trill whose next key is none of its own, all of it on the keyboard. */
export function wrongOrnamentKeys(written: readonly Spelling[], staff: Staff): string | null {
  const keys = written.map(spellingToMidi);
  if (performed(written, staff)?.written.map(spellingToMidi).some((key) => key < KEY_RANGE.low || key > KEY_RANGE.high)) return 'an ornament off the keyboard';
  for (const [at, sign] of staff.signs ?? []) {
    const from = keys[at]!, [grace] = gracesAt(staff, at + 1), to = sign === 'trill' && grace ? spellingToMidi(grace) : keys[at + 1]!;
    if (sign === 'gliss' && !(isWhiteKey(from) && isWhiteKey(to) && keysBetween(from, to).length > 1)) return 'a slide that is not over the white keys';
    // it could not be told from the trill going on
    if (sign === 'trill' && (to === from || to === spellingToMidi(neighbourOf(written[at]!, 1, staff.fifths)))) return 'a trill before one of its own notes';
  }
  return null;
}

/** The keys an ornamented staff is played by: each one's place on the staff, how it is written, and how long each strike lasts. */
export interface Performed {
  path: number[];
  written: Spelling[];
  /** In quarters, a strike each. */
  lengths: number[];
  /** How many of the keys each strike holds, where some hold more. */
  chords?: number[];
}

/** The keys to play for a staff's notes one after another; undefined where they are the notes as they stand. */
export function performed(written: readonly Spelling[], staff: Staff): Performed | undefined {
  const { signs = [], graces, chords, beats } = staff;
  if (!graces && !signs.some(([, sign]) => isOrnamentSign(sign) && sign !== 'courtesy' && sign !== 'leaning')) return undefined;
  const out: { at: number; note: Spelling; length: number; with: number }[] = [];
  const strikes = strikesOf(written.length, chords);
  strikes.forEach((strike, s) => {
    const at = strike[0]!, note = written[at]!, length = beats?.[s] ?? 1, midi = spellingToMidi(note), [sign] = signsAt(staff, at), before = gracesAt(staff, at);
    const one = (key: Spelling, long: number) => out.push({ at, note: key, length: long, with: 1 });
    if (sign === 'rolled') {
      const low = [...strike].sort((a, b) => spellingToMidi(written[a]!) - spellingToMidi(written[b]!));
      low.forEach((place, i) => out.push({ at: place, note: written[place]!, length: i < low.length - 1 ? QUICK : length - QUICK * (low.length - 1), with: 1 }));
    } else if (before.length > 0) {
      before.forEach((grace) => one(grace, QUICK));
      one(note, length - QUICK * before.length);
    } else if (isOrnament(sign)) {
      const upper = neighbourOf(note, 1, staff.fifths), lower = neighbourOf(note, -1, staff.fifths);
      const keys = ornamentNotes(sign, midi, { ...(usesUpper(sign) ? { upper: spellingToMidi(upper) } : {}), ...(usesLower(sign) ? { lower: spellingToMidi(lower) } : {}) }, length * PPQ);
      for (const key of keys) one(key.midi === midi ? note : key.midi > midi ? upper : lower, key.dur / PPQ);
    } else if (sign === 'gliss' && written[at + 1]) {
      const over = keysBetween(midi, spellingToMidi(written[at + 1]!)), each = over.length > 0 ? Math.min(QUICK, (length * SLIDE_SHARE) / over.length) : 0;
      one(note, length - each * over.length);
      for (const key of over) one(midiToSpelling(key), each);
    } else strike.forEach((place) => out.push({ at: place, note: written[place]!, length, with: strike.length }));
  });
  const held = out.some((key) => key.with > 1), sizes: number[] = [], lengths: number[] = [];
  for (let i = 0; i < out.length; i += out[i]!.with) { sizes.push(out[i]!.with); lengths.push(out[i]!.length); }
  return { path: out.map((key) => key.at), written: out.map((key) => key.note), lengths, ...(held ? { chords: sizes } : {}) };
}

/** The ornament signs and grace notes that can still be played over `count` notes: a roll goes to the lowest note of its chord, one that no longer fits goes alone. */
export function keptOrnaments<S extends string>(written: readonly Spelling[], staff: Omit<Staff, 'signs' | 'graces'> & { signs?: [number, S][]; graces?: [number, string][] }): { signs: [number, S][]; graces: [number, string][] } {
  const strikes = strikesOf(written.length, staff.chords), { signs = [], graces = [], ...rest } = staff;
  const fits = (one: Staff) => wrongOrnaments(written.length, one) === null && wrongOrnamentKeys(written, one) === null;
  const placed = signs.map(([at, sign]): [number, S] => [sign === 'rolled' ? strikes.find((strike) => strike.includes(at))?.[0] ?? at : at, sign]);
  return { signs: placed.filter((said) => !isOrnamentSign(said[1]) || fits({ ...rest, signs: [said] })), graces: graces.filter((said) => fits({ ...rest, signs: placed.filter(([at]) => at === said[0]), graces: [said] })) };
}

type Played = Pick<LessonItem, 'path' | 'lengths' | 'signs' | 'given'>;

/** The keys played for one sign on the staff, by the place of any of them: its first and its last; null for a note played as it is written. */
export function ornamentOf(item: Played, at: number): { from: number; to: number; sign: OrnamentSign | 'grace' } | null {
  const { path, lengths, given } = item;
  if (!path || !lengths || path[at] === undefined) return null;
  const head = path[at], rolls = given && strikesOf(given.reduce((sum, n) => sum + n, 0), given).find((strike) => strike.includes(head));
  const rolled = rolls && signsAt(item, rolls[0]!).includes('rolled') ? rolls : null;
  const mine = (i: number) => (rolled ? rolled.includes(path[i]!) : path[i] === head);
  let from = at, to = at;
  while (from > 0 && mine(from - 1)) from--;
  while (to < path.length - 1 && mine(to + 1)) to++;
  return from === to ? null : { from, to, sign: rolled ? 'rolled' : signsAt(item, head)[0] ?? 'grace' };
}

/** The key of an ornament that the next one follows at once: not its last, which is held or leads on, nor the note a slide leaves. */
export function isQuick(item: Played, at: number): boolean {
  const ornament = ornamentOf(item, at);
  return ornament !== null && at < ornament.to && (ornament.sign !== 'gliss' || at > ornament.from);
}

/**
 * Where in the answer key `midi` stands when it plays a trill longer or shorter than the lesson counts it, which is the player's to choose: the
 * other note again after its last, or the note after it once three are played; null where neither is so.
 */
export function trillGoesTo(item: Pick<LessonItem, 'answer'> & Played, played: number, midi: number): number | null {
  const trill = played > 0 ? ornamentOf(item, played - 1) : null;
  if (trill?.sign !== 'trill' || item.answer[played] === midi) return null;
  const next = trill.to + 1;
  if (played === next) return item.answer[trill.to - 1] === midi ? trill.to - 1 : null;
  return played - trill.from >= 3 && item.answer[next] === midi ? next : null;
}

/** The names of grace notes, each moved; null where one cannot be written there. */
export const movedGraces = (names: string, move: (note: Spelling) => Spelling | null): string | null => {
  const moved = names.split(' ').map((name) => move(parseNoteName(name)));
  return moved.includes(null) ? null : moved.map((note) => noteName(note!)).join(' ');
};
