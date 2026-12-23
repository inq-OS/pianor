/**
 * Who walks over the island as the student steps out (ft_1_24.AC5, ft_1_25.AC8): everybody who stands somewhere else than on
 * the student's last way out, and the pace on the map. Pure. AX-3 provisional: the numbers.
 */
import type { CastToday } from './castToday';

/** The pace on the map (metres of the drawn island a second), and the shortest and longest a walk is seen (ms). */
export const WALK = { pace: 14, shortest: 5000, longest: 13_000 } as const;

export interface Walk { readonly who: string; readonly from: string; readonly to: string }

type Standing = Pick<CastToday, 'characters' | 'wanderers'>;

const places = ({ characters, wanderers }: Standing): Record<string, string> => ({ ...characters, ...Object.fromEntries(Object.entries(wanderers).map(([id, w]) => [id, w.scene])) });

/** The walks from where everybody stood to where they stand now; who came or left since is not seen walking. */
export function walksBetween(before: Standing, now: Standing): Walk[] {
  const old = places(before);
  return Object.entries(places(now)).flatMap(([who, to]) => (old[who] === undefined || old[who] === to ? [] : [{ who, from: old[who], to }]));
}

/** How long a walk of `metres` is seen, in ms. */
export function walkMs(metres: number): number {
  return Math.min(WALK.longest, Math.max(WALK.shortest, (metres / WALK.pace) * 1000));
}
