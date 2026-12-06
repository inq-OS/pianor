import type { DayString, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { ALL_WEEKDAYS, castSettingOf, DEFAULT_NEEDINESS, NEEDINESS, neededShare, setCast, type CastHolder, type CastSetting } from '../../core/island/cast';
import type { PresenceRules } from '../../core/island/presenceRules';
import { recallWanderer, sendWanderer, type WandererRules } from '../../core/island/wanderer';
import { WEEK_ORDER } from './testsForm';

/**
 * Setting the cast for a player (ft_1_37): a character on or off, its weekdays, how often it comes, the piece it teaches in
 * place of its own and its neediness; a wanderer's piece and neediness, and sending it for today. Every press changes the
 * draft the page shows; Save keeps it (d286). Pure; `TeacherCastScene` draws it. The admin's character dashboard sets the
 * device's defaults with the same functions (ft_1_50): `base` is the setting under the one changed (the admin's under the
 * teacher's), and a value that is the base's again is dropped, so the layer keeps only what differs from the one under it.
 */

export type CastKind = 'character' | 'wanderer';
/** `hard`: how hard the piece it plays is, with Easier and Harder (the admin's dashboard only, ft_1_50). */
export type CastLine = 'on' | 'days' | 'often' | 'piece' | 'hard' | 'needy' | 'send';

/** The lines of a character's or a wanderer's page, top to bottom. A wanderer comes only when sent: no days or chance. */
export function castLines(kind: CastKind): CastLine[] {
  return kind === 'character' ? ['on', 'days', 'often', 'piece', 'needy'] : ['on', 'piece', 'needy', 'send'];
}

/** How often in whole per cent, stepped by 10, from 10 to 100. */
const OFTEN = { min: 10, max: 100 } as const;

export interface CastFormRules {
  readonly presence: Pick<PresenceRules, 'appearChance'>;
  readonly wanderers: Pick<WandererRules, 'share'>;
  /** A tug's level shares, 1 to 3 (content/challenge/rules.json). */
  readonly tugShares: readonly number[];
}

/** What the page shows for one of the cast. `shares`: what a play needs at this neediness, in whole per cent (per tug level for a character). */
export function castValues(curriculum: CastHolder, id: string, kind: CastKind, today: DayString, rules: CastFormRules, base: CastSetting = {}): {
  on: boolean; days: number[]; often: number; piece: PieceId | undefined; needy: number; shares: number[]; sent: boolean;
} {
  const set = castSettingOf(curriculum, id, rules.presence, base);
  const shares = kind === 'character' ? rules.tugShares : [rules.wanderers.share];
  return {
    on: set.on,
    days: WEEK_ORDER.filter((d) => set.weekdays.includes(d)),
    often: Math.round(set.chance * 100),
    piece: set.piece,
    needy: set.neediness,
    shares: shares.map((share) => Math.round(neededShare(share, set.neediness) * 100)),
    sent: sentToday(curriculum, id, today),
  };
}

export function toggleOn<T extends CastHolder>(curriculum: T, id: string, base: CastSetting = {}): T {
  const under = base.on ?? true;
  const next = !(curriculum.cast?.characters?.[id]?.on ?? under);
  return setCast(curriculum, id, { on: next === under ? undefined : next });
}

export function toggleCastDay<T extends CastHolder>(curriculum: T, id: string, weekday: number, base: CastSetting = {}): T {
  const under = base.weekdays ?? ALL_WEEKDAYS;
  const days = curriculum.cast?.characters?.[id]?.weekdays ?? under;
  const next = [...(days.includes(weekday) ? days.filter((d) => d !== weekday) : [...days, weekday])].sort((a, b) => a - b);
  const same = next.length === under.length && under.every((d) => next.includes(d));
  return setCast(curriculum, id, { weekdays: same ? undefined : next });
}

export function stepChance<T extends CastHolder>(curriculum: T, id: string, by: number, rules: Pick<PresenceRules, 'appearChance'>, base: CastSetting = {}): T {
  const now = Math.round(castSettingOf(curriculum, id, rules, base).chance * 100);
  const next = Math.min(OFTEN.max, Math.max(OFTEN.min, Math.round((now + by) / 10) * 10));
  return setCast(curriculum, id, { chance: next === Math.round((base.chance ?? rules.appearChance) * 100) ? undefined : next / 100 });
}

export function stepNeediness<T extends CastHolder>(curriculum: T, id: string, by: number, base: CastSetting = {}): T {
  const under = base.neediness ?? DEFAULT_NEEDINESS;
  const now = curriculum.cast?.characters?.[id]?.neediness ?? under;
  const next = Math.min(NEEDINESS.max, Math.max(NEEDINESS.min, now + by));
  return setCast(curriculum, id, { neediness: next === under ? undefined : next });
}

/** The piece it teaches (a character) or asks for (a wanderer); undefined is the one under it: its own, or a learned one. */
export function withPiece<T extends CastHolder>(curriculum: T, id: string, piece: PieceId | undefined, base: CastSetting = {}): T {
  return setCast(curriculum, id, { piece: piece === base.piece ? undefined : piece });
}

export function sentToday(curriculum: CastHolder, id: string, today: DayString): boolean {
  return (curriculum.cast?.sent ?? []).some((s) => s.wanderer === id && s.day === today);
}

/** Sends the wanderer for today, or takes the sending back. */
export function toggleSend(curriculum: Curriculum, id: string, today: DayString): Curriculum {
  return sentToday(curriculum, id, today) ? recallWanderer(curriculum, id, today) : sendWanderer(curriculum, id, today);
}

/** One member's settings and sendings as plain text, the same for the same contents (an empty setting is none). */
function memberKey(curriculum: CastHolder, id: string): string {
  const set = curriculum.cast?.characters?.[id] ?? {};
  const sent = (curriculum.cast?.sent ?? []).filter((s) => s.wanderer === id).map((s) => `${s.day}:${s.piece ?? ''}`).sort();
  return JSON.stringify([Object.entries(set).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)), sent]);
}

function memberIds(...curricula: CastHolder[]): string[] {
  const ids = new Set<string>();
  for (const c of curricula) {
    for (const id of Object.keys(c.cast?.characters ?? {})) ids.add(id);
    for (const s of c.cast?.sent ?? []) ids.add(s.wanderer);
  }
  return [...ids].sort();
}

/** The members whose settings differ between what is saved and the draft, by their contents (ft_1_37.AC10). */
export function changedMembers(saved: CastHolder, draft: CastHolder): string[] {
  return memberIds(saved, draft).filter((id) => memberKey(saved, id) !== memberKey(draft, id));
}

/** Whether the draft holds anything the saved curriculum does not. */
export function castChanged(saved: CastHolder, draft: CastHolder): boolean {
  return changedMembers(saved, draft).length > 0;
}
