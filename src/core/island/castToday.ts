/**
 * Who stands where today for a player (ft_1_37 slice 3): the characters presence picks (ft_1_25, with the teacher's cast)
 * in the scenes that are open, and the wanderers here today with the piece each asks for; and the wanderer's play heard
 * from the practice log. Pure: the scene reads the save documents and hands them in.
 */
import type { AilmentNeed } from '../ailment/ailment';
import type { CharacterDef } from '../character/character';
import type { CharacterId, DayString, PieceId, SceneId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { wholePiecePlays } from '../curriculum/fromLog';
import type { PracticeLog } from '../progression/practiceLog';
import { practiceMinutes } from '../progression/practiceTime';
import { helperToday, type Helper } from '../plans/helper';
import { castSettingOf } from './cast';
import { FAIR_RULES, fairGoers } from './fairDay';
import { FIRE_RULES, type FireBook, type FireHere } from './fireEvening';
import { PLAIN_OUTING, type Outing } from './habits';
import { jamsOn, type Jam, type JamHere } from './jams';
import { keptAlone, STORM_RULES, stormEvening, type LoneEvening } from './stormEvening';
import { rainyEvening, styleEvening } from './styleEvening';
import { mayStandIn, type Haunt } from './haunts';
import { presentAt } from './castHours';
import { COMPANY_RULES, levelWith, type Company } from './company';
import { companyOf, fireOf, mayPlayIn, presence, type PresenceRules } from './presenceRules';
import { playedFor, wandererPiece, wanderersAlone, wanderersToday, type WandererRules } from './wanderer';
import type { WorldState } from './worldState';

export interface CastTodayInput {
  readonly day: DayString;
  readonly log: PracticeLog;
  /** The player's local calendar day of an ISO time. */
  readonly dayOf: (iso: string) => DayString;
  readonly characters: readonly CharacterDef[];
  readonly world: WorldState;
  readonly curriculum: Curriculum;
  /** The scenes open to this player (ft_1_19). */
  readonly openScenes: readonly Haunt[];
  /** The pieces this player has learned (ft_1_32), for a wanderer that asks for one. */
  readonly learned: readonly PieceId[];
  /** The minute of the player's day now: a character stands in its scene only inside its hours (ft_1_50.AC8); absent, the whole day. */
  readonly minute?: number;
  /** What the student's walk out is settled by (ft_1_25.AC8); absent, a plain day's first. */
  readonly outing?: Outing | undefined;
  /** The player's id: with it the helper the teacher sent (ft_1_55) is placed; absent, none. */
  readonly player?: string;
  /** The needs the student can answer (ft_1_73): a wanderer comes by itself only with one of them; absent, only when sent. */
  readonly answers?: ReadonlySet<AilmentNeed> | undefined;
  /** Who plays and what, for an evening by the fire (ft_1_82 rule 22); absent, there is none. */
  readonly fireBook?: FireBook | undefined;
  /** Who can keep the rhythm where friends meet to play (ft_1_82 rule 27), the best at it first; absent, nobody meets. */
  readonly rhythm?: readonly CharacterId[] | undefined;
  /** The ballads one alone can play, for a stormy evening (ft_1_82 rule 23); absent, there is none. */
  readonly ballads?: readonly string[] | undefined;
  /** The tunes in a style there are, for an evening in one (ft_1_82 rule 24); absent, there is none. */
  readonly styles?: readonly string[] | undefined;
}

export interface CastToday {
  /** Each character standing in a scene today, by its scene. */
  readonly characters: Readonly<Record<CharacterId, string>>;
  /** Each character picked for today in an open scene, inside its hours or not (`inHours`). */
  readonly picked: Readonly<Record<CharacterId, string>>;
  /** Each wanderer sent for today or come by itself: its scene and the piece it asks for (none for one a power user brought, ft_Y_20.AC9). */
  readonly wanderers: Readonly<Record<string, { readonly scene: string; readonly piece?: PieceId }>>;
  /** The teacher's helper standing in a scene of Keri today (ft_1_55, d354): never in the room. */
  readonly helper: { readonly helper: Helper; readonly scene: string } | null;
  /** The evening by the fire (ft_1_82 rule 22); absent, there is none. */
  readonly fire?: FireHere;
  /** The stormy evening one plays through alone (ft_1_82 rule 23), or one in a style, alone or with a partner (rule 24); absent, there is none. */
  readonly lone?: LoneEvening;
  /** Where friends meet to play (ft_1_82 rule 27), the fullest place first; absent, nowhere. */
  readonly jams?: readonly JamHere[];
}

/** The picked characters whose hours hold `minute` of `day` (ft_1_50.AC8): who stands in a scene as a window opens and closes. */
export function inHours(picked: CastToday['picked'], curriculum: Curriculum, day: DayString, minute: number, rules: PresenceRules): Record<CharacterId, string> {
  return Object.fromEntries(Object.entries(picked).filter(([id]) => presentAt(castSettingOf(curriculum, id, rules), id, day, minute)));
}

/** Who stands where while `kept` (a character the student is with, ft_1_73) stays in its scene of `picked`, its hours over or not. */
export function keptStanding(characters: CastToday['characters'], picked: CastToday['picked'], kept: CharacterId | null): CastToday['characters'] {
  const scene = kept === null ? undefined : picked[kept];
  return kept === null || scene === undefined ? characters : { ...characters, [kept]: scene };
}

/**
 * Who stands in another place than `here` at this minute (ft_1_22.AC15), the wanderers too, by its scene. Nobody once the day the
 * cast was read for is over, and nobody of `shown`, who stand before the student whatever the day says (a power user sees all).
 */
export function standingElsewhere(cast: CastToday, curriculum: Curriculum, read: DayString, now: { readonly day: DayString; readonly minute: number }, here: { readonly scene: string; readonly shown: ReadonlySet<string> }, rules: PresenceRules): { readonly id: string; readonly scene: string }[] {
  if (now.day !== read) return [];
  const wanderers = Object.entries(cast.wanderers).map(([id, { scene }]) => ({ id, scene }));
  const characters = Object.entries(inHours(cast.picked, curriculum, now.day, now.minute, rules)).map(([id, scene]) => ({ id, scene }));
  return [...characters, ...wanderers].filter(({ id, scene }) => scene !== here.scene && !here.shown.has(id));
}

/** Whether `id` is out today by its own draw, wherever that is: the day's unwell one is found among these, so an evening whose music brings others changes nothing of it (ft_1_73.AC2). */
export function comesToday({ picked, fire, lone, jams }: Pick<CastToday, 'picked' | 'fire' | 'lone' | 'jams'>, id: CharacterId): boolean {
  return picked[id] !== undefined && !jams?.some(({ guests }) => guests.includes(id)) && !fire?.guests.includes(id) && !(lone?.guest && lone.who === id) && !(lone?.partnerGuest && lone.partner === id);
}

/** The evening of music that calls the traveler today (ft_1_82 rules 23, 24), and who plays at the band's fair: settled as the student sets out. */
function eveningOf(input: CastTodayInput, rules: PresenceRules, company: Company | null): { readonly evening: Omit<LoneEvening, 'guest'> | null; readonly fair: readonly CharacterId[] } {
  const outing = input.outing ?? PLAIN_OUTING, island = { curriculum: input.curriculum, open: input.openScenes };
  const mayJoin = (id: CharacterId, scene: SceneId) => (!company || (company.together.has(id) && company.together.has(STORM_RULES.who))) && input.characters.some((def) => def.id === id && mayPlayIn(def, scene, input, outing, rules));
  const styles = input.styles ?? [], ballad = stormEvening(input.day, outing.moment, input.ballads ?? [], island);
  const music = ballad ? rainyEvening(input.day, ballad, outing.moment, styles) : styleEvening(input.day, outing.moment, styles, { ...island, mayJoin });
  // nor one who plays on the plaza with the band that day, or whose hours are over as the student sets out: settled then, so nobody moves while they are out
  const fair = fairGoers(input, rules);
  const evening = music && !fair.includes(music.who) && (outing.minute === undefined || presentAt(castSettingOf(input.curriculum, music.who, rules), music.who, input.day, outing.minute)) ? music : null;
  return { evening, fair };
}

/** Where friends meet today but for those `evening` calls, the band at its `fair` and whoever plays by the fire (ft_1_82 rule 27). */
function jamsFor(input: CastTodayInput, rules: PresenceRules, company: Company | null, evening: Omit<LoneEvening, 'guest'> | null, fair: readonly CharacterId[]): Jam[] {
  const outing = input.outing ?? PLAIN_OUTING, { played, moment, level = 1 } = outing, { rhythm, fireBook } = input;
  if (!company || !played || !rhythm || !fireBook) return [];
  const fire = fireOf(input, outing, rules), busy = new Set<CharacterId | undefined>([...fair, ...(fire?.who ?? []), evening?.who, evening?.partner]);
  const taken = new Set<SceneId | undefined>([fair.length > 0 ? FAIR_RULES.scene : undefined, fire ? FIRE_RULES.scene : undefined, evening?.scene]);
  const friends = new Map([...company.together].filter((id) => fireBook.musicians.has(id) && !busy.has(id)).map((id) => [id, levelWith(played, id)]));
  return jamsOn({
    day: input.day, moment, level, friends, from: COMPANY_RULES.together, rhythm, scenes: input.openScenes.map(({ id }) => id).filter((id) => !taken.has(id)),
    others: company.order.slice(0, company.most).filter((id) => !company.together.has(id)).map((id) => input.openScenes.flatMap(({ id: scene }) => (input.characters.some((def) => def.id === id && mayStandIn(def, scene)) ? [scene] : []))),
    mayPlay: (id, scene) => input.characters.some((def) => def.id === id && mayPlayIn(def, scene, input, outing, rules, true)),
  });
}

/** What music there is today: the evening that calls the traveler, unless they are to be alone and friends could not meet without them, and where those meet. */
function musicToday(input: CastTodayInput, rules: PresenceRules, company: Company | null): ReturnType<typeof eveningOf> & { readonly jams: readonly Jam[] } {
  const { evening, fair } = eveningOf(input, rules, company), jams = jamsFor(input, rules, company, evening, fair);
  const instead = evening && evening.partner === undefined && jams.length === 0 ? jamsFor(input, rules, company, null, fair) : [];
  return instead.length > 0 ? { evening: null, fair, jams: instead } : { evening, fair, jams };
}

export function castToday(input: CastTodayInput, rules: { readonly presence: PresenceRules; readonly wanderers: WandererRules }): CastToday {
  const minutes = practiceMinutes(input.log, input.day, input.dayOf);
  const company = companyOf(input, input.outing ?? PLAIN_OUTING, rules.presence), { evening, fair, jams } = musicToday(input, rules.presence, company);
  // nobody else is where one wants to be alone
  const openScenes = input.openScenes.filter(({ id }) => id !== keptAlone(evening));
  const today = presence({
    day: input.day, practiceMinutes: minutes.total, practiceMinutesToday: minutes.today, characters: input.characters, openScenes,
    world: input.world, curriculum: input.curriculum, statuses: [],
    outing: input.outing, fireBook: input.fireBook, jams, ...(evening ? { alone: evening.who } : {}), ...(evening?.partner === undefined ? {} : { partner: { id: evening.partner, scene: evening.scene } }),
  }, rules.presence);
  const picked: Record<CharacterId, string> = {};
  for (const [id, c] of Object.entries(today.characters)) {
    if (c.where.at === 'scene') picked[id] = c.where.scene;
  }
  const lone = evening && { ...evening, guest: today.aloneGuest, ...(evening.partner === undefined ? {} : { partnerGuest: today.partnerGuest }) };
  if (lone) picked[lone.who] = lone.scene;
  const characters = input.minute === undefined ? picked : inHours(picked, input.curriculum, input.day, input.minute, rules.presence);
  const wanderers: Record<string, { scene: string; piece?: PieceId }> = {};
  const { player, answers } = input;
  const visitors = (standing: CastToday['picked']) => (player === undefined || !answers ? undefined
    : wanderersAlone(input.curriculum, input.day, input.characters.filter((c) => comesToday({ picked: standing, jams: today.jams, ...(today.fire ? { fire: today.fire } : {}), ...(lone ? { lone } : {}) }, c.id)), input.world, answers, player, rules.wanderers));
  // one who comes by itself is one of as many as are out: the last of them stays away for it (ft_1_25.AC13)
  const playing = new Set([...fair, ...jams.flatMap(({ who }) => who), ...(today.fire?.who ?? []), ...(evening ? [evening.who, evening.partner] : [])]);
  const guests = today.jams.reduce((sum, jam) => sum + jam.guests.length, 0), spare = company && Object.keys(picked).length - guests >= company.most ? company.order.slice(1).reverse().find((id) => picked[id] !== undefined && !playing.has(id)) : undefined;
  const without = Object.fromEntries(Object.entries(picked).filter(([id]) => id !== spare));
  const full = company !== null && Object.keys(without).length - guests >= company.most, alone = full ? undefined : visitors(without);
  if (spare !== undefined && alone && alone.size > 0) for (const cast of [picked, characters]) delete cast[spare];
  const roomy = openScenes.filter(({ id }) => !company || !Object.values(picked).includes(id));
  for (const [id, scene] of Object.entries(wanderersToday(input.curriculum, input.day, roomy.length > 0 ? roomy : openScenes, rules.wanderers, alone, input.outing))) {
    const piece = wandererPiece(input.curriculum, id, input.day, input.learned, alone, playedFor(input.world, id, input.day));
    if (piece !== undefined) wanderers[id] = { scene, piece };
  }
  const helper = input.player === undefined ? null : helperToday(input.curriculum, input.player, input.day, input.openScenes.map((s) => s.id));
  return { characters, picked, wanderers, helper, ...(today.fire ? { fire: today.fire } : {}), ...(lone ? { lone } : {}), ...(today.jams.length > 0 ? { jams: today.jams } : {}) };
}

/** The wanderer hears the first whole play of `piece` after `since` (ft_1_37.AC7): notes right first try of its notes; null before one. */
export function wandererPlay(log: PracticeLog, piece: PieceId, barCount: number, since: string): { right: number; notes: number; share: number } | null {
  const from = Date.parse(since);
  const run = wholePiecePlays(log, piece, barCount).find((r) => Date.parse(r[r.length - 1]!.at) > from && Date.parse(r[0]!.at) >= from);
  if (run === undefined) return null;
  const notes = run.reduce((n, b) => n + b.notes, 0);
  const right = run.reduce((n, b) => n + b.firstTry, 0);
  return { right, notes, share: notes > 0 ? right / notes : 0 };
}
