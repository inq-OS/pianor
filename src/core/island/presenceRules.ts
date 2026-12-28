/**
 * Who is where today (ft_1_25; contract A.9): one pure function from the player's practice, world document and
 * curriculum to every character's whereabouts, with a seeded daily draw, so the same day gives the same answer. Numbers
 * in content/world/presence.json. AX-3 provisional until the students have played it.
 */
import { z } from 'zod';
import { hostsWon } from '../band/evening';
import type { CharacterDef } from '../character/character';
import type { CharacterId, DayString, SceneId, StringKey } from '../contracts';
import { strings } from '../text/strings';
import { dayNumber } from '../curriculum/evaluate';
import { castSettingOf, mayComeOn } from './cast';
import { presentAt } from './castHours';
import { companyOn, type Company } from './company';
import { Random } from '../random';
import { FAIR_RULES, fairGoers } from './fairDay';
import { FIRE_RULES, fireEvening, type FireEvening } from './fireEvening';
import { onOuting, PLAIN_OUTING, type Outing } from './habits';
import { mayStandIn, sceneAt } from './haunts';
import type { Jam, JamHere } from './jams';
import type { Presence, PresenceInput, Whereabouts } from './presence';
import { toldSince } from '../dialogue/recall';
import { teacherDays } from './teacher';
import type { MetRecord, WorldState } from './worldState';

export const presenceRulesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  /** The chance an eligible character turns up on a day (d132: not at once, not every day). */
  appearChance: z.number().min(0).max(1),
  /** At most this many days in a row away once eligible (ft_1_25.AC2). */
  maxDaysAway: z.int().min(0),
  /** The boat is on the map this many days before a deadline, coming in from 0 to 1 on the day (ft_1_25.AC4). */
  boatDays: z.int().min(1),
  /** Characters who are ready but come only once a teacher switches them on (ft_1_25.AC11). */
  offAtFirst: z.array(z.string()),
});

export type PresenceRules = z.infer<typeof presenceRulesSchema>;

export function parsePresenceRules(raw: unknown): PresenceRules {
  return presenceRulesSchema.parse(raw);
}

/** The defaults; content/world/presence.json holds the same (a test keeps them equal). */
export const DEFAULT_PRESENCE_RULES: PresenceRules = {
  schemaVersion: 1,
  note: 'AX-3 provisional (ft_1_25). appearChance: the chance an eligible character turns up on a day; maxDaysAway: at most that many days in a row away once eligible (AC2); boatDays: the teacher\'s boat is on the map that many days before a deadline (AC4); offAtFirst: characters who are ready but come only once a teacher switches them on (AC11).',
  appearChance: 1,
  maxDaysAway: 2,
  boatDays: 7,
  offAtFirst: ['border-guard'],
};

/** The seeded draw of a character on a day: the same everywhere, independent of every other character and day. */
function draw(character: CharacterId, day: number): Random {
  return Random.derive('presence', character, day);
}

function dayString(n: number): DayString {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Whether a character may be met today: enough practice minutes in total (d132). One who comes to hear the student's band (`meet.evening`, ft_1_83) waits until that evening is among `eveningsPlayed`.
 */
export function eligible(def: CharacterDef, practiceMinutes: number, eveningsPlayed: readonly CharacterId[] = []): boolean {
  if (def.kind === 'teacher') return false;
  if (practiceMinutes < def.meet.practiceMinutes) return false;
  if (def.meet.evening !== undefined && !eveningsPlayed.includes(def.meet.evening)) return false;
  return true;
}

/** How many longest waits back `turnsUp` looks for a day the draw came up: at any chance the teacher can set, one is found long before. */
const WAITS_BACK = 20;

/**
 * Whether an eligible character turns up on day `n`: its draw comes up, or it has been away for `maxDaysAway` of its days
 * (so it is never away longer, ft_1_25.AC2). A day it comes for the wait starts the wait again: counted from the last day
 * its draw came up, it comes on every `maxDaysAway + 1`th of its days until the draw comes up again, so it comes about as
 * often as it is set to (ft_1_37.AC3). Eligibility of the days before is not known here and not needed.
 */
export function turnsUp(
  character: CharacterId, n: number, rules: Pick<PresenceRules, 'appearChance' | 'maxDaysAway'>, mayCome: (day: number) => boolean = () => true,
): boolean {
  if (!mayCome(n)) return false;
  if (draw(character, n).chance(rules.appearChance)) return true;
  // only the days it may come count toward the longest wait (ft_1_37.AC2); a week holds at least one when today is one
  const every = rules.maxDaysAway + 1, most = every * WAITS_BACK;
  let counted = 0;
  for (let back = 1; counted < most && back <= most * 7; back++) {
    if (!mayCome(n - back)) continue;
    counted++;
    if (draw(character, n - back).chance(rules.appearChance)) break;
  }
  return counted % every === 0;
}

/**
 * The longest wait in its own days for a character turning up with `chance` (ft_1_37.AC3): `maxDaysAway` at the default
 * chance, stretched as the teacher's chance falls, so a rare character is not forced in so often that it comes more than a
 * common one. AX-3 provisional.
 */
export function longestWait(chance: number, rules: Pick<PresenceRules, 'appearChance' | 'maxDaysAway'>): number {
  if (chance === rules.appearChance || chance <= 0) return chance <= 0 ? 0 : rules.maxDaysAway;
  // rounded to a thousandth first, so 3 x 0.5 / 0.3 is 5 days and not 5.0000001 made 6
  return Math.ceil(Math.round((rules.maxDaysAway * rules.appearChance * 1000) / chance) / 1000);
}

/** The teacher's boat from the next deadline (or asked-for test day, `teacherDays`) on or after today: null with none within `boatDays`, 1 on the day (AC4). */
export function teacherBoat(day: DayString, deadlines: readonly DayString[], rules: Pick<PresenceRules, 'boatDays'>): Presence['teacherBoat'] {
  const today = dayNumber(day);
  const ahead = deadlines.map(dayNumber).filter((d) => d >= today);
  if (ahead.length === 0) return null;
  const until = Math.min(...ahead) - today;
  if (until > rules.boatDays) return null;
  return { progress: (rules.boatDays - until) / rules.boatDays };
}

/** The teacher's id in heads-ups (ft_1_27.AC1: only one exists). */
export const TEACHER_ID: CharacterId = 'teacher';

/**
 * Kiur's heads-up about a character in a scene (ft_1_25.AC5): its own line for that scene where there is one, else its line
 * for any scene, whose `{place}` is the scene's (`placeKey`).
 */
export function headsUpLine(character: CharacterId, scene: SceneId): { readonly line: StringKey; readonly scene?: SceneId } {
  const own = `kiur.headsUp.${character}.${scene}`;
  return own in strings ? { line: own } : { line: `kiur.headsUp.${character}`, scene };
}

/** Where a scene is, in the words of a sentence ("at the crossroads"). */
export function placeKey(scene: SceneId): StringKey {
  return `map.scene.${scene}.at`;
}

/**
 * Kiur's heads-ups today (ft_1_25.AC5): the teacher's boat first when it is on the map (coming, or landed on the
 * day), then each character in a scene, in the order of the characters.
 */
export function headsUps(characters: Presence['characters'], boat: Presence['teacherBoat']): Presence['headsUps'] {
  const out: { character: CharacterId; line: string; scene?: SceneId }[] = [];
  if (boat !== null) out.push({ character: TEACHER_ID, line: boat.progress >= 1 ? 'kiur.headsUp.teacher.landed' : 'kiur.headsUp.teacher.boat' });
  for (const [id, c] of Object.entries(characters)) {
    if (c.where.at === 'scene') out.push({ character: id, ...headsUpLine(id, c.where.scene) });
  }
  return out;
}

/** Whether the student may meet `def` by now, whose hours the outing falls in, in `scene`, wherever its own draw would have it; one who `roams` for music goes to any scene, but for those who have a single one and never leave it. */
export function mayPlayIn(def: CharacterDef, scene: SceneId, { day, curriculum, world }: Pick<PresenceInput, 'day' | 'curriculum' | 'world'>, outing: Outing, rules: PresenceRules, roams = false): boolean {
  const cast = castSettingOf(curriculum, def.id, rules);
  return cast.chance > 0 && mayComeOn(cast, day) && (outing.minute === undefined || presentAt(cast, def.id, day, outing.minute))
    && (mayStandIn(def, scene) || (roams && (def.scenes?.length ?? 0) > 1)) && eligible(def, outing.minutes, hostsWon(world, day));
}

/**
 * Who is out by the student's playing with characters (`company.ts`), as it stood when they set out; null where nothing is told of it: all who come.
 * They come to the island by the practice they wait for, those who come to hear the band last, and one kept away is not waited for.
 */
export function companyOf({ day, characters, curriculum }: Pick<PresenceInput, 'day' | 'characters' | 'curriculum'>, outing: Outing, rules: PresenceRules): Company | null {
  if (!outing.played) return null;
  const waitsFor = (def: CharacterDef) => (def.meet.evening === undefined ? 0 : 1e9) + def.meet.practiceMinutes, won = hostsWon(outing.world, day);
  const may = characters.filter((def) => { const { on, chance } = castSettingOf(curriculum, def.id, rules); return on && chance > 0 && eligible(def, outing.minutes, won); });
  return companyOn(day, outing.played, [...may].sort((a, b) => waitsFor(a) - waitsFor(b)).map(({ id }) => id), outing.world);
}

/**
 * The evening by the fire (ft_1_82 rule 22) with those the student may meet by now and whose hours it falls in; none on the day of the
 * fair, whose band is on the plaza, and only of those whose level lets them stand together (ft_1_25.AC13). All of it as it stood when the student set out, so nobody moves while they are out
 * (ft_1_25.AC8).
 */
export function fireOf(input: Pick<PresenceInput, 'day' | 'fireBook' | 'openScenes' | 'characters' | 'curriculum' | 'world'>, outing: Outing, rules: PresenceRules): FireEvening | null {
  const { day, fireBook, openScenes } = input, company = companyOf(input, outing, rules);
  if (!fireBook || fairGoers(input, rules).length > 0 || (openScenes && !openScenes.some(({ id }) => id === FIRE_RULES.scene))) return null;
  const free = input.characters.filter((def) => mayPlayIn(def, FIRE_RULES.scene, input, outing, rules) && (!company || company.together.has(def.id)));
  return fireEvening(day, outing.moment, fireBook, free.map(({ id }) => id));
}

/** `own`, those who come today, in the order of the company, those whose hours it is as the student sets out before the others. */
function inOrder(company: Company, own: readonly CharacterDef[], { day, curriculum }: PresenceInput, { minute }: Outing, rules: PresenceRules): CharacterDef[] {
  const here = (id: CharacterId) => minute === undefined || presentAt(castSettingOf(curriculum, id, rules), id, day, minute);
  const come = company.order.flatMap((id) => own.filter((def) => def.id === id));
  return [...come.filter(({ id }) => here(id)), ...come.filter(({ id }) => !here(id))];
}

/**
 * Presence now (contract A.9). A character turns up in one of its open scenes, drawn for the outing by what it likes then; until scenes are data
 * its place is named after the scene. Every character is `present` (arriving and leaving come with the walkers).
 * Kiur's heads-ups name who is in which scene and the teacher's boat. AX-3 provisional.
 */
export function presence(input: PresenceInput, rules: PresenceRules): Presence {
  const n = dayNumber(input.day), outing = input.outing ?? PLAIN_OUTING, fair = fairGoers(input, rules);
  const company = companyOf(input, outing, rules), fire = fireOf(input, outing, rules), jams = input.jams ?? [], jamAt = (id: CharacterId) => jams.find(({ who }) => who.includes(id))?.scene;
  /** Where the music has it today, whatever its own draw says. */
  const called = (id: CharacterId): SceneId | undefined => (fair.includes(id) ? FAIR_RULES.scene : fire?.who.includes(id) ? FIRE_RULES.scene : input.partner?.id === id ? input.partner.scene : jamAt(id));
  /** Whether its own days and chance bring it today: the teacher's cast (ft_1_37.AC1 to AC3): off, not one of its weekdays, or its own chance. */
  const comes = (def: CharacterDef): boolean => {
    const cast = castSettingOf(input.curriculum, def.id, rules), mayCome = (day: number) => cast.chance > 0 && mayComeOn(cast, dayString(day));
    return eligible(def, input.practiceMinutes, hostsWon(input.world, input.day))
      && turnsUp(def.id, n, { appearChance: cast.chance, maxDaysAway: longestWait(cast.chance, rules) }, mayCome);
  };
  const own = input.characters.filter(comes), line = company ? inOrder(company, own, input, outing, rules) : own, out = line.slice(0, company?.most);
  const brought = input.characters.filter(({ id }) => called(id) !== undefined);
  const scenes = new Map<CharacterId, SceneId>(brought.map(({ id }) => [id, called(id)!]));
  /** Whether the scene has room for `id`: one stands there by itself, or with those who may stand together as it may (ft_1_25.AC13). */
  const room = (scene: SceneId, id: CharacterId) => !company || [id, ...[...scenes].flatMap(([who, at]) => (at === scene ? [who] : []))].every((who, _, all) => all.length === 1 || company.together.has(who));
  // the appearance draw must not decide the scene: it is on its own stream; a closed scene's share of the days goes to the open ones
  const place = (def: CharacterDef): void => {
    const all = input.openScenes ?? (def.scenes ?? []).map((id) => ({ id })), scene = sceneAt('presence-scene', onOuting(def, outing), n, outing.moment, all.filter(({ id }) => room(id, def.id)));
    if (scene !== undefined) scenes.set(def.id, scene);
  };
  // those the music brings have their places among as many as are out, one who plays alone too; friends who meet to play and would not be out come on top of them
  const counted = brought.filter((def) => jamAt(def.id) === undefined || out.includes(def)).length;
  const rest = line.filter((def) => !brought.includes(def)).sort((a, b) => Number(b.id === input.alone) - Number(a.id === input.alone));
  const places = company ? Math.max(0, company.most - counted - Number(input.alone !== undefined && !line.some(({ id }) => id === input.alone))) : rest.length;
  // who has one scene only is placed first, so that the others leave it room; the next in line comes for one who finds none
  rest.slice(0, places).sort((a, b) => Number(b.scenes?.length === 1) - Number(a.scenes?.length === 1)).forEach(place);
  for (const def of rest.slice(places)) if (scenes.size < brought.length + places) place(def);
  const guests = (fire?.who ?? []).filter((id) => !out.some((def) => def.id === id));
  const characters: Record<CharacterId, { where: Whereabouts; phase: 'arriving' | 'present' | 'leaving' }> = Object.fromEntries(input.characters.map(({ id }) => {
    const scene = scenes.get(id);
    return [id, { where: scene === undefined ? { at: 'away' } : { at: 'scene', scene, place: scene }, phase: 'present' }];
  }));
  const guestsOf = (jam: Jam): JamHere => ({ ...jam, guests: jam.who.filter((id) => !out.some((def) => def.id === id)) });
  const partnerGuest = input.partner !== undefined && !out.some(({ id }) => id === input.partner!.id);
  const boat = teacherBoat(input.day, teacherDays(input.curriculum, input.day), rules);
  return { day: input.day, characters, teacherBoat: boat, fire: fire && { ...fire, guests }, jams: jams.map(guestsOf), partnerGuest, headsUps: headsUps(characters, boat) };
}

/** The first time a character is seen, and every later day (A.8 `firstDay`, `lastDay`). */
export function meetCharacter(world: WorldState, character: CharacterId, day: DayString): WorldState {
  const met = world.met[character];
  const record: MetRecord = met
    ? { ...met, toldAt: toldSince(met), lastDay: day > met.lastDay ? day : met.lastDay }
    : { firstDay: day, lastDay: day, toldAt: toldSince({ lastDay: day }), taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
  return { ...world, met: { ...world.met, [character]: record } };
}

/** The world once a character it has met told what it remembers of the student (ft_1_22.AC14) in the words of `line`, kept as the latest it said (AC22). */
export function memoriesTold(world: WorldState, character: CharacterId, at: string, line: StringKey): WorldState {
  const met = world.met[character];
  return met ? { ...world, met: { ...world.met, [character]: { ...met, toldAt: at, said: [...(met.said ?? []).filter((said) => said !== line), line] } } } : world;
}

/** A finished exchange in the world (A.8 `tugs`, the name of the old saves): a won and a lost one are counted. The character must have been met. */
export function recordExchange(world: WorldState, character: CharacterId, outcome: 'won' | 'lost'): WorldState {
  const met = world.met[character];
  if (met === undefined) throw new RangeError(`an exchange with ${character}, who has not been met`);
  const tugs = { ...met.tugs, [outcome]: met.tugs[outcome] + 1 };
  return { ...world, met: { ...world.met, [character]: { ...met, tugs } } };
}

/** The days from `from` to `to`, both included, as day strings (for the simulator). */
export function daysBetween(from: DayString, to: DayString): DayString[] {
  const out: DayString[] = [];
  for (let n = dayNumber(from); n <= dayNumber(to); n++) out.push(dayString(n));
  return out;
}
