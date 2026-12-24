/**
 * "The last word" as a game (ft_1_85): the character sings a line, the student finds among the cards the line that begins
 * with the three notes it ended on, by playing them, and plays it to its end; then the character goes on from the
 * student's last three. Which line sounds, which card is out and what counts is decided here; the screen draws. Pure.
 */
import type { Random } from '../random.ts';
import { linesBeginning, startOf, WORD, wordOf, type Line, type Song, type SongRequest } from './song.ts';

/** How much the student gets of the character's line, and how alike the cards are. */
export interface LastWordStep {
  readonly id: string;
  /** The line stays written, is taken away once sung, or is never seen. */
  readonly line: 'stays' | 'goes' | 'heard';
  /** The other cards' words differ in one note only. */
  readonly alike: boolean;
}

/** From the easiest: first read, then remembered, then heard, each with words far apart and then alike. The names are kept in the round log. */
export const LAST_WORD_STEPS: readonly LastWordStep[] = [
  { id: 'seen', line: 'stays', alike: false },
  { id: 'seen-alike', line: 'stays', alike: true },
  { id: 'gone', line: 'goes', alike: false },
  { id: 'gone-alike', line: 'goes', alike: true },
  { id: 'heard', line: 'heard', alike: false },
  { id: 'heard-alike', line: 'heard', alike: true },
];

/** `AX-3 provisional:` the lines of a song (the character's and the student's by turns), the cards, and how many lines found at the first try move on to the next step. */
export const LAST_WORD_RULES = { lines: 8, cards: 3, toMoveOn: 3 };

/** The name of its rounds in the round log (core_24 rule 6). */
export const LAST_WORD = 'last-word';

/** The step to ask now, from the rounds kept: the first, and one further after each that counted; a lost one never goes back. */
export function stepAfter(rounds: readonly { readonly kind: string; readonly step: string; readonly counted: boolean }[]): LastWordStep {
  let at = 0;
  for (const round of rounds) {
    if (round.kind !== LAST_WORD) continue;
    const asked = LAST_WORD_STEPS.findIndex((s) => s.id === round.step);
    if (asked >= 0) at = Math.max(at, Math.min(LAST_WORD_STEPS.length - 1, round.counted ? asked + 1 : asked));
  }
  return LAST_WORD_STEPS[at]!;
}

const LEFT_SONG = '|left';
/** What the round log keeps as asked: the song's seed, and whether it was the left hand's. */
export const askedSong = (seed: string, { left }: Pick<SongRequest, 'left'>): string => (left ? `${seed}${LEFT_SONG}` : seed);
/** Whether the next song is the left hand's, where it can play one: when the last one was not; never the first. */
export function leftsTurn(rounds: readonly { readonly kind: string; readonly asked?: string }[]): boolean {
  const last = rounds.filter(({ kind }) => kind === LAST_WORD).at(-1);
  return last !== undefined && last.asked?.endsWith(LEFT_SONG) !== true;
}

/** The cards dealt for one of the student's lines. */
export interface Deal { readonly cards: readonly Line[]; readonly right: number }

const apart = (a: Line, b: Line) => a.reduce((sum, step, i) => sum + Math.abs(step - b[i]!), 0);

/** The words the other cards may begin with. */
function otherWords(word: Line, alike: boolean, ask: SongRequest): Line[] {
  const out: Line[] = [];
  for (let a = ask.low; a <= ask.high; a++) for (let b = ask.low; b <= ask.high; b++) for (let c = ask.low; c <= ask.high; c++) {
    const other = [a, b, c];
    const differ = other.filter((step, i) => step !== word[i]).length;
    // never one note three times over, and no step wider than the student reads
    if (differ === 0 || (a === b && b === c) || Math.max(Math.abs(a - b), Math.abs(b - c)) > Math.min(2, ask.widest)) continue;
    if (alike ? differ === 1 && apart(word, other) <= 2 : differ > 1) out.push(other);
  }
  return out;
}

/** Deals the cards for line `place` of the song: its own line and others as good, one at least beginning on the same key, so no single key tells. */
export function deal(song: Song, place: number, step: LastWordStep, ask: SongRequest, random: Random): Deal {
  const own = song.lines[place]!, word = startOf(own);
  const words = random.shuffle(otherWords(word, step.alike, ask));
  const chosen = [words.find((w) => w[0] === word[0]) ?? words[0]!];
  for (const w of words) if (chosen.length < LAST_WORD_RULES.cards - 1 && !chosen.includes(w)) chosen.push(w);
  const cards = random.shuffle([own, ...linesBeginning(chosen, place, ask, random)]);
  return { cards, right: cards.indexOf(own) };
}

/** Finding the line: how much of the word is played, the cards crossed out, and whether a wrong key was pressed. */
export interface Find { readonly deal: Deal; readonly played: number; readonly out: readonly number[]; readonly slips: number }

export const startFind = (dealt: Deal): Find => ({ deal: dealt, played: 0, out: [], slips: 0 });
export const isFound = (find: Find): boolean => find.played === WORD;
/** Found with no wrong key on the way. */
export const atFirstTry = (find: Find): boolean => isFound(find) && find.slips === 0;

/**
 * A key while the line is looked for, as a step from middle C (null: a black key). The right next note of the word goes on;
 * a wrong one begins the word again and crosses out the card it would have been right on.
 */
export function playWord(find: Find, step: number | null): Find {
  if (isFound(find)) return find;
  const own = find.deal.cards[find.deal.right]!;
  if (step === own[find.played]) return { ...find, played: find.played + 1 };
  const meant = find.deal.cards.flatMap((card, i) => (i !== find.deal.right && !find.out.includes(i) && String(card.slice(0, find.played + 1)) === String([...own.slice(0, find.played), step]) ? [i] : []));
  // the wrong key may be the word begun again
  return { ...find, played: step === own[0] ? 1 : 0, slips: find.slips + 1, out: [...find.out, ...meant] };
}

/** The cards that still can be the one, by what is played of the word: the others stand back. */
export function stillOpen(find: Find): number[] {
  const own = find.deal.cards[find.deal.right]!;
  return find.deal.cards.flatMap((card, i) => (!find.out.includes(i) && String(card.slice(0, find.played)) === String(own.slice(0, find.played)) ? [i] : []));
}

/** Whether every line but the first begins with the last word of the one before: the rule of the game, for the tests. */
export const isChain = (lines: readonly Line[]): boolean => lines.every((line, i) => i === 0 || String(startOf(line)) === String(wordOf(lines[i - 1]!)));

/** What the round log keeps of a song: the student's lines asked, those found at the first try, the wrong keys while finding. */
export function roundOf(step: LastWordStep, finds: readonly Find[], left: boolean): { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: true } {
  const right = finds.filter(atFirstTry).length;
  return { kind: LAST_WORD, step: step.id, of: finds.length, right, wrong: finds.reduce((sum, f) => sum + f.slips, 0), counted: !left && right >= LAST_WORD_RULES.toMoveOn, ...(left ? { left: true as const } : {}) };
}
