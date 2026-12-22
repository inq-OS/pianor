/** What the manager's page shows of a row (ft_Y_19.AC3): the order of the rows and the key's name. */
import type { Language } from '../core/text/language';
import type { StringKey } from '../core/text/strings';

export interface ManagerRow {
  id: string;
  name: string;
  title: string;
  kind: 'image' | 'score';
  state: 'waiting' | 'reading' | 'read' | 'failed';
  /** The reading's own English words, and the kind of trouble the page words itself. */
  reason?: string;
  code?: 'unread' | 'untaken' | 'several';
  read?: {
    bars: number;
    beats: number;
    unit?: number;
    fifths: number;
    mode: 'major' | 'minor';
    hands: 'RH' | 'LH' | 'both';
    problemBars: number[];
    readiness: number;
    stavesUneven: boolean;
  };
  /** Where its piece went (ft_Y_19.AC5). */
  out?: { kind: 'own'; id: string };
}

/** Why a row was not read, in the page's language; a row from before the kind was kept says only that it could not be read. */
export function whyKey(row: Pick<ManagerRow, 'code'>): StringKey {
  return `manager.why.${row.code ?? 'unread'}`;
}

/** The rows as added, or the most ready first (rows not read yet after them, as added). */
export function sortRows(rows: readonly ManagerRow[], order: 'added' | 'ready'): ManagerRow[] {
  const list = [...rows];
  if (order === 'added') return list;
  const score = (r: ManagerRow) => (r.read ? r.read.readiness : -1);
  return list.sort((a, b) => score(b) - score(a));
}

const MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
/** Estonian note names: B is H, a flat ends in -es (-s after a vowel), a sharp in -is. */
const ET: Record<string, string> = { B: 'H', Bb: 'B', Eb: 'Es', Ab: 'As', Db: 'Des', Gb: 'Ges', Cb: 'Ces' };

function etName(note: string): string {
  return ET[note] ?? note.replace('#', 'is');
}

/** The key by its sharps or flats: "D major", "B minor"; in Estonian "D-duur", "h-moll". */
export function keyName(fifths: number, mode: 'major' | 'minor', lang: Language): string {
  const note = (mode === 'major' ? MAJOR : MINOR)[Math.max(-7, Math.min(7, fifths)) + 7] ?? 'C';
  if (lang === 'en') return `${note.replace('#', '♯').replace(/b$/u, '♭')} ${mode}`;
  return mode === 'major' ? `${etName(note)}-duur` : `${etName(note).toLowerCase()}-moll`;
}
