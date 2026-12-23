/** What a scene of Keri is, as far as a character cares: by the water, out in nature, among the houses (d376). */
import { z } from 'zod';

export const placeKindSchema = z.enum(['water', 'nature', 'village']);
export type PlaceKind = z.infer<typeof placeKindSchema>;
