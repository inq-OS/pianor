/**
 * A tune carried to a friend (ft_1_95): a character asks the student to take one of its tunes, which they have made their own, to
 * another character who has never heard it, and the student plays it there. Kept is only who asked for what and when it was heard
 * (`WorldState.carried`); who knows which tune is read from that. Pure.
 */
import { characterKnown } from '../character/character';
import type { CharacterId, DayString, PieceId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import type { CarriedTune, WorldState } from './worldState';

/** The numbers in force: tunables on the System config page (ft_1_63), read at call time. AX-3 provisional. */
export const CARRY_RULES = {
  /** Characters send their tunes to each other (1) or never (0). */
  asks: 1,
  /** The days from one tune heard until the next is asked for. */
  rest: 2,
};

/** Where a character stands with a tune sent by the student: it has one to send, one is on its way to it, or it has just heard it, every note right or not. */
export const CARRY_MOMENTS = ['asks', 'arrives', 'heard', 'slips'] as const;
export type CarryMoment = (typeof CARRY_MOMENTS)[number];

/** One who could hear a tune now, and the tunes it teaches itself. */
export interface Listener {
  readonly id: CharacterId;
  readonly teaches: readonly PieceId[];
}

export interface CarryInput {
  readonly world: WorldState;
  readonly from: CharacterId;
  /** The tunes `from` taught that are the student's own now, and the day each was last played whole. */
  readonly mine: readonly { readonly piece: PieceId; readonly playedOn: DayString | null }[];
  /** Those who stand on the island now, in this place or another, so the tune can be taken there at once. */
  readonly listeners: readonly Listener[];
  readonly today: DayString;
  readonly dayOf: (iso: string) => DayString;
  /** The same seed, the same friend. */
  readonly seed: string;
}

/** The tunes `id` has heard from the student, the latest last, and whose each is. */
export function tunesKnownTo(world: Pick<WorldState, 'carried'>, id: CharacterId): readonly Pick<CarriedTune, 'piece' | 'from'>[] {
  return (world.carried ?? []).filter((c) => c.to === id && c.heardAt !== undefined);
}

/** The tune the student has agreed to take and nobody has heard yet; none while its friend cannot come or its piece is gone (`stands` false). */
export function tuneUnderWay(world: Pick<WorldState, 'carried'>, stands: (carried: CarriedTune) => boolean = () => true): CarriedTune | null {
  return (world.carried ?? []).find((c) => c.heardAt === undefined && stands(c)) ?? null;
}

/**
 * What `from` asks the student to take to whom, or null: the tune longest unplayed, so that it is practised again when it is
 * nearly forgotten, to one the student knows by name who neither teaches it nor has it, the one with the fewest tunes first.
 */
export function carryToAsk({ world, from, mine, listeners, today, dayOf, seed }: CarryInput, rules: Readonly<typeof CARRY_RULES> = CARRY_RULES): Pick<CarriedTune, 'piece' | 'to'> | null {
  if (rules.asks === 0) return null;
  const heard = (world.carried ?? []).flatMap((c) => (c.heardAt === undefined ? [] : [dayNumber(dayOf(c.heardAt))]));
  if (heard.length > 0 && dayNumber(today) - Math.max(...heard) < rules.rest) return null;
  const day = (playedOn: DayString | null) => (playedOn === null ? 0 : dayNumber(playedOn));
  for (const { piece } of [...mine].sort((a, b) => day(a.playedOn) - day(b.playedOn))) {
    const friends = listeners.filter(({ id, teaches }) => id !== from && characterKnown(world.flags, id) && !teaches.includes(piece) && !tunesKnownTo(world, id).some((c) => c.piece === piece));
    const fewest = Math.min(...friends.map(({ id }) => tunesKnownTo(world, id).length));
    const next = friends.filter(({ id }) => tunesKnownTo(world, id).length === fewest);
    if (next.length > 0) return { piece, to: new Random(`carry#${seed}`).pick(next).id };
  }
  return null;
}

/** The world once the student has agreed: one tune at a time, so one that was never brought is given up. */
export function agreeToCarry(world: WorldState, carried: Pick<CarriedTune, 'piece' | 'from' | 'to'>, askedOn: DayString): WorldState {
  const { piece, from, to } = carried;
  return { ...world, carried: [...(world.carried ?? []).filter((c) => c.heardAt !== undefined), { piece, from, to, askedOn }] };
}

/** The world once `to` has heard the tune on its way to it, every note right; the same one when that is not the piece it waits for. */
export function carriedHeard(world: WorldState, to: CharacterId, piece: PieceId, at: string): WorldState {
  const under = tuneUnderWay(world);
  if (under?.to !== to || under.piece !== piece) return world;
  return { ...world, carried: world.carried!.map((c) => (c === under ? { ...c, heardAt: at } : c)) };
}
