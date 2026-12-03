import { abcPitch, midiToSpelling, type Spelling } from '../chart/index';
import { keyAlters } from '../chart/key';
import type { Draft, DraftVoice, Hand, Slot } from './model';
import { spellInKey } from './theory';

/** An ABC note for a MIDI number: C4 is `C`, C5 is `c`, C3 is `C,`. Only natural notes (the key of C). */
export function abcPitchOfMidi(midi: number): string {
  const { step, alter, octave } = midiToSpelling(midi);
  if (alter !== 0) throw new Error(`MIDI ${midi} needs an accidental, which the generators do not write`);
  return abcPitch(step, octave);
}

/** The K: name of the major key of each signature, by fifths + 7. */
const MAJOR_NAMES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'] as const;

/** The K: name of the major key with `fifths` sharps (or flats, below 0). */
export function majorKeyName(fifths: number): string {
  const name = MAJOR_NAMES[fifths + 7];
  if (name === undefined) throw new RangeError(`key fifths must be an integer from -7 to 7: ${fifths}`);
  return name;
}

const ACCIDENTAL: Record<number, string> = { [-2]: '__', [-1]: '_', 0: '=', 1: '^', 2: '^^' };

/** The ABC length suffix for a unit of `L:1/4`, by quarter notes: 1 is nothing, 2 is `2`, 1.5 is `3/2`, an eighth `/2`, a sixteenth `/4`. */
function abcLength(beats: number): string {
  const lengths: Record<number, string> = { 1: '', 0.5: '/2', 0.25: '/4', 0.75: '3/4', 1.5: '3/2' };
  const known = lengths[beats];
  if (known !== undefined) return known;
  if (Number.isInteger(beats)) return String(beats);
  throw new Error(`a length of ${beats} beats cannot be written`);
}

/**
 * The accidentals of one bar as ABC reads them: the key signature, unless a note earlier in the bar on the same line or
 * space wrote another; a note writes one only where it differs from that.
 */
class BarAccidentals {
  private readonly written = new Map<string, number>();
  constructor(private readonly signature: Record<Spelling['step'], number>) {}

  /** The ABC text of a note: its accidental where one is needed, then its pitch. */
  pitch(spelling: Spelling): string {
    const place = `${spelling.step}${spelling.octave}`;
    const now = this.written.get(place) ?? this.signature[spelling.step];
    const sign = spelling.alter === now ? '' : ACCIDENTAL[spelling.alter];
    if (sign === undefined) throw new Error(`an alteration of ${spelling.alter} cannot be written`);
    this.written.set(place, spelling.alter);
    return `${sign}${abcPitch(spelling.step, spelling.octave)}`;
  }
}

/** The finger for a note of a hand: its MIDI number and its place among the hand's sounding notes (0 first). */
export type FingerFor = (hand: Hand, midi: number, index: number) => number | undefined;

function abcBar(slots: readonly Slot[], barBeats: number, hand: Hand, fingerFor: FingerFor, counter: { next: number }, fifths: number): string {
  if (slots.length === 1 && slots[0]!.midi === null && slots[0]!.beats === barBeats) return 'Z';
  const accidentals = new BarAccidentals(keyAlters(fifths));
  return slots
    .map((slot) => {
      if (slot.midi === null) return `z${abcLength(slot.beats)}`;
      const finger = fingerFor(hand, slot.midi, counter.next++);
      const pitch = accidentals.pitch(slot.spelling ?? spellInKey(slot.midi, fifths));
      return `${finger === undefined ? '' : `!${finger}!`}${pitch}${abcLength(slot.beats)}`;
    })
    .join(' ');
}

function abcVoice(voice: DraftVoice, barBeats: number, fingerFor: FingerFor, fifths: number): string {
  const counter = { next: 0 };
  return `${voice.bars.map((bar) => abcBar(bar, barBeats, voice.hand, fingerFor, counter, fifths)).join(' | ')} |]`;
}

/**
 * ABC text for a draft: the header, a comment line, and one line of music per hand (right hand first). Fingers come from
 * `fingerFor`; a note it has no finger for is written without one. The text is what a person would write by hand, so the
 * same compiler, linter and preview read it.
 */
export function writeAbc(draft: Draft, fingerFor: FingerFor): string {
  const barBeats = (draft.meter.num * 4) / draft.meter.den;
  const fifths = draft.fifths ?? 0;
  const lines = ['X:1', `T:${draft.title}`, `M:${draft.meter.num}/${draft.meter.den}`, 'L:1/4', `Q:1/4=${draft.bpm}`, `K:${majorKeyName(fifths)}`, `% ${draft.comment}`];
  const voices = [...draft.voices].sort((a, b) => (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1));
  if (voices.length === 1) {
    lines.push(abcVoice(voices[0]!, barBeats, fingerFor, fifths));
  } else {
    for (const v of voices) lines.push(`V:${v.hand} clef=${v.hand === 'RH' ? 'treble' : 'bass'}`);
    for (const v of voices) lines.push(`V:${v.hand}`, abcVoice(v, barBeats, fingerFor, fifths));
  }
  return `${lines.join('\n')}\n`;
}
