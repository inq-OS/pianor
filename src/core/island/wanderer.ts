/**
 * Wanderers (ft_1_37): visitors the teacher sends, or who come by themselves with an ailment (ft_1_73), who teach nothing and have no tug. One stands in an open scene on the day
 * it was sent or came and asks the student to play one piece with the staff; a play that reaches its neediness's share gives a plain
 * keepsake into the backpack, one a wanderer a day; one that does not gives none and takes nothing (AX-1, AX-2). Numbers in
 * content/world/wanderers.json. Pure. AX-3 provisional.
 */
import { z } from 'zod';
import { ailmentSchema, helpGoesOn, unwellToday, type Ailing, type AilmentNeed } from '../ailment/ailment';
import { idSchema, stringKeySchema, type DayString, type ItemId, type PieceId } from '../contracts';
import type { RecallInput } from '../dialogue/recall';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import { DEFAULT_NEEDINESS, neededShare } from './cast';
import { habitSchema, onOuting, PLAIN_OUTING, tunesAwaited, type Outing } from './habits';
import { likesSchema, sceneAt, type Haunt } from './haunts';
import type { WorldState } from './worldState';

const wandererSchema = z.strictObject({
  id: idSchema,
  /** Its generic name (ft_1_21: a role, never a real person). */
  name: stringKeySchema,
  actor: idSchema,
  /** The only scenes it may stand in (absent, any of Keri's), and the kinds of place that draw it (d376); an open one is drawn for the day. */
  scenes: z.array(idSchema).min(1).optional(),
  likes: likesSchema.optional(),
  /** What draws it elsewhere at an hour, in a wind or once the student has played enough (ft_1_25.AC8, AC9). */
  habits: z.array(habitSchema).min(1).optional(),
  /** What it says of the habit that waits for the student, with the pieces still to learn in `{left}` (ft_1_25.AC10). */
  waits: stringKeySchema.optional(),
  /** The share of days it comes by itself with one of the ailments it may have (ft_1_73), and for each its own words: asking for help, asking for the pleasure of it, and once it is well. */
  unwell: z.strictObject({
    chance: z.number().min(0).max(1),
    ailments: z.array(z.strictObject({ ailment: ailmentSchema, ask: stringKeySchema, pleasure: stringKeySchema, well: stringKeySchema })).min(1)
      .refine((all) => new Set(all.map((a) => a.ailment.picture)).size === all.length, 'each ailment of a wanderer has its own picture'),
  }).optional(),
});

export const wandererRulesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  /** The share of notes right first try a play needs at neediness 3. */
  share: z.number().min(0).max(1),
  keepsakes: z.array(idSchema).min(1),
  wanderers: z.array(wandererSchema).min(1),
});

export type WandererRules = z.infer<typeof wandererRulesSchema>;

export function parseWandererRules(raw: unknown): WandererRules {
  return wandererRulesSchema.parse(raw);
}

/** The defaults; content/world/wanderers.json holds the same (a test keeps them equal). */
export const DEFAULT_WANDERER_RULES: WandererRules = {
  schemaVersion: 1,
  note: 'AX-3 provisional (ft_1_37). share: the share of notes right first try a wanderer\'s play needs at neediness 3 (each step 10 points, src/core/island/cast.ts); keepsakes: what a wanderer may give, drawn per wanderer and day; wanderers: who the teacher can send, each with the kinds of place it likes (an open scene is drawn for the day).',
  share: 0.8,
  keepsakes: ['copper-coin', 'silver-coin', 'glass-bead', 'brass-button'],
  wanderers: [
    {
      id: 'traveller', name: 'wanderer.traveller.name', actor: 'traveller', likes: { village: 4 },
      habits: [{ after: { learned: 3 }, likes: { nature: 2 } }, { when: { phases: ['dusk', 'night'] }, likes: { fire: 6 } }, { when: { winds: [3] }, likes: { fire: 1, village: 10 } }],
      waits: 'wanderer.traveller.waits',
      unwell: {
        chance: 0.25,
        ailments: [
          { ailment: { need: 'home', picture: 'far-home' }, ask: 'wanderer.traveller.unwell', pleasure: 'wanderer.traveller.homeAgain', well: 'wanderer.traveller.well' },
          { ailment: { need: 'pulse', picture: 'rough-sea' }, ask: 'wanderer.traveller.seasick', pleasure: 'wanderer.traveller.walkAlong', well: 'wanderer.traveller.steady' },
        ],
      },
    },
    {
      id: 'accordionist', name: 'wanderer.accordionist.name', actor: 'villager', likes: { village: 6 },
      habits: [{ when: { phases: ['dusk', 'night'] }, likes: { fire: 4 } }, { when: { winds: [3] }, likes: { fire: 1, village: 10 } }],
    },
    { id: 'scholar', name: 'wanderer.scholar.name', actor: 'scholar', likes: { village: 3, nature: 3 }, habits: [{ when: { winds: [3] }, likes: { nature: 8 } }] },
    { id: 'birdwatcher', name: 'wanderer.birdwatcher.name', actor: 'birdwatcher', likes: { nature: 6, water: 4 }, habits: [{ when: { winds: [3] }, likes: { nature: 1, water: 0, village: 8 } }] },
    {
      id: 'fiddler', name: 'wanderer.fiddler.name', actor: 'fiddler', likes: { water: 4, village: 3 },
      habits: [{ when: { phases: ['dusk', 'night'] }, likes: { fire: 6 } }, { when: { winds: [3] }, likes: { fire: 1, water: 1, village: 10 } }],
    },
    {
      id: 'technician', name: 'wanderer.technician.name', actor: 'technician', likes: { village: 6, water: 3 },
      habits: [{ when: { phases: ['night'] }, likes: { fire: 5 } }, { when: { winds: [3] }, likes: { fire: 1, water: 1, village: 10 } }],
    },
  ],
};

/** The curriculum with `wanderer` sent for `day` (ft_1_37.AC6), replacing one already sent for that day. */
export function sendWanderer(curriculum: Curriculum, wanderer: string, day: DayString, piece?: PieceId): Curriculum {
  const others = (curriculum.cast?.sent ?? []).filter((s) => !(s.wanderer === wanderer && s.day === day));
  const entry = piece === undefined ? { wanderer, day } : { wanderer, day, piece };
  return { ...curriculum, cast: { ...(curriculum.cast ?? {}), sent: [...others, entry] } };
}

/** The curriculum with the sending of `wanderer` for `day` taken back. */
export function recallWanderer(curriculum: Curriculum, wanderer: string, day: DayString): Curriculum {
  const sent = (curriculum.cast?.sent ?? []).filter((s) => !(s.wanderer === wanderer && s.day === day));
  return { ...curriculum, cast: { ...(curriculum.cast ?? {}), sent } };
}

const NOBODY: ReadonlySet<string> = new Set();

function sentToday(curriculum: Curriculum, wanderer: string, day: DayString) {
  return curriculum.cast?.sent?.find((s) => s.wanderer === wanderer && s.day === day);
}

/**
 * The wanderers who come today by themselves, unsent (ft_1_73, d298): each only to be helped with its ailment, so only when it
 * would be the one unwell among `others` (`unwellToday`), on `chance` of the days, or on every day while its help goes on (`helpGoesOn`).
 * One made well today is still here.
 */
export function wanderersAlone(curriculum: Curriculum, day: DayString, others: readonly Ailing[], world: WorldState, can: ReadonlySet<AilmentNeed>, player: string, rules: Pick<WandererRules, 'wanderers'>): Set<string> {
  const out = new Set<string>();
  for (const { id, unwell } of rules.wanderers) {
    if (!unwell || sentToday(curriculum, id, day) !== undefined || namedPiece(curriculum, id, day) !== undefined) continue;
    const comes = helpGoesOn(world, id, day) || Random.derive('wanderer-visit', player, id, dayNumber(day)).next() < unwell.chance;
    const self: Ailing = { id, ailments: unwell.ailments.map((a) => a.ailment), visitor: true };
    if (world.helped?.[id]?.wellOn === day || (comes && unwellToday([...others, self], world, day, can, player) === id)) out.add(id);
  }
  return out;
}

/**
 * Where each wanderer sent for today, or come by itself (`alone`), stands: one of its scenes that is open, drawn for the outing by what it likes then. A
 * wanderer the teacher switched off, or with no open scene, does not come.
 */
export function wanderersToday(curriculum: Curriculum, day: DayString, open: readonly Haunt[], rules: WandererRules, alone: ReadonlySet<string> = NOBODY, outing: Outing = PLAIN_OUTING): Record<string, string> {
  const out: Record<string, string> = {};
  for (const def of rules.wanderers) {
    if (sentToday(curriculum, def.id, day) === undefined && !alone.has(def.id)) continue;
    if (curriculum.cast?.characters?.[def.id]?.on === false) continue;
    const scene = sceneAt('wanderer-scene', onOuting(def, outing), dayNumber(day), outing.moment, open);
    if (scene !== undefined) out[def.id] = scene;
  }
  return out;
}

/** The piece the teacher named for a wanderer sent for `day`, when sending it or in the cast. */
function namedPiece(curriculum: Curriculum, wanderer: string, day: DayString): PieceId | undefined {
  return sentToday(curriculum, wanderer, day)?.piece ?? curriculum.cast?.characters?.[wanderer]?.piece;
}

/**
 * The wanderers among `here` who may be unwell today (ft_1_73): one the teacher named a piece for asks for that piece and
 * nothing else.
 */
export function wanderersAiling(curriculum: Curriculum, day: DayString, here: Iterable<string>, rules: Pick<WandererRules, 'wanderers'>): Ailing[] {
  const ids = new Set(here);
  return rules.wanderers.flatMap(({ id, unwell }) => (unwell && ids.has(id) && namedPiece(curriculum, id, day) === undefined ? [{ id, ailments: unwell.ailments.map((a) => a.ailment), visitor: true }] : []));
}

/** What the wanderer `id` says of the ailment with `picture`: asking for help, asking for the pleasure of it (ft_1_73.AC11), and once it is well; undefined when it has none such. */
export function wandererWords(rules: Pick<WandererRules, 'wanderers'>, id: string, picture: string | undefined): { readonly ask: string; readonly pleasure: string; readonly well: string } | undefined {
  return rules.wanderers.find((w) => w.id === id)?.unwell?.ailments.find((a) => a.ailment.picture === picture);
}

/**
 * The piece a wanderer sent for today, or come by itself (`alone`), asks for (ft_1_37.AC6): the one the teacher named when sending it, else its piece in
 * the cast, else one of the student's learned
 * pieces drawn for the day (the same whatever their order), another than the one it was `last` played (ft_1_22.AC16) if there is one; none when it was not sent or nothing is learned.
 */
export function wandererPiece(curriculum: Curriculum, wanderer: string, day: DayString, learned: readonly PieceId[], alone: ReadonlySet<string> = NOBODY, last?: PieceId): PieceId | undefined {
  if (sentToday(curriculum, wanderer, day) === undefined && !alone.has(wanderer)) return undefined;
  const named = namedPiece(curriculum, wanderer, day);
  if (named !== undefined) return named;
  if (learned.length === 0) return undefined;
  const pieces = [...new Set(learned)].sort(), others = pieces.filter((p) => p !== last);
  return Random.derive('wanderer-piece', wanderer, dayNumber(day)).pick(others.length > 0 ? others : pieces);
}

/**
 * What the wanderer `id` says when it has nothing to ask: which tune it was humming (`hummed`, its title; ft_1_82.AC13), then, unless it `said` so on this visit, how many more pieces it
 * waits for (ft_1_25.AC10; `learned` null, not known), then that it gave its keepsake today (`kept`) or is passing by.
 */
export function wandererIdle(rules: Pick<WandererRules, 'wanderers'>, id: string, { kept, learned, said, hummed }: { readonly kept: boolean; readonly learned: number | null; readonly said: boolean; readonly hummed?: RecallInput['hummed'] }): { readonly key: string; readonly left?: number; readonly tune?: string } {
  if (hummed) return { key: hummed.inBook ? 'wanderer.hummedBook' : 'wanderer.hummed', tune: hummed.title };
  const who = rules.wanderers.find((w) => w.id === id);
  const left = who?.waits === undefined || learned === null || said ? null : tunesAwaited(who, learned);
  return left === null ? { key: kept ? 'wanderer.thanks' : 'wanderer.passing' } : { key: who!.waits!, left };
}

/** A play's verdict (ft_1_37.AC7, AC8): the share its neediness needs, and whether `share` reached it. */
export function wandererVerdict(curriculum: Curriculum, wanderer: string, share: number, rules: Pick<WandererRules, 'share'>): { needed: number; kept: boolean } {
  const needed = neededShare(rules.share, curriculum.cast?.characters?.[wanderer]?.neediness ?? DEFAULT_NEEDINESS);
  return { needed, kept: share >= needed };
}

/** Whether `wanderer` already gave a keepsake on `day`. */
export function keptToday(world: WorldState, wanderer: string, day: DayString): boolean {
  return (world.wandererGifts ?? []).some((g) => g.wanderer === wanderer && g.day === day);
}

/** The piece `wanderer` gave its last keepsake for before `day` (ft_1_22.AC16); undefined when there is none, or it was not kept then. */
export function playedFor(world: WorldState, wanderer: string, day: DayString): PieceId | undefined {
  return (world.wandererGifts ?? []).filter((g) => g.wanderer === wanderer && g.day < day).sort((a, b) => a.day.localeCompare(b.day)).at(-1)?.piece;
}

/** The lines a wanderer may ask for `piece` with, the one to say first where it fits: with a word of the piece it was `last` played (ft_1_22.AC16), then without. */
export function wandererAsks(piece: PieceId, last: PieceId | undefined): readonly ('wanderer.ask' | 'wanderer.askAfter' | 'wanderer.askAgain')[] {
  return last === undefined ? ['wanderer.ask'] : [last === piece ? 'wanderer.askAgain' : 'wanderer.askAfter', 'wanderer.ask'];
}

/** The world with one keepsake from `wanderer` for `day` (ft_1_37.AC9), drawn per wanderer and day, with the `piece` it was given for; unchanged if it gave one already. */
export function giveKeepsake(world: WorldState, wanderer: string, day: DayString, rules: Pick<WandererRules, 'keepsakes'>, piece?: PieceId): WorldState {
  if (keptToday(world, wanderer, day)) return world;
  const item: ItemId = Random.derive('wanderer-keepsake', wanderer, dayNumber(day)).pick(rules.keepsakes);
  return { ...world, items: [...world.items, item], wandererGifts: [...(world.wandererGifts ?? []), { day, wanderer, item, ...(piece === undefined ? {} : { piece }) }] };
}
