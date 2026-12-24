/** The short name the First sight log keeps of a focus, and the focus read back from it (ft_1_49 rules 1 and 6). Pure. */
import { STYLES } from '../solo/chorus';
import type { SightFocus } from './passage';

/** A short name of the focus for the log: `any`, `intervals-4`, `key-2s-chromatic`, `piece-<id>`. */
export function focusId(focus: SightFocus): string {
  switch (focus.kind) {
    case 'intervals': return `intervals-${focus.widest}`;
    case 'key': return `key-${Math.abs(focus.fifths)}${focus.fifths < 0 ? 'b' : 's'}${focus.chromatic ? '-chromatic' : ''}`;
    case 'style': return `style-${focus.style}`;
    case 'piece': return `piece-${focus.piece.id}`;
    default: return focus.kind;
  }
}

/** A focus read back from the name the log keeps of it (`focusId`); a piece's by its id. Null for a name it does not know. */
export function focusOfId(id: string): Exclude<SightFocus, { kind: 'piece' }> | { kind: 'piece'; id: string } | null {
  if (id === 'any' || id === 'rhythm' || id === 'staves') return { kind: id };
  const intervals = /^intervals-(\d)$/u.exec(id);
  if (intervals) return { kind: 'intervals', widest: Number(intervals[1]) };
  const key = /^key-(\d)([bs])(-chromatic)?$/u.exec(id);
  if (key) return { kind: 'key', fifths: Number(key[1]) * (key[2] === 'b' && key[1] !== '0' ? -1 : 1), chromatic: key[3] !== undefined };
  const style = STYLES.find((s) => id === `style-${s}`);
  if (style) return { kind: 'style', style };
  return id.startsWith('piece-') ? { kind: 'piece', id: id.slice('piece-'.length) } : null;
}
