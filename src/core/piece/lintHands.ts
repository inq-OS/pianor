/** Warnings about what the two hands do to each other, and about finger numbers a student cannot read on from (au05). Pure. */
import { noteName, pulseTicks, meterAt, type ChartNote } from '../chart/index.ts';
import { tiedEnds, tieLinks } from '../chart/ties.ts';
import { unreadFingers } from '../fingering/unread.ts';
import type { LintContext, PlayNote } from './lintRules.ts';

const name = (n: ChartNote) => noteName(n.spelling);

/** A note as struck, with the end of its last tied note. */
type Struck = PlayNote & { end: number };

/** The struck notes of each hand (a tied note once), and the hand of a note. */
function struckHands({ chart, playTracks, playNotes }: LintContext): { right: Struck[]; left: Struck[] } {
  const links = tieLinks(chart, new Set(playTracks.keys()));
  const ends = tiedEnds(chart, links);
  const struck = playNotes.filter((e) => !links.continuations.has(e.index)).map((e) => ({ ...e, end: ends[e.index]! }));
  const of = (hand: 'RH' | 'LH') => struck.filter((e) => playTracks.get(e.note.track)!.hand === hand);
  return { right: of('RH'), left: of('LH') };
}

/** A key one hand strikes while the other still holds it: the held note must be let go early. A staccato one is long up. */
export function checkHeldKeys(context: LintContext): void {
  const { right, left } = struckHands(context);
  const strikes = [...right.map((e) => ({ e, others: left, hand: 'right', other: 'left' })), ...left.map((e) => ({ e, others: right, hand: 'left', other: 'right' }))];
  for (const { e, others, hand, other } of strikes) {
    const held = others.find((o) => o.note.midi === e.note.midi && o.note.tick < e.note.tick && o.end > e.note.tick && !o.note.articulations?.includes('staccato'));
    if (held) context.warn('held-key', `the ${hand} hand strikes ${name(e.note)} while the ${other} hand still holds it; end the held note before this one`, { note: e.index });
  }
}

/** A half step and a minor ninth, in half steps; octaves wider the two notes hardly touch. */
const RUBS: readonly number[] = [1, 13];

/** The two hands striking a half step or a minor ninth together, with nothing else sounding, for a beat or more. */
export function checkRubs(context: LintContext): void {
  const { chart, warn } = context;
  const { right, left } = struckHands(context);
  const all = [...right, ...left];
  for (const a of right) {
    for (const b of left) {
      if (a.note.tick !== b.note.tick || !RUBS.includes(Math.abs(a.note.midi - b.note.midi))) continue;
      const beat = pulseTicks(meterAt(chart.meterMap, a.note.tick), chart.ppq);
      const sounding = all.filter((e) => e.note.tick <= a.note.tick && e.end > a.note.tick).length;
      if (sounding === 2 && Math.min(a.end, b.end) - a.note.tick >= beat) warn('rub', `the hands strike ${name(a.note)} and ${name(b.note)} together, a half step or a minor ninth apart, with no other note to soften them`, { note: a.index });
    }
  }
}

/** Numbers that leave the student without a finger, or on the one just used (`unreadFingers`). */
export function checkUnreadFingers({ chart, warn }: LintContext): void {
  for (const u of unreadFingers(chart)) {
    const n = chart.notes[u.note]!;
    if (u.kind === 'same') warn('finger-repeated', `finger ${u.finger} plays ${name(n)} right after ${name(chart.notes[u.from]!)}, the key beside it; another finger keeps the line joined`, { note: u.note });
    else warn('finger-missing', u.kind === 'start' ? `this hand has finger numbers, but its first note ${name(n)} has none` : `no finger for ${name(n)}: it lies outside the five keys under the hand after the last number; write one`, { note: u.note });
  }
}
