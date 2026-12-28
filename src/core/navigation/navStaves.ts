/**
 * Harder reading on the way round the game (ft_1_90 rule 19): the staves the notes of the piano navigation stand on. A
 * beginner has the notes from middle C up; the bass staff and notes further out come one by one, as the student reads them
 * elsewhere, or as the teacher sets it. Pure.
 */
import { median } from '../median';
import type { PracticeRecord } from '../trainer/noteBook';
import { reachItem } from '../trainer/reachRecord';
import { backKey, callKeys, chooseKeys, nextKey, PIANO_NAV_RULES, spaced, whiteKeysUp, type EndKeys } from './pianoNavigation';

/** Eight white keys on one staff: the lowest of them, and the clef they are written in. */
export interface NavStaff {
  readonly from: number;
  readonly clef: 'treble' | 'bass';
}

/** `AX-3 provisional:` the ladder: middle C up, an octave down to middle C in the bass, up from the G line, and from the bass's lowest space. No note needs more than one ledger line. */
export const NAV_STAVES: readonly NavStaff[] = [{ from: 60, clef: 'treble' }, { from: 48, clef: 'bass' }, { from: 67, clef: 'treble' }, { from: 41, clef: 'bass' }];
/** The keys of a staff; a page may have fewer. */
const KEYS = 8;

/** The keys of a page of `count` things on `staff`. The first staff bends to a short keyboard (`chooseKeys`). */
export function staffKeys(ends: EndKeys, staff: NavStaff, count: number): number[] {
  return spaced(staff === NAV_STAVES[0] ? chooseKeys(ends) : whiteKeysUp(staff.from, ends.high, PIANO_NAV_RULES.notes, [backKey(ends), nextKey(ends)]), count);
}

/** Whether the student reads half of the notes the staff adds to the ones before it. */
export function staffRead(record: PracticeRecord, staff: NavStaff): boolean {
  const keys = (of: NavStaff) => whiteKeysUp(of.from, Infinity, KEYS);
  const before = NAV_STAVES.slice(0, NAV_STAVES.indexOf(staff)).flatMap(keys), own = keys(staff).filter((midi) => !before.includes(midi));
  return own.filter((midi) => noteRead(record, midi)).length >= own.length * PIANO_NAV_RULES.growShare;
}

/** Asked often enough of late, most of them right at once and soon. */
function noteRead(record: PracticeRecord, midi: number): boolean {
  return [`note:${midi}`, reachItem(midi)].some((item) => {
    const stat = record.items[item];
    if (!stat) return false;
    let asked = 0, missed = 0, since = '';
    for (const day of Object.keys(stat.days).sort().reverse()) {
      if (asked >= PIANO_NAV_RULES.growAsks) break;
      asked += stat.days[day]![0];
      missed += stat.days[day]![1];
      since = day;
    }
    const ms = median(stat.times.flatMap(([day, time]) => (day >= since ? [time] : [])));
    return asked >= PIANO_NAV_RULES.growAsks && missed <= asked * PIANO_NAV_RULES.growMissed && ms !== null && ms <= PIANO_NAV_RULES.growMs;
  });
}

/**
 * The staves a student chooses on, the first one always: `set`, as many of the ladder as the teacher said; else each one the
 * student reads (`staffRead`). One without room between the end keys is left out, and so are all others while a page has more
 * notes than a staff holds.
 */
export function navStaves(ends: EndKeys, set: number | undefined, record: PracticeRecord | null): NavStaff[] {
  const wanted = NAV_STAVES.filter((staff, i) => i === 0 || (set === undefined ? record !== null && staffRead(record, staff) : i < set));
  const per = chooseKeys(ends).length, lowest = Math.max(...callKeys({ low: ends.low, high: ends.high }));
  return wanted.filter((staff, i) => i === 0 || (PIANO_NAV_RULES.notes <= KEYS && staff.from > lowest && staffKeys(ends, staff, per).length === per));
}

/** The staff of a page of notes: they take turns, so the same thing is not always the same key. */
export const staffOf = (staves: readonly NavStaff[], visit: number, page: number): NavStaff => staves[(visit + page) % staves.length]!;
