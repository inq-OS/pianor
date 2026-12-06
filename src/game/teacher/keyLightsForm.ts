import type { CharacterId, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { SANCTUARY_AFTER, type Sanctuary, type TeacherKeyLights } from '../../core/lighting/keyLightPolicy';

/**
 * The teacher's key-light policy for one player (ft_Y_06 rule 6, slice 4): offered or not, the characters, the level limit,
 * the sanctuary, and each piece allowed or denied. Every press changes the draft the page shows; Save keeps it (d286).
 * Pure; `TeacherKeyLightsScene` draws it. A setting at its default is left out, and an empty policy leaves `keyLights` out.
 */

export type KeyLightsLine = 'allow' | 'characters' | 'level' | 'sanctuary' | 'pieces';

/** The lines of the page, top to bottom. */
export const KEY_LIGHTS_LINES: readonly KeyLightsLine[] = ['allow', 'characters', 'level', 'sanctuary', 'pieces'];

export const policyOf = (curriculum: Curriculum): TeacherKeyLights => curriculum.keyLights ?? {};

/** The curriculum with this policy, every field at its default left out (d069.3: absent is the default). */
export function withPolicy(curriculum: Curriculum, policy: TeacherKeyLights): Curriculum {
  const pieces = policy.pieces && Object.keys(policy.pieces).length > 0 ? policy.pieces : undefined;
  const kept: TeacherKeyLights = {
    ...(policy.allow === true ? { allow: true } : {}),
    ...(policy.characters !== undefined ? { characters: policy.characters } : {}),
    ...(policy.maxLevel !== undefined ? { maxLevel: policy.maxLevel } : {}),
    ...(pieces !== undefined ? { pieces } : {}),
    ...(policy.sanctuary !== undefined ? { sanctuary: policy.sanctuary } : {}),
  };
  const rest: Curriculum = { ...curriculum };
  delete (rest as { keyLights?: TeacherKeyLights }).keyLights;
  return Object.keys(kept).length === 0 ? rest : { ...rest, keyLights: kept };
}

const change = (curriculum: Curriculum, patch: Partial<Record<keyof TeacherKeyLights, unknown>>): Curriculum =>
  withPolicy(curriculum, { ...policyOf(curriculum), ...patch } as TeacherKeyLights);

export const toggleAllow = (curriculum: Curriculum): Curriculum => change(curriculum, { allow: policyOf(curriculum).allow !== true });

/** The characters whose runs offer it: every one of `all` when the policy names none. */
export const chosenCharacters = (curriculum: Curriculum, all: readonly CharacterId[]): readonly CharacterId[] => policyOf(curriculum).characters ?? all;

/** A character on or off; every one of `all` on again is no list at all (every character, plan nodes too). */
export function toggleCharacter(curriculum: Curriculum, id: CharacterId, all: readonly CharacterId[]): Curriculum {
  const now = chosenCharacters(curriculum, all);
  const next = now.includes(id) ? now.filter((c) => c !== id) : all.filter((c) => c === id || now.includes(c));
  return change(curriculum, { characters: all.every((c) => next.includes(c)) ? undefined : next });
}

/**
 * Steps the level limit. No limit is above every level: a step down from it sets the limit at the player's level `now`,
 * a step up from it stays without one; a limit never goes under 1.
 */
export function stepMaxLevel(curriculum: Curriculum, by: number, now: number): Curriculum {
  const limit = policyOf(curriculum).maxLevel;
  if (limit === undefined) return by < 0 ? change(curriculum, { maxLevel: Math.max(1, now) }) : curriculum;
  return change(curriculum, { maxLevel: Math.max(1, limit + by) });
}

export const anyLevel = (curriculum: Curriculum): Curriculum => change(curriculum, { maxLevel: undefined });

/** Steps the sanctuary's wrong presses: off (0) and 1 to 9; off leaves it out, the first step on counts by bar. */
export function stepSanctuary(curriculum: Curriculum, by: number): Curriculum {
  const now = policyOf(curriculum).sanctuary;
  const after = Math.min(SANCTUARY_AFTER.max, Math.max(0, (now?.after ?? 0) + by));
  return change(curriculum, { sanctuary: after < SANCTUARY_AFTER.min ? undefined : { after, unit: now?.unit ?? 'bar' } });
}

export function sanctuaryUnit(curriculum: Curriculum, unit: Sanctuary['unit']): Curriculum {
  const now = policyOf(curriculum).sanctuary;
  return now === undefined ? curriculum : change(curriculum, { sanctuary: { after: now.after, unit } });
}

/** A piece allowed or denied; the same press again takes the piece's own choice back, and the lines above decide. */
export function markPiece(curriculum: Curriculum, piece: PieceId, mark: 'allow' | 'deny'): Curriculum {
  const pieces = { ...policyOf(curriculum).pieces };
  if (pieces[piece] === mark) delete pieces[piece];
  else pieces[piece] = mark;
  return change(curriculum, { pieces });
}

/** The pieces the page lists: the curriculum's, then any marked piece no longer on it, so its mark can be taken back. */
export function listedPieces(curriculum: Curriculum): PieceId[] {
  const on = curriculum.pieces.map((p) => p.piece);
  const marked = Object.keys(policyOf(curriculum).pieces ?? {}).filter((id) => !on.includes(id)).sort();
  return [...on, ...marked];
}

/** How many pieces are allowed and denied. */
export function pieceMarks(curriculum: Curriculum): { allow: number; deny: number } {
  const marks = Object.values(policyOf(curriculum).pieces ?? {});
  return { allow: marks.filter((m) => m === 'allow').length, deny: marks.filter((m) => m === 'deny').length };
}

/** The policy as plain text, the same for the same contents. */
function policyKey(curriculum: Curriculum): string {
  const p = policyOf(curriculum);
  const pieces = Object.entries(p.pieces ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
  return JSON.stringify([p.allow === true, p.characters ?? null, p.maxLevel ?? null, pieces, p.sanctuary ? [p.sanctuary.after, p.sanctuary.unit] : null]);
}

/** Whether the draft's policy differs from the saved one, by its contents. */
export const keyLightsChanged = (saved: Curriculum, draft: Curriculum): boolean => policyKey(saved) !== policyKey(draft);
