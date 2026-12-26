/**
 * The marks of a lesson's staff that name how a phrase is played and built (ft_1_39 slice 4): a slur's joined notes and the
 * lift after them, a sign on a note, bars played twice and their endings, a motif that comes back, a phrase; and whether the
 * staff's notes are what such a mark says. Pure: no DOM, no engine.
 */
import { noteName, type Spelling } from '../chart/pitch';
import type { Dynamic } from '../chart/dynamics';
import type { RoadSign } from '../chart/roadMap';
import { wordKind } from '../chart/words';
import type { StaffWriting } from './parts';
import { DANCE_BARS, danceRight, isDance } from './dances';
import { FORM_MARKS, formMarkRight, isFormMark, isVoiceAsked, VOICE_ASKED } from './form';
import { isSimile, isWordMark, WORD_MARKS, type WordMark } from './along';
import { isPortato, metronomeOf, type StaffSign } from './phrase';
import { beatsInBar, beatsOf, startBars, strikesOf } from './strikes';

/** Each loudness by its name in a mark. */
export const LOUDNESS_MARKS = { pianissimo: 'pp', piano: 'p', mezzoPiano: 'mp', mezzoForte: 'mf', forte: 'f', fortissimo: 'ff' } as const satisfies Readonly<Record<string, Dynamic>>;
/** The marks of single notes that carry a sign of their own, by that sign. */
const NOTE_MARKS = { staccato: 'staccato', accent: 'accent', fermata: 'fermata', tenuto: 'tenuto', staccatissimo: 'staccatissimo', marcato: 'marcato', sforzando: 'sf', sforzato: 'sfz', fortePiano: 'fp', trill: 'trill', upperMordent: 'upperMordent', lowerMordent: 'lowerMordent', ornamentTurn: 'turn', leaningNote: 'leaning', courtesy: 'courtesy' } as const satisfies Readonly<Record<string, StaffSign>>;
/** The marks that name a tempo word, by that word. */
export const TEMPO_MARKS = { largo: 'Largo', adagio: 'Adagio', andante: 'Andante', moderato: 'Moderato', allegro: 'Allegro', presto: 'Presto' } as const;
/** What a word does to the tempo, by its mark. */
const PACE_MARKS = ['ritardando', 'accelerando', 'aTempo'] as const;
/** The signs that send the player round the piece, by their marks. */
const ROAD_MARKS = { daCapo: ['D.C.', 'D.C. al Fine', 'D.C. al Coda'], fine: ['fine'], dalSegno: ['D.S.', 'D.S. al Fine', 'D.S. al Coda'], segno: ['segno'], toCoda: ['toCoda'], coda: ['coda'] } as const satisfies Readonly<Record<string, readonly RoadSign[]>>;
export const SIGN_KINDS = ['legato', 'lift', 'staccato', 'accent', 'fermata', 'pianissimo', 'piano', 'mezzoPiano', 'mezzoForte', 'forte', 'fortissimo', 'twice', 'firstTime', 'secondTime', 'motifAgain', 'phrase', 'tenuto', 'staccatissimo', 'marcato', 'portato', 'crescendo', 'diminuendo', 'sforzando', 'sforzato', 'fortePiano', 'largo', 'adagio', 'andante', 'moderato', 'allegro', 'presto', 'ritardando', 'accelerando', 'aTempo', 'daCapo', 'fine', 'dalSegno', 'segno', 'toCoda', 'coda', 'trebleClef', 'bassClef', 'octaveUp', 'octaveDown', 'twoOctavesUp', 'trill', 'upperMordent', 'lowerMordent', 'ornamentTurn', 'leaningNote', 'courtesy', 'graceNote', 'glissando', 'rolled', 'phraseMark', 'metronome', ...(Object.keys(WORD_MARKS) as WordMark[]), 'sustainPedal', 'simile', ...FORM_MARKS, ...DANCE_BARS, ...VOICE_ASKED] as const;
export type SignKind = (typeof SIGN_KINDS)[number];
export const isSignMark = (kind: string): kind is SignKind => (SIGN_KINDS as readonly string[]).includes(kind);

/** The sign each mark of a single note names. */
const signNamed = (kind: SignKind): StaffSign | null => (kind in NOTE_MARKS ? NOTE_MARKS[kind as keyof typeof NOTE_MARKS] : kind in LOUDNESS_MARKS ? LOUDNESS_MARKS[kind as keyof typeof LOUDNESS_MARKS] : null);

/** The marks whose sign stands over the staff itself (words, the road's signs, 8va, an ornament), the lower of two voices, a variation's new notes under its bracket, and the figures of a bass note, which are written under it: their names go under it. */
const NAMED_UNDER: readonly string[] = ['octaveUp', 'twoOctavesUp', 'metronome', 'trill', 'upperMordent', 'lowerMordent', 'ornamentTurn', 'lowerVoice', 'newNote', 'figureFive', 'figureSix', 'figureSixFour'];
export const isNamedUnder = (kind: string): boolean => NAMED_UNDER.includes(kind) || kind in TEMPO_MARKS || (PACE_MARKS as readonly string[]).includes(kind) || kind in ROAD_MARKS || isWordMark(kind) || kind === 'simile';

const OCTAVE_LINES = { octaveUp: '8va', octaveDown: '8vb', twoOctavesUp: '15ma' } as const;
const isLineMark = (kind: SignKind): kind is keyof typeof OCTAVE_LINES => kind in OCTAVE_LINES;

/** Whether what stands along the notes from `from` to `to` (hairpins, words, octave lines, clefs, the road's signs) is what the mark says; null for a mark of something else. */
function alongRight(kind: SignKind, from: number, to: number, written: readonly Spelling[], { hairpins = [], words = [], octaves = [], clefChanges = [], road = [], pedals = [], beats, measure }: StaffWriting): boolean | null {
  const word = words.find(([at]) => at === from)?.[1];
  if (isLineMark(kind)) return octaves.some((line) => line[0] === from && line[1] === to && line[2] === OCTAVE_LINES[kind]);
  if (isWordMark(kind) || kind === 'simile') return from === to && word !== undefined && (kind === 'simile' ? isSimile(word) : word === WORD_MARKS[kind]);
  if (kind === 'sustainPedal') return pedals.some((down) => down[0] === from && down[1] === to);
  if (kind in TEMPO_MARKS) return from === to && word === TEMPO_MARKS[kind as keyof typeof TEMPO_MARKS];
  if (kind in ROAD_MARKS) {
    const bar = startBars(beats ?? written.map(() => 1), beatsInBar(measure))[from], signs: readonly RoadSign[] = ROAD_MARKS[kind as keyof typeof ROAD_MARKS];
    return from === to && road.some((sign) => sign.bar === bar && signs.includes(sign.sign));
  }
  switch (kind) {
    case 'crescendo':
    case 'diminuendo':
      return hairpins.some((pin) => pin[0] === from && pin[1] === to && pin[2] === kind);
    case 'trebleClef':
    case 'bassClef':
      return from === to && clefChanges.some(([at, clef]) => at === from && clef === (kind === 'trebleClef' ? 'treble' : 'bass'));
    case 'ritardando':
    case 'accelerando':
    case 'aTempo':
      return from === to && word !== undefined && wordKind(word) === { ritardando: 'slower', accelerando: 'faster', aTempo: 'back' }[kind];
    default:
      return null;
  }
}

/** Whether a part of the tune, a voice, an ornament or a metronome mark is what the mark says; null for a mark of something else. */
function noteRight(kind: SignKind, from: number, to: number, written: readonly Spelling[], staff: StaffWriting): boolean | null {
  const { signs = [], beats } = staff;
  if (isDance(kind)) return !staff.chords && !staff.rhythm && staff.measure !== 'whole' && danceRight(kind, from, to, { written, inBar: beatsInBar(staff.measure), beats: beats ?? beatsOf(written.map((_, i) => [i]), staff.ties) });
  if (isFormMark(kind)) return !staff.chords && formMarkRight(kind, from, to, { written, beats: beats ?? beatsOf(written.map((_, i) => [i]), staff.ties) });
  if (isVoiceAsked(kind)) return from === to && staff.lower !== undefined && staff.lower.includes(from) === (kind === 'lowerVoice');
  if (kind === 'metronome') return from === to && staff.words?.some(([at, text]) => at === from && metronomeOf(text) !== null) === true;
  if (kind === 'graceNote') return from === to && staff.graces?.some(([at]) => at === from) === true;
  if (kind === 'glissando') return to === from + 1 && signs.some(([at, s]) => at === from && s === 'gliss');
  if (kind === 'rolled') return signs.some(([at, s]) => at === from && s === 'rolled') && strikesOf(written.length, staff.chords).some((strike) => strike[0] === from && strike.at(-1) === to);
  return null;
}

/** Whether the notes from `from` to `to` are what the mark says of them. */
export function signMarkRight(kind: SignKind, from: number, to: number, written: readonly Spelling[], staff: StaffWriting): boolean {
  const { slurs = [], signs = [], repeats = [], beats } = staff, sign = signNamed(kind);
  if (sign) return from === to && signs.some(([at, s]) => at === from && s === sign);
  const along = alongRight(kind, from, to, written, staff);
  if (along !== null) return along;
  const grown = noteRight(kind, from, to, written, staff);
  if (grown !== null) return grown;
  if (kind === 'phraseMark') return slurs.some((slur) => slur[0] === from && slur[1] === to);
  if (kind === 'portato') return from === to && isPortato(staff, from);
  if (kind === 'legato') return slurs.some((slur) => slur[0] === from && slur[1] === to);
  if (kind === 'lift') return from === to && to < written.length - 1 && slurs.some((slur) => slur[1] === to);
  if (kind === 'motifAgain') {
    const count = to - from + 1;
    return from >= count && written.slice(from, to + 1).every((note, i) => noteName(note) === noteName(written[i]!) && beats?.[from + i] === beats?.[i]);
  }
  const lengths = beats ?? written.map(() => 1), longest = Math.max(...lengths.slice(from, to + 1));
  // a phrase comes to rest: its last note is its longest
  if (kind === 'phrase') return to > from && lengths[to] === longest && lengths.slice(from, to).every((length) => length < longest);
  const bars = startBars(lengths, beatsInBar(staff.measure)), whole = (first: number, last: number) => bars.indexOf(first) === from && bars.lastIndexOf(last) === to;
  return repeats.some((r) => (kind === 'twice' ? whole(r.from, r.endings ? r.to - 1 : r.to) : r.endings === true && (kind === 'firstTime' ? whole(r.to, r.to) : whole(r.to + 1, r.to + 1))));
}
