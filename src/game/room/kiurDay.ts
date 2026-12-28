/**
 * What Kiur remembers of today, per player, while the game is open (ft_1_27.AC3): whether the room was visited yet
 * since the game opened, the visits today, whether Kiur reminded today and whom he told of. AX-3 provisional: kept in memory only, not
 * saved, so a game opened again the same day reminds once more (the harder option, AX-1). Only his coming to ask due cards
 * is kept in the browser (as `markTip`'s tips are): he comes at most once a day to the room and once to a scene, however often the game is started.
 */
import type { CharacterId, DayString } from '../../core/contracts';

interface KiurDay {
  day: DayString;
  visits: number;
  reminded: boolean;
  /** The scene Kiur last told of today, by character (ft_1_25.AC5, AC8). */
  told?: Readonly<Record<CharacterId, string>>;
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

/**
 * What comes at most once a day: Kiur with due cards to the room and to a scene (ft_1_46 rule 1), his offer of the piano in a
 * scene (ft_1_27.AC4), and the teacher's landing on the map (ft_1_27.AC2).
 */
export type AskPlace = 'room' | 'scene' | 'offer' | 'landing';

/** The days he came, by player and place, for a browser that keeps nothing. */
const asked = new Map<string, DayString>();
const askedKey = (player: string, place: AskPlace): string => `pianor.kiurAsked.${place}.${player}`;

/** Whether that was already on `day`. */
export function askedToday(player: string, place: AskPlace, day: DayString): boolean {
  const key = askedKey(player, place);
  if (asked.get(key) === day) return true;
  try {
    return window.localStorage.getItem(key) === day;
  } catch {
    return false;
  }
}

/** It was on `day`: not again that day, answered or sent off. */
export function askedOn(player: string, place: AskPlace, day: DayString): void {
  const key = askedKey(player, place);
  asked.set(key, day);
  try {
    window.localStorage.setItem(key, day);
  } catch {
    // nothing can be kept: he is remembered while the game is open
  }
}

/** Forgets every player's day (for the tests), but not what the browser keeps. */
export function forgetKiurDays(): void {
  days.clear();
  asked.clear();
}
