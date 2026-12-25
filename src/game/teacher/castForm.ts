import type { DayString, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { turned, type Dial, type Dials, type Nature } from '../../core/character/nature';
import { ALL_WEEKDAYS, castSettingOf, DEFAULT_NEEDINESS, NEEDINESS, exchangeRulesFor, neededShare, setCast, type CastHolder, type CastSetting, type HourWindow } from '../../core/island/cast';
import { hoursOn, JITTER_STEPS, setHour } from '../../core/island/castHours';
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
/**
 * `when`: its days, hours, how often and the variance in one line, opening the week's grid (ft_1_50.AC8);
 * `hard`: how hard the piece it plays is, with Easier and Harder (the admin's dashboard only, ft_1_50);
 * `nature`: how it plays into the music, opening its dials (the admin's dashboard only, ft_1_82 rule 3).
 */
export type CastLine = 'on' | 'when' | 'piece' | 'hard' | 'nature' | 'needy' | 'send';

/** The lines of a character's or a wanderer's page, top to bottom. A wanderer comes when sent, or by itself with an ailment (ft_1_73): no days, hours or chance. */
export function castLines(kind: CastKind): CastLine[] {
  return kind === 'character' ? ['on', 'when', 'piece', 'needy'] : ['on', 'piece', 'needy', 'send'];
}

/** How often in whole per cent, stepped by 10, from 10 to 100. */
const OFTEN = { min: 10, max: 100 } as const;

export interface CastFormRules {
  readonly presence: Pick<PresenceRules, 'appearChance'>;
  readonly wanderers: Pick<WandererRules, 'share'>;
  /** The wrong key that loses an answer to a character (`EXCHANGE_RULES`). */
  readonly wrongToLose: number;
}

/** What the page shows for one of the cast. `needs`: at this neediness, the wrong key that loses an answer to a character (`✗2`), or the share right a wanderer needs (`80%`). */
export function castValues(curriculum: CastHolder, id: string, kind: CastKind, today: DayString, rules: CastFormRules, base: CastSetting = {}): {
  on: boolean; days: number[]; hours: Record<number, HourWindow[]>; jitter: number; often: number; piece: PieceId | undefined; needy: number; needs: string; sent: boolean;
} {
  const set = castSettingOf(curriculum, id, rules.presence, base);
  return {
    on: set.on,
    days: WEEK_ORDER.filter((d) => set.weekdays.includes(d)),
    hours: Object.fromEntries(WEEK_ORDER.map((d) => [d, hoursOn(set, d)])),
    jitter: set.jitter,
    often: Math.round(set.chance * 100),
    piece: set.piece,
    needy: set.neediness,
    needs: kind === 'character' ? `✗${exchangeRulesFor(rules, set.neediness).wrongToLose}` : `${Math.round(neededShare(rules.wanderers.share, set.neediness) * 100)}%`,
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

/** Days as text, the same for the same days in any order. */
function daysKey(days: readonly number[]): string {
  return [...days].sort((a, b) => a - b).join(',');
}

/** Hours as text, the same for the same windows whatever order the days were set in. */
function hoursKey(hours: CastSetting['hours']): string {
  return JSON.stringify(Object.entries(hours ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * One hour of a weekday set on or off in the week's grid (ft_1_50.AC8): a drag sets every hour it crosses the same way.
 * The days and the hours stay this layer's only while they differ from the ones under it.
 */
export function paintCastHour<T extends CastHolder>(curriculum: T, id: string, weekday: number, hour: number, on: boolean, base: CastSetting = {}): T {
  const own = curriculum.cast?.characters?.[id] ?? {};
  const weekdays = own.weekdays ?? base.weekdays;
  const hours = own.hours ?? base.hours;
  const next = setHour({ ...(weekdays ? { weekdays } : {}), ...(hours ? { hours } : {}) }, weekday, hour, on);
  return setCast(curriculum, id, {
    weekdays: daysKey(next.weekdays ?? ALL_WEEKDAYS) === daysKey(base.weekdays ?? ALL_WEEKDAYS) ? undefined : next.weekdays ?? [...ALL_WEEKDAYS],
    hours: hoursKey(next.hours) === hoursKey(base.hours) ? undefined : next.hours ?? {},
  });
}

/** The variance a step along `JITTER_STEPS` (ft_1_50.AC9), from none to the most. */
export function stepJitter<T extends CastHolder>(curriculum: T, id: string, by: -1 | 1, base: CastSetting = {}): T {
  const under = base.jitter ?? 0;
  const now = curriculum.cast?.characters?.[id]?.jitter ?? under;
  const at = JITTER_STEPS.findIndex((step) => step >= now);
  const next = JITTER_STEPS[Math.min(JITTER_STEPS.length - 1, Math.max(0, (at < 0 ? JITTER_STEPS.length - 1 : at) + by))]!;
  return setCast(curriculum, id, { jitter: next === under ? undefined : next });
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

/** One of its dials turned (ft_1_82 rule 3); one back at the character's `own` is dropped. */
export function withDial<T extends CastHolder>(curriculum: T, id: string, dial: Dial, value: number, own: Dials): T {
  return setCast(curriculum, id, { nature: turned(curriculum.cast?.characters?.[id]?.nature, dial, value, own) });
}

/** Every dial as in `nature`: the saved ones, or none for the character's own. */
export function withNature<T extends CastHolder>(curriculum: T, id: string, nature?: Nature): T {
  return setCast(curriculum, id, { nature });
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
