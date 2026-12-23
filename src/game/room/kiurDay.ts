/**
 * What Kiur remembers of today, per player, while the game is open (ft_1_27.AC3): whether the room was visited yet
 * since the game opened, the visits today, whether Kiur reminded today and whom he told of. AX-3 provisional: kept in memory only, not
 * saved, so a game opened again the same day reminds once more (the harder option, AX-1).
 */
import type { CharacterId, DayString } from '../../core/contracts';

interface KiurDay {
  day: DayString;
  visits: number;
  reminded: boolean;
  /** The scene Kiur last told of today, by character (ft_1_25.AC5, AC8). */
  told?: Readonly<Record<CharacterId, string>>;
  /** Kiur asked due cards in a scene today (ft_1_46 rule 1: at most once). */
  askedInScene?: boolean;
}

const days = new Map<string, KiurDay>();

/**
 * A visit to the room: `open` for the first one after the game opened, `room` for every later one, with the visits today
 * before this one, whether Kiur already reminded today and whom he told of where. Counts the visit.
 */
export function roomVisit(player: string, day: DayString): { occasion: 'open' | 'room'; visit: number; remindedToday: boolean; toldHere: Readonly<Record<CharacterId, string>> } {
  const known = days.get(player);
  const today = known?.day === day ? known : { day, visits: 0, reminded: false };
  days.set(player, { ...today, visits: today.visits + 1 });
  return { occasion: known === undefined ? 'open' : 'room', visit: today.visits, remindedToday: today.reminded, toldHere: today.told ?? {} };
}

/** Kiur said a reminder to `player` on `day`. */
export function remindedOn(player: string, day: DayString): void {
  const known = days.get(player);
  days.set(player, { ...(known?.day === day ? known : { day, visits: 0 }), day, reminded: true });
}

/** Kiur told `player` on `day` where a character stands (`RoomTalk.tellsOf`; null: of nobody). */
export function toldOfOn(player: string, day: DayString, tellsOf: { readonly id: CharacterId; readonly scene: string } | null): void {
  if (!tellsOf) return;
  const known = days.get(player);
  const today = known?.day === day ? known : { day, visits: 0, reminded: false };
  days.set(player, { ...today, told: { ...today.told, [tellsOf.id]: tellsOf.scene } });
}

/** Whether Kiur asked due cards in a scene today (ft_1_46 rule 1). */
export function askedInSceneToday(player: string, day: DayString): boolean {
  const known = days.get(player);
  return known?.day === day && known.askedInScene === true;
}

/** Kiur asked due cards in a scene on `day`: not again that day. */
export function askedInSceneOn(player: string, day: DayString): void {
  const known = days.get(player);
  const today = known?.day === day ? known : { day, visits: 0, reminded: false };
  days.set(player, { ...today, askedInScene: true });
}

/** Forgets every player's day (for the tests). */
export function forgetKiurDays(): void {
  days.clear();
}
