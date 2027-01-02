/**
 * What a character asks for at a press, when it has more than one thing to ask (ft_1_22.AC21): they take turns. A conversation
 * opens on the first of its asking nodes that holds, so whatever stands first in it (being unwell) would hide all that comes after
 * (the evening it invited the student to) for the whole day. What was asked at the last presses is held back until the others have
 * had their press. An answer to what the student has just done is no asking, and is never held back. Pure.
 */
import type { BandMoment } from '../band/evening';
import type { TalkFacts } from './talk';

/** The kinds of asking, in the order the conversations have them. */
const ASKINGS = ['health', 'tune', 'carry', 'band'] as const;
export type AskedKind = (typeof ASKINGS)[number];

/** What a musician says of something just done. */
const BAND_ANSWERS: ReadonlySet<BandMoment> = new Set(['joins', 'more', 'again', 'played', 'apart', 'wishFull', 'wishPlayed', 'wishApart'] satisfies BandMoment[]);

const ASKS: Record<AskedKind, (facts: TalkFacts) => boolean> = {
  health: (f) => (f.unwell ?? false) || (f.pleasure ?? false),
  tune: (f) => f.tuneMissed !== undefined,
  carry: (f) => f.carry?.moment === 'asks' || f.carry?.moment === 'arrives',
  band: (f) => f.band !== undefined && !BAND_ANSWERS.has(f.band),
};

const answers = (f: TalkFacts): boolean => (f.helped ?? false) || f.tunePlayed !== undefined || (f.band !== undefined && BAND_ANSWERS.has(f.band));

/** `facts` without an asking of that kind. */
function without(facts: TalkFacts, kind: AskedKind): TalkFacts {
  if (kind === 'health') return { ...facts, unwell: false, pleasure: false };
  const { tuneMissed, carry, band, ...rest } = facts;
  return {
    ...rest,
    ...(kind !== 'tune' && tuneMissed !== undefined ? { tuneMissed } : {}),
    ...(kind !== 'carry' && carry ? { carry } : {}),
    ...(kind !== 'band' && band !== undefined ? { band } : {}),
  };
}

/**
 * The facts of a talk with a character nobody has asked yet what it knows and teaches (ft_1_22.AC10): it asks for nothing, so its
 * talk opens on that question. An answer to what the student has just done stays.
 */
export const beforeAsked = (facts: TalkFacts): TalkFacts => (answers(facts) ? facts : ASKINGS.filter((kind) => ASKS[kind](facts)).reduce(without, facts));

/**
 * The facts a talk opens with once those of `asked`, the askings of the last presses, are held back, and the askings to
 * remember for the next press. Once each has had its turn the first comes again.
 */
export function turnAbout(facts: TalkFacts, asked: readonly AskedKind[]): { readonly facts: TalkFacts; readonly asked: readonly AskedKind[] } {
  if (answers(facts)) return { facts, asked };
  const now = ASKINGS.filter((kind) => ASKS[kind](facts));
  const left = now.filter((kind) => !asked.includes(kind)), before = left.length > 0 ? asked : [];
  const next = (left.length > 0 ? left : now)[0];
  return next === undefined ? { facts, asked: [] } : { facts: now.filter((kind) => before.includes(kind)).reduce(without, facts), asked: [...before, next] };
}
