/**
 * The photo tool's fixes for what the reading of a photo most often gets wrong (ft_Y_04 slice 5, AC18): a key signature
 * missed or misread, and a staff read in the wrong clef. They are made before the piece opens in the piece maker, from
 * what the person sees on the sheet. Pure.
 */
import { keyAlters, type Alter } from '../chart/key';
import { STEPS, type Clef, type Step } from '../chart/pitch';
import { keyAtBar, keyChanges } from './changes';
import { clefsPerBar, withClefsPerBar, type BarClefs } from './handClefs';
import { KEY_HIGH, KEY_LOW, handsOf, mapGraces, setKey, soundingMidi, type EditorHand, type EditorNote, type EditorPiece } from './model';

/** A treble staff read as bass, or the other way round: the same line is twelve letters apart (E4 and G2 on the bottom line). */
export const CLEF_STEPS = 12;

type Pitch = Pick<EditorNote, 'step' | 'octave' | 'alter'>;

/** What the person put right against the sheet: the key signature (null: as read) and how often each hand moved a clef. */
export interface PhotoFixes {
  readonly fifths: number | null;
  /** Up (a treble staff read as bass, its notes came out too low) or down (a bass staff read as treble), twelve letters each. */
  readonly clefs: Readonly<Record<EditorHand, number>>;
}

/**
 * A pitch as it would have been read: moved by whole letters, a sharp, flat or natural of its own staying the sign it is
 * and any other note taking the right key's alter on its new line. Its own is what is not the read key's: an accidental
 * that says what a misread key says (a natural printed before an F of a G major sheet read as C) cannot be told from a
 * note without one here, so it takes the new key too (the TODO in ft_Y_04).
 */
function putRight<P extends Pitch>(p: P, steps: number, from: Record<Step, Alter>, to: Record<Step, Alter>): P {
  const index = STEPS.indexOf(p.step) + p.octave * STEPS.length + steps;
  const step = STEPS[((index % STEPS.length) + STEPS.length) % STEPS.length]!;
  return { ...p, step, octave: Math.floor(index / STEPS.length), alter: p.alter === from[p.step] ? to[step] : p.alter };
}

/**
 * The piece as read with the person's fixes. Always made anew from the reading, key and clefs in one go: a fix on top of a
 * fix would take an accidental for the key's own, so a key passed on the way to the right one would wipe it out.
 * `offKeys`: a hand's move left the keyboard, so it moved only as far as every note stays on it.
 */
export function withFixes(read: EditorPiece, fixes: PhotoFixes): { piece: EditorPiece; offKeys: boolean } {
  const from = keyAlters(read.fifths);
  const fifths = fixes.fifths ?? read.fifths;
  const to = keyAlters(fifths);
  let offKeys = false;
  const moved = { RH: 0, LH: 0 };
  // the key put right is the one the sheet starts in: notes after a change of key keep the key read there (core_09.AC107)
  const changed = Math.min(Infinity, ...keyChanges(read).map((k) => k.bar));
  const put = (n: EditorNote, steps: number): EditorNote => {
    const later = n.bar >= changed ? keyAlters(keyAtBar(read, n.bar).fifths) : null;
    const right = <P extends Pitch>(p: P): P => putRight(p, steps, later ?? from, later ?? to);
    return mapGraces(right(n), right);
  };
  const onKeys = (n: EditorNote) => soundingMidi(n) >= KEY_LOW && soundingMidi(n) <= KEY_HIGH;
  for (const hand of ['RH', 'LH'] as const) {
    const notes = read.notes.filter((n) => n.hand === hand);
    while (moved[hand] !== fixes.clefs[hand]) {
      const next = moved[hand] + Math.sign(fixes.clefs[hand]);
      if (!notes.every((n) => onKeys(put(n, next * CLEF_STEPS)))) {
        offKeys = true;
        break;
      }
      moved[hand] = next;
    }
  }
  // a hand moved up was in the treble clef on the sheet where it was read in the bass clef, one moved down the other way round (core_09.AC113)
  const right = (hand: EditorHand, clef: Clef): Clef => (moved[hand] === 0 ? clef : moved[hand] > 0 ? 'treble' : 'bass');
  const of = (bar: BarClefs, hand: EditorHand) => ({ first: right(hand, bar[hand].first), inside: bar[hand].inside.map((c) => ({ ...c, clef: right(hand, c.clef) })) });
  const clefed = withClefsPerBar(setKey(read, fifths, read.mode), clefsPerBar(read).map((bar) => ({ RH: of(bar, 'RH'), LH: of(bar, 'LH') })));
  return { piece: { ...clefed, notes: read.notes.map((n) => put(n, moved[n.hand] * CLEF_STEPS)) }, offKeys };
}

/** Each hand's lowest and highest note, for the hands that have notes: a hand read in the wrong clef sits far off. */
export function handRanges(piece: EditorPiece): { hand: EditorHand; low: Pitch; high: Pitch }[] {
  return handsOf(piece).flatMap((hand) => {
    const notes = piece.notes.filter((n) => n.hand === hand).sort((a, b) => soundingMidi(a) - soundingMidi(b));
    const low = notes[0];
    const high = notes[notes.length - 1];
    return low && high ? [{ hand, low: pitchOf(low), high: pitchOf(high) }] : [];
  });
}

function pitchOf(n: Pitch): Pitch {
  return { step: n.step, octave: n.octave, alter: n.alter };
}
