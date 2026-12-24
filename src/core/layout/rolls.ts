import type { NoteGlyph, RollGlyph } from './staffTypes.ts';

/** The wavy line of a rolled chord (core_09.AC95), in staff spaces: its width, and the clear gap to the chord's ink right of it. */
export const ROLL_WIDTH = 0.5;
export const ROLL_GAP = 0.3;
/** The line reaches this far past the middles of the chord's outer heads. */
const ROLL_REACH = 0.6;
/** The length of one wave. */
const ROLL_WAVE = 0.9;

/** The wavy lines of a staff's rolled chords: one a staff and tick, from the lowest head to the highest, both voices together. */
export function layoutRolls(notes: readonly NoteGlyph[], S: number): RollGlyph[] {
  const lines = new Map<string, RollGlyph>();
  for (const n of notes) {
    if (n.rollX === undefined) continue;
    const key = `${n.system}/${n.staff}/${n.rollX}`;
    const line = lines.get(key);
    const [top, bottom] = [n.y - ROLL_REACH * S, n.y + ROLL_REACH * S];
    if (line) Object.assign(line, { top: Math.min(line.top, top), bottom: Math.max(line.bottom, bottom), notes: [...line.notes, n.index] });
    else lines.set(key, { system: n.system, staff: n.staff, x: n.rollX, top, bottom, notes: [n.index] });
  }
  return [...lines.values()];
}

/** The wavy line as a polyline, whole half-waves from its top to its bottom. */
export function rollPoints(roll: Pick<RollGlyph, 'x' | 'top' | 'bottom'>, S: number): { x: number; y: number }[] {
  const halves = Math.max(3, Math.round((roll.bottom - roll.top) / ((ROLL_WAVE / 2) * S)));
  const steps = halves * 6;
  return Array.from({ length: steps + 1 }, (_, i) => ({
    x: roll.x + Math.sin((i / 6) * Math.PI) * (ROLL_WIDTH / 2) * S,
    y: roll.top + ((roll.bottom - roll.top) * i) / steps,
  }));
}
