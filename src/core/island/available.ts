/**
 * Whether the game offers a character interaction now (ft_1_66 rule 2): somebody stands in a scene the student can walk
 * to today, so there is somebody to talk to. Pure: it reads `castToday` (who stands where, within their hours).
 * AX-3 provisional: any character, any wanderer here today (sent, or come by itself) and the teacher's helper lying in a scene count alike.
 */
import type { CastToday } from './castToday';

export function charactersAvailable(cast: CastToday | null): boolean {
  if (cast === null) return false;
  return Object.keys(cast.characters).length > 0 || Object.keys(cast.wanderers).length > 0 || cast.helper !== null;
}
