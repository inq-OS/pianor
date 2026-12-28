/**
 * Whether the game offers a character interaction now (ft_1_66 rule 2): somebody stands in a scene the student can walk
 * to today, so there is somebody to talk to. Pure: it reads `castToday` (who stands where, within their hours).
 * AX-3 provisional: any character, any wanderer here today (sent, or come by itself) and the teacher's helper lying in a scene count alike.
 */
import type { CastToday } from './castToday';

export function charactersAvailable(cast: CastToday | null): boolean {
  return whoToMeet(cast).length > 0;
}

/** One who can be met now, and the scene where (ft_1_66 rule 14): Kiur brings the student there. */
export interface ToMeet { readonly id: string; readonly kind: 'character' | 'wanderer' | 'helper'; readonly scene: string }

/** Everybody who can be met now: the characters, the wanderers, then the teacher's helper. */
export function whoToMeet(cast: CastToday | null): ToMeet[] {
  if (cast === null) return [];
  return [
    ...Object.entries(cast.characters).map(([id, scene]) => ({ id, kind: 'character' as const, scene })),
    ...Object.entries(cast.wanderers).map(([id, { scene }]) => ({ id, kind: 'wanderer' as const, scene })),
    ...(cast.helper ? [{ id: 'helper', kind: 'helper' as const, scene: cast.helper.scene }] : []),
  ];
}
