/**
 * "Pass the ember" (ft_1_87): a tune goes round the fire in time, two bars the student's and then one of somebody else's.
 * With every round the turns move on by a bar, so in three rounds the student has played all of it twice; at the last step somebody else's bar is shared note by note; a clean round goes faster, and at the end the
 * last bar comes three times, the student's with one of the others each time. Whose bar it is, how the ember glows and what counts is decided here; how rounds follow each other in `core/turns`. Pure.
 */
import type { RoundTune } from '../boatround/index.ts';
import { PPQ } from '../chart/index.ts';
import { inLeftHand, OCTAVE, pageNotes, soundOf, TURN_BAR, type PageNote, type TurnGame, type TurnRound } from '../turns/index.ts';

/** How much the student is told. */
export interface EmberStep {
  readonly id: string;
  /** The bars of the others are written too, or only the student's own. */
  readonly page: 'whole' | 'own';
  /** The ember lies over the bar that sounds. */
  readonly ember: boolean;
  /** A bar of the others with quick notes in it is shared note by note, for who reads eighths. */
  readonly shared?: true;
}

/** From the easiest: the whole page and the ember over it, the student's bars only, and no ember: they keep the place by ear; then the page again, with bars shared note by note. The names are kept in the round log. */
export const EMBER_STEPS: readonly EmberStep[] = [
  { id: 'whole', page: 'whole', ember: true },
  { id: 'own', page: 'own', ember: true },
  { id: 'by-ear', page: 'own', ember: false },
  { id: 'shared', page: 'whole', ember: true, shared: true },
];

/**
 * `AX-3 provisional:` how many characters at most pass it round with the student, the rounds (a multiple of three, so the student plays every bar as often), the last bar's
 * turns together at the end, the coins of all of them that move on, the first pace, the glow at
 * first, at most and at least, how strongly the others play in their own bars and under the student at the end.
 */
export const EMBER_RULES = { circle: 3, rounds: 6, together: 3, toMoveOn: 5, pace: 60, glow: { first: 2, most: 5, least: 1 }, loud: { alone: 74, together: 56 } } as const;

/** The name of its rounds in the round log (core_24 rule 6). */
export const EMBER = 'pass-the-ember';
export const EMBER_BARS = 8;

/** The step to ask now, from the rounds kept: the first, and one further after each that counted; a lost one never goes back. The shared one waits until the student reads `eighths`. */
export function emberStepAfter(rounds: readonly { readonly kind: string; readonly step: string; readonly counted: boolean }[], eighths = false): EmberStep {
  const steps = EMBER_STEPS.filter((s) => eighths || !s.shared);
  let at = 0;
  for (const round of rounds) {
    if (round.kind !== EMBER) continue;
    const asked = EMBER_STEPS.findIndex((s) => s.id === round.step);
    if (asked >= 0) at = Math.max(at, round.counted ? asked + 1 : asked);
  }
  return steps[Math.min(steps.length - 1, at)]!;
}

/** Who passes it round with the student, of those at the fire: the one `asked`, then who has an instrument, then the rest, until the circle is full. */
export function circleOf<T>(asked: T, atTheFire: readonly T[], hasInstrument: (who: T) => boolean): T[] {
  const others = atTheFire.filter((who) => who !== asked);
  return [asked, ...others.filter(hasInstrument), ...others.filter((who) => !hasInstrument(who))].slice(0, EMBER_RULES.circle);
}

/** Who of those at the fire answers when the fire is pressed: the first one the student has asked what it knows and teaches (ft_1_22.AC10), who asks to pass it round; with strangers alone the first of them. */
export const askerOf = <T>(atTheFire: readonly T[], known: (who: T) => boolean): T | undefined => atTheFire.find(known) ?? atTheFire[0];

/** Every third bar is somebody else's: the student plays two of three, and the third is time to read on. */
const TURN = 3;
export const isStudents = (bar: number, round: number): boolean => (bar + round) % TURN !== 0;
/** Which of the characters by the fire plays a bar that is not the student's: by turns. */
export const whoPlays = (bar: number, round: number, characters: number): number => Math.floor((bar + round) / TURN + round) % characters;

/** The bars that can be shared: not the first or the last, which are the time to begin and to change the page and the hand. */
const canShare = (bar: number): boolean => bar > 0 && bar < EMBER_BARS - 1;

/**
 * The student's notes of a page in a round. A shared bar is one of somebody else's with quick notes in it: in the first half
 * of the rounds the student has the notes on its beats, in the later ones those between them.
 */
function studentsOwn(page: readonly PageNote[], round: number, shared: boolean): boolean[] {
  const quick = new Set(page.filter((n) => n.tick % PPQ !== 0).map((n) => n.bar)), onBeats = round < EMBER_RULES.rounds / 2;
  return page.map((n) => isStudents(n.bar, round) || (shared && canShare(n.bar) && quick.has(n.bar) && (n.tick % PPQ === 0) === onBeats));
}

/**
 * The game for a tune, with so many characters by the fire: its rounds, then the last bar over and over, one of them with the student each time. `left`:
 * the later half of the rounds and the end are the left hand's, from the bass staff. Somebody else ends the round before and
 * begins the one after, so there are two bars to change hands in; and in either hand every bar is played as often.
 */
export function emberGame(tune: RoundTune, step: EmberStep, characters: number, left = false): TurnGame {
  const right = pageNotes(tune), lower = left ? inLeftHand(right) : right;
  const rounds = Array.from({ length: EMBER_RULES.rounds }, (_, round): TurnRound => {
    const later = left && round >= EMBER_RULES.rounds / 2, page = later ? lower : right, own = studentsOwn(page, round, step.shared === true);
    return {
      page: later ? 'left' : 'tune', notes: page, bars: EMBER_BARS, loud: EMBER_RULES.loud.alone,
      whose: (note) => (own[note] ? null : whoPlays(page[note]!.bar, round, characters)),
      others: soundOf(page.filter((_, i) => !own[i])),
      whoSounds: (bar) => (isStudents(bar, round) ? null : whoPlays(bar, round, characters)),
    };
  });
  const from = (EMBER_BARS - 1) * TURN_BAR, last = lower.filter((n) => n.tick >= from);
  const end = Array.from({ length: EMBER_RULES.together }, (_, k) => last.map((n) => ({ ...n, tick: n.tick - from + k * TURN_BAR, bar: k }))).flat();
  rounds.push({
    page: 'end', notes: end, bars: EMBER_RULES.together, loud: EMBER_RULES.loud.together, whose: () => null, others: soundOf(end, left ? -OCTAVE : OCTAVE),
    // another one with the student each time
    whoSounds: (bar) => bar % characters,
  });
  return { kind: EMBER, step: step.id, rounds, coinBars: EMBER_BARS, toMoveOn: EMBER_RULES.toMoveOn, pace: EMBER_RULES.pace, guided: step.ember, whole: step.page === 'whole', ember: step.ember, lead: 'bar' };
}

/** The ember after a bar of the student's: a clean one feeds it, one with something amiss dims it, but it never goes out. */
export const glowAfter = (glow: number, clean: boolean): number => Math.min(EMBER_RULES.glow.most, Math.max(EMBER_RULES.glow.least, glow + (clean ? 1 : -1)));
