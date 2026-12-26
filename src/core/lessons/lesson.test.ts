// Covers ft_1_39.AC2, ft_1_39.AC6, ft_1_39.AC9, ft_1_39.AC10 (on the frozen format 1 files: format 1 still loads; format 2 in source.test.ts).
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../tests/fixtures/lessons-v1/half-step.json';
import majorScale from '../../../tests/fixtures/lessons-v1/major-scale.json';
import wholeStep from '../../../tests/fixtures/lessons-v1/whole-step.json';
import { diatonicIndex, midiToSpelling, noteName, parseNoteName, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { strings } from '../text/strings.ts';
import { loadCatalog } from './catalog.ts';
import { lessonChart } from './chart.ts';
import { chordSymbol, itemsSchema, lessonItems, loadLessons, MAJOR_SCALE, signsOfKey, spellingsOf, staffPlaceOf, standingMarks, staysInLesson, turnedNumbers, type LessonItem, type LessonItems } from './lesson.ts';
import { spelledNotes, type MarkKind } from './parts.ts';
import { rhythmQuestion } from './rhythm.ts';
import { takeKey } from './strikes.ts';

const catalog = loadCatalog(catalogJson);
const known = (key: string) => key in strings;
const all = [halfStep, wholeStep, majorScale];

describe('lessons as content (ft_1_39.AC6)', () => {
  it('ft_1_39.AC6 loads the first three lessons, each naming the catalog topic it teaches and the ones it needs', () => {
    const lessons = loadLessons(all, catalog, known);
    expect(lessons.map((l) => l.topic)).toEqual(['D1', 'D2', 'E1']);
    expect(lessons.find((l) => l.topic === 'E1')?.needs).toEqual(['D2', 'D3']);
  });

  it('ft_1_39.AC6 refuses a lesson naming a topic or a need the catalog does not know', () => {
    expect(() => loadLessons([{ ...halfStep, topic: 'Z9' }], catalog, known)).toThrow(/Z9/);
    expect(() => loadLessons([{ ...halfStep, needs: ['A1', 'Q99'] }], catalog, known)).toThrow(/Q99/);
  });

  it('refuses two lessons for one topic, a line with no string key, a mark past its notes and another version', () => {
    expect(() => loadLessons([halfStep, { ...halfStep, id: 'again' }], catalog, known)).toThrow(/D1/);
    expect(() => loadLessons([{ ...halfStep, playAlong: { ...halfStep.playAlong, line: 'lessons.no.such.line' } }], catalog, known)).toThrow(/lessons\.no\.such\.line/);
    expect(() => loadLessons([{ ...halfStep, show: { ...halfStep.show, marks: [{ from: 0, to: 99, kind: 'half' }] } }], catalog, known)).toThrow(/mark/);
    expect(() => loadLessons([{ ...halfStep, schemaVersion: 2 }], catalog, known)).toThrow();
    expect(() => loadLessons([{ ...halfStep, show: { ...halfStep.show, marks: [{ from: 0, to: 1, kind: 'half' }] } }], catalog, known)).toThrow(/half mark/);
  });

  it('ft_1_39.AC2 has no level, range or lock field: a lesson opens for every player', () => {
    const fields = ['check', 'encompasses', 'id', 'needs', 'pitfall', 'playAlong', 'schemaVersion', 'show', 'topic', 'try'];
    for (const lesson of loadLessons(all, catalog, known)) expect(fields).toEqual(expect.arrayContaining(Object.keys(lesson)));
  });
});

describe('lessonItems', () => {
  const step = (semitones: 1 | 2, direction: 'up' | 'down'): LessonItems => ({ kind: 'step', semitones, direction });

  it('makes step items whose answer is the shown note moved by the step, the same seed giving the same items', () => {
    const items = lessonItems(step(1, 'up'), 'seed', 20);
    expect(items).toEqual(lessonItems(step(1, 'up'), 'seed', 20));
    for (const item of items) expect(item.answer).toEqual([item.shown[0]! + 1]);
    for (const item of lessonItems(step(2, 'down'), 's', 20)) expect(item.answer).toEqual([item.shown[0]! - 2]);
  });

  it('never asks the same note twice in a row and stays in the right hand from middle C', () => {
    const items = lessonItems(step(1, 'up'), 'x', 40);
    for (let i = 1; i < items.length; i++) expect(items[i]!.shown).not.toEqual(items[i - 1]!.shown);
    for (const item of items) for (const k of [...item.shown, ...item.answer]) expect(k >= 59 && k <= 74, String(k)).toBe(true);
  });

  it('does not start with the question asked just before it', () => {
    for (let after = 60; after <= 72; after++) {
      for (const seed of ['a', 'b', 'c']) expect(lessonItems(step(1, 'up'), seed, 1, { shown: [after], answer: [] })[0]!.shown).not.toEqual([after]);
    }
  });

  it('asks the E and H half steps among the others, the classic mistake (pitfall)', () => {
    const starts = new Set(lessonItems(step(1, 'up'), 'y', 60).map((i) => i.shown[0]));
    expect(starts.has(64) && starts.has(71)).toBe(true);
  });

  it('asks minor scales by their steps, the seventh note raised in the harmonic one, each letter once', () => {
    const steps = (form: 'natural' | 'harmonic') => new Set(lessonItems({ kind: 'minorScale', form }, 's', 60).map((q) => {
      expect(q.spelled!.answer.slice(0, 7).map((n) => n.step).sort().join('')).toBe('ABCDEFG');
      return q.answer.map((midi) => midi - q.answer[0]!).join(' ');
    }));
    expect([...steps('natural')]).toEqual(['0 2 3 5 7 8 10 12']);
    expect([...steps('harmonic')]).toEqual(['0 2 3 5 7 8 11 12']);
  });

  it('asks every minor key once before one comes again', () => {
    for (let seed = 0; seed < 40; seed++) expect(new Set(lessonItems({ kind: 'minorScale', form: 'natural' }, `${seed}`, 5).map((q) => q.sign))).toEqual(new Set(['Am▲', 'Cm▲', 'Dm▲', 'Em▲', 'Gm▲']));
  });

  it('asks the relative minor three half steps under the major key, two letters down, after the key signature', () => {
    const asked = new Map(lessonItems({ kind: 'relativeMinor' }, 's', 100).map((q) => {
      expect(q.shown[0]! - q.answer[0]!).toBe(3);
      expect(q.answer[0]).toBeGreaterThanOrEqual(60);
      return [q.fifths, [...q.spelled!.shown, ...q.spelled!.answer].map((n) => noteName(n).replace(/\d/, '')).join(' ')];
    }));
    expect(Object.fromEntries(asked)).toEqual({ '-3': 'Eb C', '-1': 'F D', '0': 'C A', '1': 'G E', '2': 'D B', '3': 'A F#' });
  });

  it('asks a chord on its third or fifth: the lowest note shown, the symbol names both, each inversion in every check', () => {
    for (let seed = 0; seed < 40; seed++) {
      const items = lessonItems({ kind: 'triad', inversions: [1, 2] }, `${seed}`, 8);
      for (const q of items) {
        expect(q.shown).toEqual([Math.min(...q.answer)]);
        const [chord, lowest] = q.sign!.split('/');
        expect(lowest).toBe(q.spelled!.answer[0]!.step);
        expect(chord![0]).not.toBe(lowest);
        expect(q.answer[2]! - q.answer[0]!).toBeLessThan(12);
      }
      const fourthUp = items.map((q) => q.answer[1]! - q.answer[0]! === 5);
      expect(fourthUp.filter(Boolean)).toHaveLength(4);
    }
  });

  it('asks a place of the key by its number, a note of that major scale over the first, every place in each check', () => {
    for (let seed = 0; seed < 40; seed++) {
      const items = lessonItems({ kind: 'place', places: [2, 3, 4, 5, 6, 7] }, `${seed}`, 8);
      for (const q of items) expect(q.answer[0]! - q.shown[0]!, q.sign).toBe(MAJOR_SCALE[Number(q.sign!.split(' ')[1]![0]) - 1]);
      expect(new Set(items.map((q) => q.sign!.split(' ')[1])).size).toBe(6);
    }
    const written = lessonItems({ kind: 'place', places: [4, 7] }, 's', 60).map((q) => `${q.sign} ${noteName(q.spelled!.answer[0]!)}`);
    expect(written).toEqual(expect.arrayContaining(['D: 7▲ C#5', 'E♭: 4▲ Ab4', 'F: 4▲ Bb4', 'A: 7▲ G#5']));
  });

  it('asks the chords I, IV and V of a key as major chords over its first note, each in every check', () => {
    const written = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const items = lessonItems({ kind: 'numeral' }, `${seed}`, 8);
      for (const q of items) {
        expect(q.answer.map((midi) => midi - q.answer[0]!)).toEqual([0, 4, 7]);
        written.add(`${q.sign} ${q.spelled!.answer.map(noteName).join(' ')}`);
      }
      expect(new Set(items.map((q) => q.sign!.split(' ')[1]))).toEqual(new Set(['I', 'IV▲', 'V▲']));
    }
    expect([...written]).toEqual(expect.arrayContaining(['G: I G4 B4 D5', 'G: IV▲ C5 E5 G5', 'G: V▲ D5 F#5 A5', 'E♭: IV▲ Ab4 C5 Eb5', 'A: V▲ E5 G#5 B5']));
  });

  it('asks the seven chords of a key by their numerals, each as its place in the major scale makes it, none over C6', () => {
    const chords = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'] as const, all = lessonItems({ kind: 'numeral', chords: [...chords] }, 's', 400);
    const in_ = (key: string) => Object.fromEntries(all.filter((q) => q.sign!.startsWith(`${key}: `)).map((q) => [q.sign!.split(' ')[1]!.replace('▲', ''), q.spelled!.answer.map(noteName).join(' ')]));
    expect(in_('C')).toEqual({ I: 'C4 E4 G4', ii: 'D4 F4 A4', iii: 'E4 G4 B4', IV: 'F4 A4 C5', V: 'G4 B4 D5', vi: 'A4 C5 E5', 'vii°': 'B4 D5 F5' });
    expect(in_('D')).toMatchObject({ ii: 'E4 G4 B4', iii: 'F#4 A4 C#5', 'vii°': 'C#5 E5 G5' });
    expect(in_('E♭')).toMatchObject({ ii: 'F4 Ab4 C5', 'vii°': 'D5 F5 Ab5' });
    expect(in_('A')['vii°']).toBeUndefined();
    expect(Math.max(...all.flatMap((q) => q.answer))).toBeLessThanOrEqual(84);
    for (let seed = 0; seed < 30; seed++) expect(new Set(lessonItems({ kind: 'numeral', chords: ['two', 'three', 'six', 'seven'] }, `${seed}`, 4).map((q) => q.sign!.split(' ')[1])).size).toBe(4);
  });

  it('a numeral\'s mark stands on the chord its place makes and no other', () => {
    const names = 'D4 F4 A4 D4 F#4 A4 B4 D5 F5', notes = [62, 65, 69, 62, 66, 69, 71, 74, 77];
    const marks = (['two', 'two', 'seven'] as const).map((kind, i) => ({ from: 3 * i, to: 3 * i + 2, kind }));
    expect(standingMarks({ notes, names, marks })).toEqual([marks[0], marks[2]]);
    expect(standingMarks({ notes, names, marks, fifths: 1 })).toEqual([]);
  });

  it('asks the melodic minor up with its sixth and seventh raised and down without', () => {
    const all = new Map(lessonItems({ kind: 'minorScale', form: 'melodic' }, 's', 40).map((q) => [q.sign, q.spelled!.answer.map(noteName).join(' ')]));
    expect(all.get('Am▲▼')).toBe('A4 B4 C5 D5 E5 F#5 G#5 A5 G5 F5 E5 D5 C5 B4 A4');
    expect(all.get('Cm▲▼')).toBe('C4 D4 Eb4 F4 G4 A4 B4 C5 Bb4 Ab4 G4 F4 Eb4 D4 C4');
    expect(all.size).toBe(5);
  });

  it('asks the half-diminished and the diminished seventh, no sign on a white key', () => {
    const all = new Map(lessonItems({ kind: 'seventh', kinds: ['halfDiminishedSeventh', 'diminishedSeventh'] }, 's', 400).map((q) => [q.sign, q.spelled!.answer.map(noteName).join(' ')]));
    expect(Object.fromEntries(all)).toEqual({
      'Cm7♭5': 'C4 Eb4 Gb4 Bb4', 'Dm7♭5': 'D4 F4 Ab4 C5', 'Em7♭5': 'E4 G4 Bb4 D5', 'Gm7♭5': 'G4 Bb4 Db5 F5', 'Am7♭5': 'A4 C5 Eb5 G5',
      'C♯dim7': 'C#4 E4 G4 Bb4', 'D♯dim7': 'D#4 F#4 A4 C5', Edim7: 'E4 G4 Bb4 Db5', 'F♯dim7': 'F#4 A4 C5 Eb5', 'G♯dim7': 'G#4 B4 D5 F5', Adim7: 'A4 C5 Eb5 Gb5',
    });
  });

  it('writes a chord\'s root in the letters the player reads', () => {
    const written = ['B4', 'D5', 'F5'].map(parseNoteName);
    expect(['B', 'H'].map((naming) => chordSymbol(written, 'diminished', naming as 'B' | 'H')!.symbol)).toEqual(['Bdim', 'Hdim']);
    expect(chordSymbol(['Bb4', 'D5', 'F5'].map(parseNoteName), 'major', 'H')!.symbol).toBe('B');
  });

  it('asks seventh chords by their symbol, each kind as often as the other, or each root once when there is one kind', () => {
    const all = new Map(lessonItems({ kind: 'seventh', kinds: ['dominantSeventh', 'majorSeventh', 'minorSeventh'] }, 's', 200).map((q) => [q.sign, q.spelled!.answer.map(noteName).join(' ')]));
    expect([all.get('C7'), all.get('Cmaj7'), all.get('Cm7'), all.get('A7'), all.get('Dm7')]).toEqual(['C4 E4 G4 Bb4', 'C4 E4 G4 B4', 'C4 Eb4 G4 Bb4', 'A4 C#5 E5 G5', 'D4 F4 A4 C5']);
    for (let seed = 0; seed < 40; seed++) {
      expect(lessonItems({ kind: 'seventh', kinds: ['majorSeventh', 'dominantSeventh'] }, `${seed}`, 8).filter((q) => q.sign!.includes('maj'))).toHaveLength(4);
      expect(new Set(lessonItems({ kind: 'seventh', kinds: ['dominantSeventh'] }, `${seed}`, 6).map((q) => q.sign)).size).toBe(6);
    }
  });

  it('ft_1_39.AC12 a mark falls away once the teacher has changed the notes under it, and the marks still true stand', () => {
    const chords = { notes: [60, 64, 67, 67, 71, 74, 60, 64, 67], names: 'C4 E4 G4 G4 B4 D5 C4 E4 G4' };
    const numerals = (['one', 'four', 'five', 'one'] as const).map((kind, i) => ({ from: 3 * i, to: 3 * i + 2, kind }));
    expect(standingMarks({ ...chords, marks: numerals })).toEqual([numerals[0]]);
    const places = (['tonic', 'supertonic', 'mediant'] as const).map((kind, i) => ({ from: i, to: i, kind }));
    expect(standingMarks({ notes: [60, 64, 65], marks: places })).toEqual([places[0]]);
    expect(standingMarks({ notes: [60, 62, 64], marks: places })).toEqual(places);
  });

  it('writes a chord\'s symbol from its notes, with the lowest after a stroke when it is not the root', () => {
    const symbol = (names: string, kind: 'major' | 'minor') => chordSymbol(names.split(' ').map(parseNoteName), kind);
    expect(symbol('C4 E4 G4', 'major')).toEqual({ root: 'C', symbol: 'C' });
    expect(symbol('E4 G4 C5', 'major')).toEqual({ root: 'C', symbol: 'C/E' });
    expect(symbol('F4 Bb4 D5', 'major')).toEqual({ root: 'B♭', symbol: 'B♭/F' });
    expect(symbol('C4 E4 A4', 'minor')).toEqual({ root: 'A', symbol: 'Am/C' });
    expect(symbol('C4 E4 A4', 'major')).toBeNull();
    // F minor with its third written as a sharp, as notes without names are
    expect(symbol('F4 G#4 C5', 'minor')).toBeNull();
  });

  it('asks perfect fourths and fifths by their half steps, and in every check the two that need a black key', () => {
    for (let seed = 0; seed < 50; seed++) {
      const items = lessonItems({ kind: 'perfect' }, `${seed}`, 8);
      for (const q of items) expect([q.sign, q.answer[0]! - q.shown[0]!], q.shown.join()).toEqual(q.sign === '4▲' ? ['4▲', 5] : ['5▲', 7]);
      const written = items.map((q) => `${noteName(q.spelled!.shown[0]!)} ${noteName(q.spelled!.answer[0]!)}`);
      expect(written).toEqual(expect.arrayContaining(['F4 Bb4', 'B4 F#5']));
      expect(written.every((w, i) => w !== written[i - 1])).toBe(true);
    }
  });

  it('asks each kind of chord named as often as the others, none with a flat or a sharp on a white key', () => {
    for (let seed = 0; seed < 50; seed++) {
      const signs = lessonItems({ kind: 'triad', kinds: ['diminished', 'augmented'] }, `${seed}`, 8).map((q) => q.sign!);
      expect(signs.filter((sign) => sign.endsWith('dim'))).toHaveLength(4);
      expect(new Set(signs).size).toBe(8);
      expect(signs).not.toContain('Fdim');
    }
  });

  it('makes major scale items: the tonic shown, the scale one octave up as the answer', () => {
    for (const item of lessonItems({ kind: 'majorScale' }, 'z', 10)) {
      expect(item.answer).toEqual(MAJOR_SCALE.map((i) => item.shown[0]! + i));
    }
  });

  it('ft_1_39.AC9 asks all twelve major scales when told to, each letter once: a flat key in flats, F sharp with its E sharp', () => {
    const items = lessonItems({ kind: 'majorScale', keys: 'all' }, 'keys', 300);
    const written = new Map(items.map((i) => [noteName(i.spelled!.shown[0]!), i]));
    const scale = (tonic: string) => written.get(tonic)?.spelled?.answer.map(noteName).join(' ');
    expect(written.size).toBe(12);
    expect(scale('F4')).toBe('F4 G4 A4 Bb4 C5 D5 E5 F5');
    expect(scale('Bb4')).toBe('Bb4 C5 D5 Eb5 F5 G5 A5 Bb5');
    expect(scale('Eb4')).toBe('Eb4 F4 G4 Ab4 Bb4 C5 D5 Eb5');
    expect(scale('D4')).toBe('D4 E4 F#4 G4 A4 B4 C#5 D5');
    expect(scale('F#4')).toBe('F#4 G#4 A#4 B4 C#5 D#5 E#5 F#5');
    for (const item of written.values()) expect(item.answer).toEqual(MAJOR_SCALE.map((s) => item.shown[0]! + s));
  });

  it('ft_1_39.AC9 writes a whole step as the next letter, never the same or one past it', () => {
    for (const direction of ['up', 'down'] as const) {
      for (const item of lessonItems(step(2, direction), direction, 100)) {
        const at = (m: number, s: Spelling | undefined) => diatonicIndex(s ?? midiToSpelling(m));
        expect(Math.abs(at(item.answer[0]!, item.spelled?.answer[0]) - at(item.shown[0]!, item.spelled?.shown[0])), `${item.shown[0]} ${direction}`).toBe(1);
      }
    }
  });

  it('ft_1_39.AC10 a read item shows what it asks, written as its phrase says, under its key signature', () => {
    const items = lessonItems({ kind: 'read', of: [{ notes: 'F#4 F4' }, { notes: 'Bb4', fifths: -1 }] }, 'r', 2);
    const flat = items.find((i) => i.shown.length === 1)!, sharp = items.find((i) => i.shown.length === 2)!;
    expect(flat).toMatchObject({ shown: [70], answer: [70], read: true, fifths: -1, spelled: { shown: [{ step: 'B', alter: -1, octave: 4 }] } });
    expect(sharp).toMatchObject({ shown: [66, 65], answer: [66, 65], read: true });
  });

  it('an interval item counts white keys from the one shown, its sign saying how many and which way, and asks no tritone', () => {
    const items = lessonItems({ kind: 'interval', numbers: [3, 4, 5], direction: 'both' }, 'i', 200);
    for (const { shown, answer, sign } of items) {
      const from = midiToSpelling(shown[0]!), to = midiToSpelling(answer[0]!);
      const by = diatonicIndex(to) - diatonicIndex(from);
      expect(from.alter + to.alter).toBe(0);
      expect(sign).toBe(`${Math.abs(by) + 1}${by > 0 ? '▲' : '▼'}`);
      expect(Math.abs(answer[0]! - shown[0]!)).not.toBe(6);
    }
    expect(new Set(items.map((i) => i.sign))).toEqual(new Set(['3▲', '4▲', '5▲', '3▼', '4▼', '5▼']));
  });

  it('ft_1_39.AC12 a finger item gives one finger its key and asks another, the hand on five neighbouring white keys', () => {
    const items = lessonItems({ kind: 'finger', hands: ['R', 'L'] }, 's', 200);
    expect(new Set(items.map((i) => i.hand))).toEqual(new Set(['R', 'L']));
    const letter = (midi: number) => diatonicIndex(midiToSpelling(midi));
    for (const item of items) {
      const given = item.fingers!.shown[0]!, asked = item.fingers!.answer[0]!;
      expect(item.sign).toBe(String(asked));
      expect(asked).not.toBe(given);
      // the right hand's numbers go up with the keys, the left hand's down
      expect(letter(item.answer[0]!) - letter(item.shown[0]!)).toBe((asked - given) * (item.hand === 'R' ? 1 : -1));
    }
    expect(lessonItems({ kind: 'finger', hands: ['L'] }, 's', 50).every((i) => i.hand === 'L')).toBe(true);
  });

  it('ft_1_39.AC12 a third item asks four or three half steps up, written two letters over its root', () => {
    const items = lessonItems({ kind: 'third' }, 's', 200);
    for (const { shown, answer, sign, spelled } of items) {
      expect(answer[0]! - shown[0]!).toBe(sign!.split(' ').length);
      expect(diatonicIndex(spelled!.answer[0]!) - diatonicIndex(spelled!.shown[0]!)).toBe(2);
    }
    expect(new Set(items.map((i) => i.sign))).toEqual(new Set(['½ ½ ½ ½▲', '½ ½ ½▲']));
  });

  it('ft_1_39.AC12 a triad item asks root, third and fifth of the chord its symbol names, each two letters over the last', () => {
    const items = lessonItems({ kind: 'triad' }, 's', 300);
    const written = new Map(items.map((i) => [i.sign, i.spelled!.answer.map(noteName).join(' ')]));
    expect(written.size).toBe(12);
    expect(written.get('C')).toBe('C4 E4 G4');
    expect(written.get('Cm')).toBe('C4 Eb4 G4');
    expect(written.get('D')).toBe('D4 F#4 A4');
    expect(written.get('Fm')).toBe('F4 Ab4 C5');
    expect(written.get('A')).toBe('A4 C#5 E5');
    expect(items.every((i) => i.chords?.join() === '3' && i.answer[0] === i.shown[0])).toBe(true);
  });
});

describe('how a lesson\'s staff is written', () => {
  it('names that are not the notes (a teacher changed the notes) give way to the default spelling', () => {
    expect(spellingsOf([66, 70, 64], 'Gb4 Bb4 F4')?.map(noteName)).toEqual(['Gb4', 'Bb4', 'E4']);
    expect(spellingsOf([66, 70], 'Gb4')?.map(noteName)).toEqual(['Gb4', 'A#4']);
    expect(spellingsOf([66], undefined)).toBeUndefined();
  });

  it('refuses fingers or chords that do not fit the notes, and a third or a chord marked as another', () => {
    const load = (show: object) => () => loadLessons([{ ...halfStep, show: { notes: [60, 64, 67], marks: [], ...show } }], catalog, known);
    const mark = (to: number, kind: string) => ({ marks: [{ from: 0, to, kind }] });
    expect(load({ fingers: [1, 3, 5], chords: [3], ...mark(2, 'major') })).not.toThrow();
    expect(load({ fingers: [1, 3] })).toThrow(/2 fingers for 3 notes/);
    expect(load({ chords: [2] })).toThrow(/chords/);
    expect(load(mark(2, 'minor'))).toThrow(/minor mark/);
    expect(load({ notes: [64, 67, 72], names: 'E4 G4 C5', ...mark(2, 'major') })).not.toThrow();
    expect(load({ notes: [64, 67, 71], names: 'E4 G4 B4', ...mark(2, 'major') })).toThrow(/major mark/);
    expect(load({ notes: [60, 64, 67, 70], names: 'C4 E4 G4 Bb4', ...mark(3, 'dominantSeventh') })).not.toThrow();
    expect(load({ notes: [60, 64, 67, 70], names: 'C4 E4 G4 Bb4', ...mark(3, 'majorSeventh') })).toThrow(/majorSeventh mark/);
    expect(load({ notes: [60, 64, 67, 70], names: 'C4 E4 G4 Bb4', ...mark(2, 'dominantSeventh') })).toThrow(/dominantSeventh mark/);
    expect(load(mark(2, 'one'))).not.toThrow();
    expect(load({ fifths: 1, ...mark(2, 'four') })).not.toThrow();
    expect(load({ fifths: 1, ...mark(2, 'one') })).toThrow(/one mark/);
    expect(load({ fifths: 1, ...mark(0, 'subdominant') })).not.toThrow();
    expect(load({ fifths: 1, ...mark(0, 'tonic') })).toThrow(/tonic mark/);
    expect(load(mark(1, 'majorThird'))).not.toThrow();
    expect(load(mark(1, 'minorThird'))).toThrow(/minorThird mark/);
  });

  it('refuses a shipped lesson whose names are not its notes, a name that is none, and an interval mark that is another', () => {
    const shown = (show: object) => ({ ...halfStep, show: { notes: [66, 67], marks: [], ...show } });
    expect(() => loadLessons([shown({ names: 'Gb4 G4' })], catalog, known)).not.toThrow();
    expect(() => loadLessons([shown({ names: 'Gb4' })], catalog, known)).toThrow(/not its notes/);
    const two = (notes: number[], names: string, kind: string) => () => loadLessons([shown({ notes, names, marks: [{ from: 0, to: 1, kind }] })], catalog, known);
    expect(two([66, 66], 'F#4 Gb4', 'same')).not.toThrow();
    expect(two([66, 66], 'F#4 F#4', 'same')).toThrow(/same mark/);
    expect(two([66, 67], 'F#4 G4', 'same')).toThrow(/same mark/);
    expect(two([65, 68], 'F4 G#4', 'augmentedSecond')).not.toThrow();
    expect(two([65, 68], 'F4 Ab4', 'augmentedSecond')).toThrow(/augmentedSecond mark/);
    expect(() => loadLessons([shown({ names: 'Gb4 G#4' })], catalog, known)).toThrow(/not its notes/);
    // a sign marks one note, and only one its key signature changes
    const signed = (at: number, fifths?: number) => ({ ...halfStep, show: { ...halfStep.show, notes: [62, 66], marks: [{ from: at, to: at, kind: 'sharp' }], ...(fifths === undefined ? {} : { fifths }) } });
    expect(() => loadLessons([signed(1, 2)], catalog, known)).not.toThrow();
    expect(() => loadLessons([signed(0, 2)], catalog, known)).toThrow(/sharp mark/);
    expect(() => loadLessons([signed(1)], catalog, known)).toThrow(/sharp mark/);
    const gSharp = signed(1, 2);
    expect(() => loadLessons([{ ...gSharp, show: { ...gSharp.show, notes: [62, 68] } }], catalog, known)).toThrow(/sharp mark/);
    const reads = { kind: 'read', of: [{ notes: 'C4' }, { notes: 'C4' }] };
    expect(() => loadLessons([{ ...halfStep, try: { ...halfStep.try, items: reads } }], catalog, known)).toThrow(/two different phrases/);
    // the same keys written two ways are one phrase to the hand
    const twice = { kind: 'read', of: [{ notes: 'F#4' }, { notes: 'Gb4' }] };
    expect(() => loadLessons([{ ...halfStep, try: { ...halfStep.try, items: twice } }], catalog, known)).toThrow(/two different phrases/);
    expect(() => loadLessons([shown({ names: 'Q4 G4' })], catalog, known)).toThrow(/note names/);
    expect(() => loadLessons([shown({ names: 'Gb4 G4', marks: [{ from: 0, to: 1, kind: 'third' }] })], catalog, known)).toThrow(/third mark/);
  });
});

describe('the tritone and the cadences (ft_1_39.AC12)', () => {
  it('asks the augmented fourth and the diminished fifth over white keys, six half steps both, none on a white key with a sign, among perfect ones', () => {
    const all = lessonItems({ kind: 'tritone' }, 'seed', 160), items = all.filter((q) => /[+°]/.test(q.sign!));
    expect(new Set(all.slice(0, 8).map((q) => q.sign))).toEqual(new Set(['4+▲', '5°▲', '4▲', '5▲']));
    expect(items).toHaveLength(80);
    expect(items.every((q) => q.answer[0]! - q.shown[0]! === 6)).toBe(true);
    const written = new Map(items.map((q) => [`${noteName(q.spelled!.shown[0]!)} ${q.sign}`, noteName(q.spelled!.answer[0]!)]));
    expect([written.get('F4 4+▲'), written.get('C4 4+▲'), written.get('C4 5°▲'), written.get('B4 5°▲'), written.has('F4 5°▲'), written.has('B4 4+▲')]).toEqual(['B4', 'F#4', 'Gb4', 'F5', false, false]);
  });

  it('asks every cadence by name in a check, its two chords in the key shown, none over C6', () => {
    for (let seed = 0; seed < 30; seed++) {
      const items = lessonItems({ kind: 'cadence' }, `${seed}`, 6);
      expect(new Set(items.map((q) => q.cadence)).size).toBe(4);
      expect(items.every((q) => q.answer.length === 6 && Math.max(...q.answer) <= 84)).toBe(true);
    }
    const inG = lessonItems({ kind: 'cadence' }, 'seed', 200).filter((q) => q.sign === 'G:');
    const notes = new Map(inG.map((q) => [q.cadence, q.spelled!.answer.map(noteName).join(' ')]));
    expect(notes).toEqual(new Map([
      ['perfectCadence', 'D5 F#5 A5 G4 B4 D5'], ['plagalCadence', 'C5 E5 G5 G4 B4 D5'], ['imperfectCadence', 'G4 B4 D5 D5 F#5 A5'], ['interruptedCadence', 'D5 F#5 A5 E5 G5 B5'],
    ]));
  });

  it('a cadence\'s mark stands over its own two chords only', () => {
    const load = (kind: string, notes: number[], to = 5) => () => loadLessons([{ ...halfStep, show: { notes, marks: [{ from: 0, to, kind }] } }], catalog, known);
    const five = [67, 71, 74], one = [60, 64, 67], six = [69, 72, 76];
    expect(load('perfectCadence', [...five, ...one])).not.toThrow();
    expect(load('interruptedCadence', [...five, ...six])).not.toThrow();
    expect(load('perfectCadence', [...five, ...six])).toThrow(/perfectCadence mark/);
    expect(load('imperfectCadence', [...five, ...one])).toThrow(/imperfectCadence mark/);
    expect(load('perfectCadence', [...five, ...one], 4)).toThrow(/perfectCadence mark/);
  });
});

describe('the circle, the parallel minor, turned intervals, suspended chords and where V7 goes (ft_1_39.AC12)', () => {
  const answers = (items: Parameters<typeof lessonItems>[0], count = 400) => lessonItems(items, 'seed', count).map((q) => ({ ...q, from: q.spelled!.shown.map(noteName).join(' '), to: q.spelled!.answer.map(noteName).join(' ') }));
  const load = (show: object) => () => loadLessons([{ ...halfStep, show: { marks: [], ...show } }], catalog, known);

  it('asks the circle four ways in turn: the first note from the last sharp or flat, and the key a sharp or a flat further', () => {
    const items = answers({ kind: 'signature' });
    expect(new Set(items.slice(0, 4).map((q) => q.sign))).toEqual(new Set(['?→1▲', '?→1▼', '+♯▲', '+♭▼']));
    const of = (sign: string) => new Map(items.filter((q) => q.sign === sign).map((q) => [q.fifths, `${q.from} ${q.to}`]));
    expect(of('?→1▲')).toEqual(new Map([[1, 'F#4 G4'], [2, 'C#4 D4'], [3, 'G#4 A4'], [4, 'D#4 E4'], [5, 'A#4 B4']]));
    expect(of('?→1▼')).toEqual(new Map([[-1, 'Bb4 F4'], [-2, 'Eb5 Bb4'], [-3, 'Ab4 Eb4'], [-4, 'Db5 Ab4'], [-5, 'Gb4 Db4']]));
    expect(of('+♯▲')).toEqual(new Map([[0, 'C4 G4'], [1, 'G4 D5'], [2, 'D4 A4'], [3, 'A4 E5']]));
    expect(of('+♭▼')).toEqual(new Map([[0, 'C5 F4'], [-1, 'F5 Bb4'], [-2, 'Bb4 Eb4'], [-3, 'Eb5 Ab4']]));
    // the sign that says it all is for the steps that still help
    expect(items.find((q) => q.sign === '?→1▲')!.helped).toBe('7→1▲');
    expect(items.find((q) => q.sign === '?→1▼')!.helped).toBe('4→1▼');
  });

  it('writes over a note the signs of the major key on it, and refuses the mark where no key begins', () => {
    expect(['C4', 'G4', 'B4', 'F4', 'Db4', 'F#4', 'Cb4', 'G#4'].map((n) => signsOfKey(parseNoteName(n)))).toEqual(['0', '1♯', '5♯', '1♭', '5♭', '6♯', '7♭', null]);
    const mark = (names: string, notes: number[]) => load({ notes, names, marks: [{ from: 0, to: 0, kind: 'signature' }] });
    expect(mark('Ab4', [68])).not.toThrow();
    expect(mark('G#4', [68])).toThrow(/signature mark/);
  });

  it('asks the third and the sixth note of major and minor on one white key, with no signature to give them away', () => {
    const items = answers({ kind: 'parallel' }), of = new Map(items.map((q) => [q.sign, q.to]));
    expect([of.get('C: 3▲'), of.get('Cm: 3▲'), of.get('C: 6▲'), of.get('Cm: 6▲'), of.get('Fm: 6▲'), of.get('E: 6▲'), of.get('Em: 3▲')]).toEqual(['E4', 'Eb4', 'A4', 'Ab4', 'Db5', 'C#5', 'G4']);
    expect(of.size).toBe(24);
    expect(items.every((q) => q.fifths === undefined)).toBe(true);
    const kinds = items.slice(0, 4).map((q) => `${q.sign!.includes('m')} ${q.sign!.split(' ')[1]}`);
    expect(new Set(kinds).size).toBe(4);
  });

  it('keeps the number of a place that is lower in the minor key on the same note, but of no other', () => {
    const place = (name: string, midi: number, kind: string) => load({ notes: [midi], names: name, marks: [{ from: 0, to: 0, kind }] });
    expect(place('Eb4', 63, 'mediant')).not.toThrow();
    expect(place('Ab4', 68, 'submediant')).not.toThrow();
    expect(place('Bb4', 70, 'leading')).not.toThrow();
    expect(place('Gb4', 66, 'dominant')).toThrow(/dominant mark/);
    expect(place('D#4', 63, 'mediant')).toThrow(/mediant mark/);
  });

  it('turns an interval of white keys over, its lower note an octave up, the shown pair on one beat, and never a tritone', () => {
    const items = answers({ kind: 'invert' });
    expect(new Set(items.slice(0, 6).map((q) => q.sign))).toEqual(new Set(['2→?▲', '3→?▲', '4→?▲', '5→?▲', '6→?▲', '7→?▲']));
    expect(items.every((q) => q.answer[0] === q.shown[1] && q.answer[1] === q.shown[0]! + 12 && q.answer[1] - q.answer[0]! !== 6)).toBe(true);
    // the two numbers make nine
    expect(items.every((q) => { const [a, b] = q.spelled!.answer; return diatonicIndex(b!) - diatonicIndex(a!) + 1 === 9 - Number(q.sign![0]); })).toBe(true);
    expect(lessonChart({ ...items[0]!, played: 2 }, true).notes.map((n) => n.tick)).toEqual([0, 0, 480, 480]);
  });

  it('marks a turned interval over its own two pairs only, and writes both numbers', () => {
    const turned = (names: string, to = 3) => load({ notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, chords: [2, 2], marks: [{ from: 0, to, kind: 'turned' }] });
    expect(turned('C4 E4 E4 C5')).not.toThrow();
    expect(turned('C4 E4 E4 B4')).toThrow(/turned mark/);
    expect(turned('C4 E4 F4 C5')).toThrow(/turned mark/);
    expect(turned('C4 E4 E4 C5', 2)).toThrow(/turned mark/);
    expect(turnedNumbers(['D4', 'G4', 'G4', 'D5'].map(parseNoteName))).toBe('4→5');
  });

  it('asks suspended chords by their symbol, a fourth or a second for the third, and knows their marks', () => {
    const of = new Map(answers({ kind: 'triad', kinds: ['suspendedFourth', 'suspendedSecond', 'major'] }).map((q) => [q.sign, q.to]));
    expect([of.get('Csus4'), of.get('Csus2'), of.get('Fsus4'), of.get('Esus2'), of.get('C')]).toEqual(['C4 F4 G4', 'C4 D4 G4', 'F4 Bb4 C5', 'E4 F#4 B4', 'C4 E4 G4']);
    expect(chordSymbol(['C4', 'F4', 'G4'].map(parseNoteName), 'suspendedFourth')?.symbol).toBe('Csus4');
    expect(chordSymbol(['F4', 'G4', 'C5'].map(parseNoteName), 'suspendedFourth')?.symbol).toBe('Csus4/F');
    expect(chordSymbol(['C4', 'E4', 'G4'].map(parseNoteName), 'suspendedFourth')).toBeNull();
  });

  it('shows V7 of a key and then its seventh or its third alone, and asks the note of I it leads to', () => {
    const items = answers({ kind: 'resolve' });
    const inKey = (fifths: number) => new Set(items.filter((q) => q.fifths === fifths).map((q) => `${q.from} → ${q.to}`));
    expect(inKey(0)).toEqual(new Set(['G4 B4 D5 F5 F5 → E5', 'G4 B4 D5 F5 B4 → C5']));
    expect(inKey(2)).toEqual(new Set(['A4 C#5 E5 G5 G5 → F#5', 'A4 C#5 E5 G5 C#5 → D5']));
    expect(inKey(-3)).toEqual(new Set(['Bb4 D5 F5 Ab5 Ab5 → G5', 'Bb4 D5 F5 Ab5 D5 → Eb5']));
    expect(new Set(items.map((q) => q.fifths)).size).toBe(7);
    expect(new Set(items.map((q) => `${q.sign} ${q.helped}`))).toEqual(new Set(['4→? 4→3', '7→? 7→1']));
    // both in every two
    const falls = items.map((q) => q.answer[0]! < q.shown.at(-1)!);
    expect(falls.every((down, i) => i % 2 === 0 || down !== falls[i - 1])).toBe(true);
    expect(lessonChart({ ...items[0]!, played: 1 }, true).notes.map((n) => n.tick)).toEqual([0, 0, 0, 0, 480, 960]);
  });
});

describe('scales by name, added notes and progressions (ft_1_39.AC12)', () => {
  const answers = (items: Parameters<typeof lessonItems>[0], count = 400) => lessonItems(items, 'seed', count).map((q) => ({ ...q, to: q.spelled!.answer.map(noteName).join(' ') }));
  const load = (names: string, marks: object[], more: object = {}) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks, ...more } }], catalog, known);

  it('asks the pentatonic scales and the blues scale on white keys, none with a sign on a white key', () => {
    const of = new Map(answers({ kind: 'scale', scales: ['majorPentatonic', 'minorPentatonic', 'blues'] }).map((q) => [`${q.scale} ${q.sign}`, q.to]));
    expect(of.get('majorPentatonic E')).toBe('E4 F#4 G#4 B4 C#5 E5');
    expect(of.get('minorPentatonic a')).toBe('A4 C5 D5 E5 G5 A5');
    expect(of.get('blues A')).toBe('A4 C5 D5 Eb5 E5 G5 A5');
    // the lowered fifth over F is C flat, a white key
    expect(of.has('blues F')).toBe(false);
    expect(of.size).toBe(6 + 6 + 5);
  });

  it('asks every mode in a check of five, with one or two signs, and helps with the key it is nearest to', () => {
    const modes = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'] as const;
    for (const seed of ['a', 'b', 'c']) expect(new Set(lessonItems({ kind: 'scale', scales: [...modes] }, seed, 5).map((q) => q.scale)).size).toBe(5);
    const items = answers({ kind: 'scale', scales: [...modes] }), of = new Map(items.map((q) => [`${q.scale} ${q.sign}`, q]));
    expect(of.get('dorian G')!.to).toBe('G4 A4 Bb4 C5 D5 E5 F5 G5');
    expect(of.get('phrygian D')!.to).toBe('D4 Eb4 F4 G4 A4 Bb4 C5 D5');
    expect(of.get('lydian G')!.to).toBe('G4 A4 B4 C#5 D5 E5 F#5 G5');
    // only white keys from its note on would need no thought of the mode
    expect(of.has('lydian F')).toBe(false);
    expect(of.get('mixolydian D')!.to).toBe('D4 E4 F#4 G4 A4 B4 C5 D5');
    expect(of.get('locrian E')!.to).toBe('E4 F4 G4 A4 Bb4 C5 D5 E5');
    expect(items.every((q) => [1, 2].includes(q.spelled!.answer.filter((n) => n.alter !== 0).length))).toBe(true);
    expect([of.get('dorian G')!.helped, of.get('locrian E')!.helped, of.get('lydian G')!.helped]).toEqual(['= Gm: 6▲½', '= Em: 2▼½ 5▼½', '= G: 4▲½']);
  });

  it('marks a scale over all its notes and the blues scale\'s fifth over its own note only', () => {
    expect(load('D4 E4 F4 G4 A4 B4 C5 D5', [{ from: 0, to: 7, kind: 'dorian' }])).not.toThrow();
    expect(load('D4 E4 F4 G4 A4 Bb4 C5 D5', [{ from: 0, to: 7, kind: 'dorian' }])).toThrow(/dorian mark/);
    expect(load('C4 Eb4 F4 G4 Bb4 C5', [{ from: 0, to: 4, kind: 'minorPentatonic' }])).toThrow(/minorPentatonic mark/);
    expect(load('Gb4', [{ from: 0, to: 0, kind: 'flatFifth' }])).not.toThrow();
    expect(load('F#4', [{ from: 0, to: 0, kind: 'flatFifth' }])).toThrow(/flatFifth mark/);
  });

  it('asks chords with a sixth or a ninth added, by their symbols', () => {
    const of = new Map(answers({ kind: 'seventh', kinds: ['addedSixth', 'minorAddedSixth', 'addedNinth'] }).map((q) => [q.sign, q.to]));
    expect([of.get('C6'), of.get('Cm6'), of.get('Cadd9'), of.get('Am6')]).toEqual(['C4 E4 G4 A4', 'C4 Eb4 G4 A4', 'C4 E4 G4 D5', 'A4 C5 E5 F#5']);
    const symbol = (names: string, kind: 'addedSixth' | 'addedNinth') => chordSymbol(names.split(' ').map(parseNoteName), kind)?.symbol;
    expect([symbol('C4 E4 G4 A4', 'addedSixth'), symbol('C4 E4 G4 D5', 'addedNinth'), symbol('C4 D4 E4 G4', 'addedNinth'), symbol('C4 E4 G4 Bb4', 'addedSixth')]).toEqual(['C6', 'Cadd9', 'Cadd9', undefined]);
  });

  it('asks a progression by its numerals but the last in the key shown, every one in turn and no chord over C6', () => {
    const of = [['one', 'five', 'six', 'four'], ['two', 'five', 'one']] as ('one' | 'two' | 'four' | 'five' | 'six')[][];
    const items = answers({ kind: 'progression', of });
    expect(items.find((q) => q.sign === 'C: I V vi ?')!.to).toBe('C4 E4 G4 G4 B4 D5 A4 C5 E5 F4 A4 C5');
    expect(items.find((q) => q.helped === 'D: ii V I')!.to).toBe('E4 G4 B4 A4 C#5 E5 D4 F#4 A4');
    expect(items.every((q) => Math.max(...q.answer) <= 84)).toBe(true);
    expect(items.every((q, i) => i % 2 === 0 || q.chords!.length !== items[i - 1]!.chords!.length)).toBe(true);
  });
});

describe('figures, slash chords, the blues and tones out of the chord (ft_1_39.AC12)', () => {
  const answers = (items: Parameters<typeof lessonItems>[0], count = 600) => lessonItems(items, 'seed', count).map((q) => ({ ...q, to: q.spelled!.answer.map(noteName).join(' '), over: q.spelled!.shown.map(noteName).join(' ') }));
  const load = (names: string, marks: object[], more: object = {}) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks, ...more } }], catalog, known);

  it('asks a triad in each figure from its first note, major and minor in turn', () => {
    const patterns = ['arpeggioUp', 'arpeggioDown', 'alberti', 'waltz', 'stride'] as const;
    const items = answers({ kind: 'pattern', patterns: [...patterns] }), of = new Map(items.map((q) => [`${q.named} ${q.sign}`, q]));
    expect(patterns.map((kind) => of.get(`${kind} Dm`)!.to)).toEqual(['D4 F4 A4 D5', 'D5 A4 F4 D4', 'D3 A3 F3 A3', 'D3 F3 A3 F3 A3', 'D2 D3 F3 A3 A2 D3 F3 A3']);
    expect(of.get('waltz Dm')).toMatchObject({ chords: [1, 2, 2], measure: 'three' });
    // the left hand's figures stay under middle C
    expect(Math.max(...items.filter((q) => !q.named!.startsWith('arpeggio')).flatMap((q) => q.answer))).toBeLessThanOrEqual(60);
    for (const seed of ['a', 'b', 'c']) expect(new Set(lessonItems({ kind: 'pattern', patterns: ['alberti', 'waltz', 'stride'] }, seed, 6).map((q) => `${q.named} ${q.sign!.length}`)).size).toBe(6);
  });

  it('ft_1_39.AC21 a bass note’s figures count the notes of its chord from it', () => {
    const all = lessonItems({ kind: 'figured' }, 's', 60), names = (sign: string, bass: string) => all.filter((q) => q.sign === sign && noteName(q.spelled!.shown[0]!) === bass).map((q) => q.spelled!.answer.map(noteName).join(' '))[0];
    expect([names('5/3', 'C4'), names('6', 'E4'), names('6/4', 'G4')]).toEqual(['C4 E4 G4', 'E4 G4 C5', 'G4 C5 E5']);
    expect(all.find((q) => q.sign === '6' && q.shown[0] === 64)!.helped).toBe('6 = C/E');
    // all three come in every three questions, so the bass note alone does not tell
    expect(new Set(all.slice(0, 3).map((q) => q.sign)).size).toBe(3);
    const load = (names: string, kind: string) => standingMarks({ notes: spelledNotes(names).map(spellingToMidi), names, chords: [names.split(' ').length], marks: [{ from: 0, to: names.split(' ').length - 1, kind: kind as MarkKind }] });
    expect(load('E4 G4 C5', 'figureSix')).toHaveLength(1);
    expect(load('E4 G4 C5', 'figureSixFour')).toHaveLength(0);
    expect(load('E4 G4 B4', 'figureSix')).toHaveLength(0);
    // the bass in the left hand, an octave under the rest
    expect(load('C3 E4 G4', 'figureFive')).toHaveLength(1);
    // no major or minor chord: the mark says nothing
    expect(load('D4 F4 B4', 'figureSix')).toHaveLength(0);
  });

  it('asks slash chords with the third, the fifth and another note in the bass, a third of a check each', () => {
    const of = new Map(answers({ kind: 'slash' }).map((q) => [q.sign, q]));
    expect([of.get('C/E')!.to, of.get('Dm/C')!.to, of.get('F/G')!.helped]).toEqual(['E3 C4 E4 G4', 'C3 D4 F4 A4', 'F/G: G▼ + F']);
    // the right hand goes down to E3 and no further
    const play = (sign: string, keys: number[]) => keys.reduce<LessonItem | null>((item, midi, played) => item && takeKey(item, played, midi), of.get(sign)!)?.answer ?? null;
    expect([play('C/E', [40, 52, 55, 60]), play('F/G', [43, 48, 53, 57])]).toEqual([[40, 52, 55, 60], null]);
    for (const seed of ['a', 'b', 'c']) expect(lessonItems({ kind: 'slash' }, seed, 9).filter((q) => /^(\w)m?\/(\w)/.test(q.sign!) && !q.spelled!.answer.slice(1).some((n) => n.step === q.spelled!.answer[0]!.step))).toHaveLength(3);
  });

  it('asks the bars of the blues by their chord, the changes at bars 5, 6, 9 and 10 in every check, bars 2 and 12 never', () => {
    const items = answers({ kind: 'blues' });
    expect(new Set(items.map((q) => `${q.number} ${q.helped}`))).toEqual(new Set(['1 I', '3 I', '4 I', '5 IV', '6 IV', '7 I', '8 I', '9 V', '10 IV', '11 I'].map((bar) => bar.replace(' ', ' = '))));
    expect(items.find((q) => q.sign === 'G' && q.number === 9)!.to).toBe('D5 F#5 A5');
    for (const seed of ['a', 'b', 'c']) expect(lessonItems({ kind: 'blues' }, seed, 8).map((q) => q.number)).toEqual(expect.arrayContaining([9, 10]));
  });

  it('asks the one passing, neighbour or held tone of a short melody, never a tone of the chord under it', () => {
    const items = answers({ kind: 'tone' });
    for (const q of items) {
      // a held tone is out of the chord it falls into, the last one shown
      const chord = (q.named === 'suspension' ? q.shown.slice(-3) : q.shown.slice(0, 3)).map((midi) => midi % 12);
      expect(chord).not.toContain(q.answer[0]! % 12);
      expect(q.shown).toContain(q.answer[0]);
    }
    expect(new Set(items.map((q) => q.named))).toEqual(new Set(['passing', 'neighbour', 'suspension']));
    const of = new Map(items.map((q) => [`${q.named} ${q.over}`, q]));
    expect(of.get('passing C3 E3 G3 C4 D4 E4 F4 E4')).toMatchObject({ to: 'D4', given: [4, 1, 1, 1, 1] });
    expect(of.get('neighbour C3 E3 G3 C4 D4 E4 F4 E4')!.to).toBe('F4');
    // the held note is in the middle or on top, on the third beat
    expect([of.get('suspension A3 C4 F4 A3 C4 F4 G3 C4 D4 G3 B3 D4')!.to, of.get('suspension F4 A4 C5 F4 A4 C5 D4 G4 C5 D4 G4 B4')!.to]).toEqual(['C4', 'C5']);
    // a passing or a neighbour tone is on a weak beat, after the chord's own
    for (const q of items) if (q.named !== 'suspension') expect(q.shown.lastIndexOf(q.answer[0]!) % 2).toBe(0);
  });

  it('marks a figure, a slash chord and a tone out of the chord over their own notes only', () => {
    expect(load('C4 G4 E4 G4', [{ from: 0, to: 3, kind: 'alberti' }])).not.toThrow();
    expect(load('C4 E4 G4 E4', [{ from: 0, to: 3, kind: 'alberti' }])).toThrow(/alberti mark/);
    expect(load('G3 F4 A4 C5', [{ from: 0, to: 3, kind: 'slash' }], { chords: [4] })).not.toThrow();
    expect(load('G3 F4 A4 D5 E5', [{ from: 0, to: 4, kind: 'slash' }], { chords: [5] })).toThrow(/slash mark/);
    expect(load('C4 D4 E4', [{ from: 1, to: 1, kind: 'passing' }])).not.toThrow();
    expect(load('C4 D4 C4', [{ from: 1, to: 1, kind: 'passing' }])).toThrow(/passing mark/);
    expect(load('C4 D4 C4', [{ from: 1, to: 1, kind: 'neighbour' }])).not.toThrow();
    expect(load('C4 D4 C4', [{ from: 0, to: 0, kind: 'neighbour' }])).toThrow(/neighbour mark/);
    const held = { chords: [3, 3, 3] };
    expect(load('A3 C4 F4 G3 C4 D4 G3 B3 D4', [{ from: 4, to: 4, kind: 'suspension' }], held)).not.toThrow();
    expect(load('A3 C4 F4 G3 C4 D4 G3 B3 D4', [{ from: 5, to: 5, kind: 'suspension' }], held)).toThrow(/suspension mark/);
  });

  it('writes a waltz in three and whole-note chords a bar each', () => {
    const waltz = answers({ kind: 'pattern', patterns: ['waltz'] })[0]!;
    expect(lessonChart({ ...waltz, played: 5 }, true).notes.map((n) => [n.tick, n.bar])).toEqual([[0, 0], [480, 0], [480, 0], [960, 0], [960, 0]]);
    const whole = lessonChart({ shown: [60, 65], answer: [60, 65], measure: 'whole', played: 0 }, false);
    expect(whole.notes.map((n) => [n.tick, n.dur, n.bar])).toEqual([[0, 1920, 0], [1920, 1920, 1]]);
  });
});

describe('places on the staff and of the hand, chord symbols, chords read (ft_1_39.AC12)', () => {
  const answers = (items: Parameters<typeof lessonItems>[0], count = 600) => lessonItems(items, 'seed', count).map((q) => ({ ...q, to: q.spelled?.answer.map(noteName).join(' ') ?? q.answer.map((midi) => noteName(midiToSpelling(midi))).join(' ') }));
  const load = (names: string, marks: object[]) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks } }], catalog, known);

  it('asks the lines and the spaces of the treble staff by number, as many of one as of the other', () => {
    const of = new Map(answers({ kind: 'staffPlace' }).map((q) => [`${q.named} ${q.number}`, q.answer[0]]));
    expect([2, 3, 4, 5].map((n) => of.get(`line ${n}`))).toEqual([67, 71, 74, 77]);
    expect([1, 2, 3, 4].map((n) => of.get(`space ${n}`))).toEqual([65, 69, 72, 76]);
    expect(of.size).toBe(8);
    expect(lessonItems({ kind: 'staffPlace' }, 'a', 8).filter((q) => q.named === 'line')).toHaveLength(4);
  });

  it('marks a line, a space and a place of the hand where they are, the bass staff counted from its own bottom line', () => {
    expect(load('E4 F4', [{ from: 0, to: 0, kind: 'line' }, { from: 1, to: 1, kind: 'space' }])).not.toThrow();
    expect(load('E4', [{ from: 0, to: 0, kind: 'space' }])).toThrow(/space mark/);
    expect(load('C4', [{ from: 0, to: 0, kind: 'line' }])).toThrow(/line mark/);
    expect(staffPlaceOf(parseNoteName('G2'), [parseNoteName('G2')])).toEqual({ kind: 'line', number: 1 });
    expect(load('G4 A4 B4 C5 D5', [{ from: 0, to: 4, kind: 'position' }])).not.toThrow();
    expect(load('G4 A4 B4 C5 E5', [{ from: 0, to: 4, kind: 'position' }])).toThrow(/position mark/);
  });

  it('asks a finger\'s key in a place of either hand, never a key that is black in that major key, in any octave', () => {
    const items = answers({ kind: 'position', hands: ['R', 'L'] }), of = new Map(items.map((q) => [`${q.hand} ${q.sign} ${q.number}`, q]));
    expect([of.get('R G 4')!.to, of.get('L G 4')!.to, of.get('L C 1')!.to]).toEqual(['C5', 'A2', 'G3']);
    expect([of.has('R D 3'), of.has('L D 3'), of.has('R F 4'), of.has('L F 2'), of.has('R C 1'), of.has('L C 5')]).toEqual([false, false, false, false, false, false]);
    expect(items.every((q) => q.answer[0]! !== q.shown[0]!)).toBe(true);
    expect(takeKey(of.get('R G 4')!, 0, 60 - 12)!.answer).toEqual([48]);
  });

  it('asks eight kinds of chord by symbol, one of each in a check of eight, each told by its places while Try helps', () => {
    const kinds = ['major', 'minor', 'diminished', 'augmented', 'suspendedFourth', 'dominantSeventh', 'majorSeventh', 'minorSeventh'] as const;
    const tail = (sign: string) => sign.slice(1);
    for (const seed of ['a', 'b', 'c']) expect(new Set(lessonItems({ kind: 'symbol', kinds: [...kinds] }, seed, 8).map((q) => tail(q.sign!)))).toEqual(new Set(['', 'm', 'dim', '+', 'sus4', '7', 'maj7', 'm7']));
    const of = new Map(answers({ kind: 'symbol', kinds: [...kinds] }).map((q) => [q.sign!, q]));
    expect([of.get('Fmaj7')!.to, of.get('Fm')!.to]).toEqual(['F4 A4 C5 E5', 'F4 Ab4 C5']);
    expect(of.get('Dm7')!.helped).toBe('Dm7 = 1 3▼½ 5 7▼½');
  });

  it('reads chords from the staff, their keys in any order, and refuses chords that hold other than their notes', () => {
    const of = [{ notes: 'C4 E4 G4 C4 E4 A4', chords: [3, 3] }, { notes: 'F4 A4 C5 F4 A4 D5', chords: [3, 3] }];
    const [item] = lessonItems({ kind: 'read', of }, 's', 1);
    expect(item).toMatchObject({ read: true, chords: [3, 3] });
    const [a, b, c] = item!.answer;
    expect(takeKey(item!, 0, c!)!.answer.slice(0, 3)).toEqual([c, a, b]);
    expect(itemsSchema.safeParse({ kind: 'read', of: [{ ...of[0]!, chords: [3, 2] }, of[1]!] }).success).toBe(false);
  });
});

describe('five-finger patterns, wide intervals, the whole-tone scale, voicings, slurs and ties (ft_1_39.AC12)', () => {
  const answers = (items: LessonItems) => lessonItems(items, 'seed', 600).map((q) => ({ ...q, to: q.spelled?.answer.map(noteName).join(' ') ?? '' }));
  const load = (names: string, marks: object[], more: object = {}) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks, ...more } }], catalog, known);

  it('asks a major or a minor five-finger pattern from its thumb, a finger on each of five letters', () => {
    const items = answers({ kind: 'scale', scales: ['majorFive', 'minorFive'] }), of = new Map(items.map((q) => [`${q.scale} ${q.sign}`, q]));
    expect([of.get('majorFive E')!.to, of.get('minorFive f')!.to]).toEqual(['E4 F#4 G#4 A4 B4', 'F4 G4 Ab4 Bb4 C5']);
    expect(of.size).toBe(12);
    expect(items.every((q) => q.fingers!.answer.join('') === '12345')).toBe(true);
    expect(load('D4 E4 F4 G4 A4', [{ from: 0, to: 4, kind: 'minorFive' }])).not.toThrow();
    expect(load('D4 E4 F4 G4 A4', [{ from: 0, to: 4, kind: 'majorFive' }])).toThrow(/majorFive mark/);
  });

  it('asks the whole-tone scale in whole steps only, each letter one sign or none', () => {
    const items = answers({ kind: 'scale', scales: ['wholeTone'] });
    expect(new Set(items.map((q) => q.sign))).toEqual(new Set(['C', 'D', 'F', 'G']));
    for (const q of items) expect(q.answer.slice(1).map((midi, i) => midi - q.answer[i]!)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(items.find((q) => q.sign === 'C')!.to).toBe('C4 D4 E4 F#4 G#4 Bb4 C5');
  });

  it('asks the ninth to the twelfth both ways, as an octave and the interval over it, one of each before one comes again', () => {
    const wide: LessonItems = { kind: 'interval', numbers: [9, 10, 11, 12], direction: 'both' };
    for (const q of lessonItems(wide, 'seed', 300)) {
      const letters = Math.abs(diatonicIndex(midiToSpelling(q.answer[0]!)) - diatonicIndex(midiToSpelling(q.shown[0]!))) + 1;
      expect(q.sign!.slice(0, -1)).toBe(String(letters));
      expect(q.helped).toBe(`${q.sign} = 8+${letters - 7}`);
      // no eleventh or twelfth of 18 half steps: that is a tritone and an octave
      expect(Math.abs(q.answer[0]! - q.shown[0]!)).not.toBe(18);
    }
    expect(new Set(lessonItems(wide, 'b', 4).map((q) => q.sign!.slice(0, -1)))).toEqual(new Set(['9', '10', '11', '12']));
    expect(load('C4 E5', [{ from: 0, to: 1, kind: 'tenth' }])).not.toThrow();
    expect(load('C4 E4', [{ from: 0, to: 1, kind: 'tenth' }])).toThrow(/tenth mark/);
  });

  it('asks a triad close together or open, its third a tenth over the root, its keys in any order', () => {
    const items = answers({ kind: 'pattern', patterns: ['closeVoicing', 'openVoicing'] }), of = new Map(items.map((q) => [`${q.named} ${q.sign}`, q]));
    expect([of.get('closeVoicing Dm')!.to, of.get('openVoicing Dm')!.to, of.get('openVoicing A')!.to]).toEqual(['D3 F3 A3', 'D3 A3 F4', 'A2 E3 C#4']);
    expect(takeKey(of.get('openVoicing Dm')!, 0, 65)!.answer).toEqual([65, 50, 57]);
    // any spread wider than an octave over the root is open: 1 3 12, 1 10 12; the close one is not, nor another lowest note
    const strike = (...keys: number[]) => keys.reduce<LessonItem | null>((item, key, i) => item && takeKey(item, i, key), of.get('openVoicing Dm')!);
    expect([strike(50, 53, 69), strike(50, 65, 69), strike(69, 50, 65)].every((item) => item !== null)).toBe(true);
    expect([strike(50, 53, 57), strike(53, 57, 74), strike(50, 57, 57), strike(50, 53, 65)]).toEqual([null, null, null, null]);
    expect(load('C3 G3 E4', [{ from: 0, to: 2, kind: 'openVoicing' }], { chords: [3] })).not.toThrow();
    expect(load('C3 E3 G3', [{ from: 0, to: 2, kind: 'openVoicing' }], { chords: [3] })).toThrow(/openVoicing mark/);
  });

  it('writes a tied note twice and asks it once, what follows a beat later, and a slur over notes that are each asked', () => {
    const [item] = lessonItems({ kind: 'read', of: [{ notes: 'G4 A4 B4 A4', ties: [0], slurs: [[1, 2]] }, { notes: 'A4 G4' }] }, 's', 2).filter((q) => q.ties);
    expect(item!.answer).toEqual([67, 69, 71, 69]);
    const chart = lessonChart({ ...item!, played: 0 }, true);
    expect(chart.notes.map((n) => [n.midi, n.tick, n.bar])).toEqual([[67, 0, 0], [69, 960, 0], [71, 1440, 0], [69, 1920, 1], [67, 480, 0]]);
    expect(chart.notes.map((n) => n.tieNext ?? false)).toEqual([true, false, false, false, false]);
    expect(chart.slurs).toEqual([{ track: 'play', voice: 1, startTick: 960, endTick: 1440 }]);
    // a check of eight has no phrase twice
    const phrases = Array.from({ length: 12 }, (_, i) => ({ notes: noteName(midiToSpelling(60 + i)), ties: [0] }));
    expect(new Set(lessonItems({ kind: 'read', of: phrases }, 'c', 8).map((q) => q.answer[0])).size).toBe(8);
    // the tied note struck again is a wrong key
    expect(takeKey(item!, 1, 67)).toBeNull();
    // one tied at the end keeps its bar
    expect(lessonChart({ shown: [60, 62, 64, 65], answer: [60, 62, 64, 65], ties: [3], played: 0 }, false).bars).toHaveLength(2);
  });

  it('refuses ties and slurs past the notes, over chords, or meeting each other, and a mark where there is none', () => {
    const bows = (more: object, marks: object[] = []) => load('G4 A4 B4 C5', marks, more);
    expect(bows({ ties: [0], slurs: [[0, 1], [2, 3]] }, [{ from: 0, to: 0, kind: 'tie' }, { from: 2, to: 3, kind: 'slur' }])).not.toThrow();
    expect(bows({ ties: [4] })).toThrow(/tie past/);
    expect(bows({ ties: [0, 0] })).toThrow(/twice/);
    expect(bows({ slurs: [[0, 1], [1, 2]] })).toThrow(/slur/);
    expect(bows({ slurs: [[2, 2]] })).toThrow(/slur/);
    expect(bows({ ties: [0], chords: [2, 2] })).toThrow(/one by one/);
    expect(bows({ ties: [0] }, [{ from: 1, to: 1, kind: 'tie' }])).toThrow(/tie mark/);
    expect(bows({ slurs: [[0, 1]] }, [{ from: 0, to: 2, kind: 'slur' }])).toThrow(/slur mark/);
    expect(itemsSchema.safeParse({ kind: 'read', of: [{ notes: 'G4 A4', ties: [2] }, { notes: 'A4 G4' }] }).success).toBe(false);
    // touch is judged of single notes written once
    const touched = (first: object) => itemsSchema.safeParse({ kind: 'read', touch: true, of: [{ notes: 'G4 G4 A4', ...first }, { notes: 'A4 G4 G4' }] }).success;
    expect([touched({}), touched({ slurs: [[0, 2]] }), touched({ ties: [0] }), touched({ chords: [1, 2] })]).toEqual([true, true, false, false]);
  });
});

describe('consonance, a new key, secondary dominants, the nearest chord and the thumb under (ft_1_39.AC12)', () => {
  const answers = (items: LessonItems) => lessonItems(items, 'seed', 900).map((q) => ({ ...q, to: q.spelled?.answer.map(noteName).join(' ') ?? '' }));
  const load = (names: string, marks: object[], more: object = {}) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks, ...more } }], catalog, known);

  it('shows a consonant and a dissonant interval over one note, either of them first', () => {
    const items = answers({ kind: 'harmony' }), kinds = { consonant: [3, 4, 7, 8, 9, 12], dissonant: [1, 2, 10, 11] };
    for (const q of items) {
      const wide = [1, 3].map((i) => q.shown[i]! - q.shown[0]!), right = kinds[q.named as 'consonant' | 'dissonant'], wrong = kinds[q.named === 'consonant' ? 'dissonant' : 'consonant'];
      expect(wide.filter((n) => right.includes(n))).toEqual([q.answer[1]! - q.answer[0]!]);
      expect(wide.filter((n) => wrong.includes(n))).toHaveLength(1);
    }
    for (const named of ['consonant', 'dissonant']) expect(new Set(items.filter((q) => q.named === named).map((q) => q.shown[1] === q.answer[1]))).toEqual(new Set([true, false]));
    expect(load('C4 E4', [{ from: 0, to: 1, kind: 'consonant' }], { chords: [2] })).not.toThrow();
    expect(load('C4 D4', [{ from: 0, to: 1, kind: 'consonant' }], { chords: [2] })).toThrow(/consonant mark/);
  });

  it('writes a new key signature at the bar it starts, and marks its signs by it', () => {
    const chart = lessonChart({ ...lessonItems({ kind: 'read', of: [{ notes: 'G4 F#4 A4 G4 F4 A4 Bb4 F4', fifths: 1, change: [4, -1] }, { notes: 'C4 D4' }] }, 's', 4).find((q) => q.change)!, played: 0 }, true);
    expect(chart.keyMap).toEqual([{ tick: 0, fifths: 1, mode: 'major' }, { tick: 1920, fifths: -1, mode: 'major' }]);
    const keys = (more: object, marks: object[] = []) => load('G4 F#4 A4 G4 F4 A4 Bb4 F4', marks, { fifths: 1, ...more });
    expect(keys({ change: [4, -1] }, [{ from: 1, to: 1, kind: 'sharp' }, { from: 6, to: 6, kind: 'flat' }])).not.toThrow();
    expect(keys({}, [{ from: 6, to: 6, kind: 'flat' }])).toThrow(/flat mark/);
    for (const change of [[3, -1], [8, -1], [4, 1]]) expect(keys({ change })).toThrow(/new key/);
    expect(keys({ change: [4, -1], ties: [0] })).toThrow(/new key/);
  });

  it('asks the major chord a fifth over ii, V and vi of a key, in any inversion from the first note up', () => {
    const items = answers({ kind: 'secondary', of: ['fiveOfTwo', 'fiveOfFive', 'fiveOfSix'] }), of = new Map(items.map((q) => [q.sign!, q]));
    expect([of.get('C: V/V▲')!.to, of.get('C: V/ii▲')!.to, of.get('C: V/vi▲')!.to, of.get('G: V/V▲')!.to]).toEqual(['D4 F#4 A4', 'A4 C#5 E5', 'E4 G#4 B4', 'A4 C#5 E5']);
    expect(of.get('F: V/ii▲')!.helped).toBe('F: V/ii = 6 1▲½ 3');
    expect(takeKey(of.get('C: V/ii▲')!, 0, 61)).not.toBeNull();
    expect(load('D4 F#4 A4', [{ from: 0, to: 2, kind: 'fiveOfFive' }], { chords: [3] })).not.toThrow();
    expect(load('D4 F4 A4', [{ from: 0, to: 2, kind: 'fiveOfFive' }], { chords: [3] })).toThrow(/fiveOfFive mark/);
    expect(load('D4 F#4 A4', [{ from: 0, to: 2, kind: 'fiveOfTwo' }], { chords: [3] })).toThrow(/fiveOfTwo mark/);
  });

  it('asks the next chord where it lies nearest, every note held that both chords have', () => {
    const items = answers({ kind: 'nearest' });
    expect(new Set(items.map((q) => q.sign)).size).toBe(12);
    for (const q of items) {
      const names = (notes: readonly Spelling[]) => notes.map((note) => note.step), [from, to] = [q.spelled!.shown, q.spelled!.answer];
      for (const note of from.filter((n) => names(to).includes(n.step))) expect(q.answer).toContain(spellingToMidi(note));
      // the held notes stay and the others go a whole step at most
      expect(Math.max(...q.answer.map((midi, i) => Math.abs(midi - q.shown[i]!)))).toBeLessThanOrEqual(2);
      expect(q.answer.some((midi) => q.shown.includes(midi))).toBe(true);
    }
    const first = items.find((q) => q.sign === 'C→Am: =' && q.shown[0] === 60)!;
    expect([first.to, first.helped]).toEqual(['C4 E4 A4', 'C→Am: = = ▲']);
  });

  it('goes past the hand\'s end with the thumb under or a finger over it, and one finger more in the new place', () => {
    const of = new Map(answers({ kind: 'crossing', hands: ['R', 'L'] }).map((q) => [`${q.hand} ${q.sign} ${noteName(midiToSpelling(q.shown[0]!))}`, q.answer.map((midi) => noteName(midiToSpelling(midi))).join(' ')]));
    expect([of.get('R 3→1→4▲ E4'), of.get('R 1→3→1▼ F4'), of.get('L 1→3→1▲ E3'), of.get('L 3→1→4▼ F3')]).toEqual(['F4 B4', 'E4 C4', 'F3 A3', 'E3 B2']);
    expect(load('E4 F4', [{ from: 0, to: 1, kind: 'thumbUnder' }], { fingers: [3, 1] })).not.toThrow();
    expect(load('E4 F4', [{ from: 0, to: 1, kind: 'thumbUnder' }], { fingers: [1, 2] })).toThrow(/thumbUnder mark/);
    expect(load('F4 E4', [{ from: 0, to: 1, kind: 'crossOver' }], { fingers: [1, 3] })).not.toThrow();
  });
});

describe('moving a phrase, the thumb, chords from outside the key and ninths (ft_1_39.AC12)', () => {
  const answers = (items: LessonItems) => lessonItems(items, 'seed', 900).map((q) => ({ ...q, from: q.shown.map((midi, i) => noteName(q.spelled?.shown[i] ?? midiToSpelling(midi))).join(' '), to: q.answer.map((midi, i) => noteName(q.spelled?.answer[i] ?? midiToSpelling(midi))).join(' ') }));
  const load = (names: string, marks: object[], more: object = {}) => () => loadLessons([{ ...halfStep, show: { notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks, ...more } }], catalog, known);

  it('moves a phrase to the same places of another key, its signature written before the first note is played', () => {
    const items = answers({ kind: 'transpose' });
    expect(items.find((q) => q.sign === 'G→A▲' && q.from === 'B4 C5 D5 B4')).toMatchObject({ to: 'C#5 D5 E5 C#5', helped: 'G→A▲: 3 4 5 3' });
    expect(items.find((q) => q.sign === 'G→F▼' && q.from === 'D5 C5 B4 G4')!.to).toBe('C5 Bb4 A4 F4');
    // every note goes the same way by the same number of keys: a tune keeps its steps
    for (const q of items) expect(new Set(q.answer.map((midi, i) => midi - q.shown[i]!)).size).toBe(1);
    const asked = items.find((q) => q.sign === 'G→A▲')!;
    for (const played of [0, 2]) expect(lessonChart({ ...asked, played }, true).keyMap).toMatchObject([{ fifths: 1 }, { tick: 1920, fifths: 3 }]);
  });

  it('takes a motif on as far as its first copy went, by step or by skip, up and down', () => {
    const items = answers({ kind: 'sequence' });
    for (const q of items) {
      const at = (midi: number) => diatonicIndex(midiToSpelling(midi)), by = at(q.shown[3]!) - at(q.shown[0]!);
      expect(q.answer.map((midi, i) => at(midi) - at(q.shown[3 + i]!))).toEqual([by, by, by]);
      expect(q.helped).toBe(`→${Math.abs(by) + 1}${by > 0 ? '▲' : '▼'}`);
    }
    expect(new Set(items.map((q) => q.helped))).toEqual(new Set(['→2▲', '→2▼', '→3▲', '→3▼']));
    expect(load('C4 D4 E4 D4 E4 F4', [{ from: 0, to: 2, kind: 'motif' }, { from: 3, to: 5, kind: 'sequence' }])).not.toThrow();
    expect(load('C4 D4 E4 D4 E4 G4', [{ from: 3, to: 5, kind: 'sequence' }])).toThrow(/sequence mark/);
    // a motif also comes back as it was, later in the tune
    expect(load('C4 D4 E4 G4 C4 D4 E4', [{ from: 0, to: 2, kind: 'motif' }])).not.toThrow();
    expect(load('C4 D4 E4 C4 E4 D4', [{ from: 0, to: 2, kind: 'motif' }])).toThrow(/motif mark/);
  });

  it('answers a phrase with its own notes and the first note of the key at the end, and draws all of them after it', () => {
    const items = answers({ kind: 'reply' });
    expect(items.find((q) => q.from === 'G4 B4 A4 F#4')).toMatchObject({ to: 'G4 B4 A4 G4', helped: '= = = 7→1' });
    for (const q of items) expect([q.answer.slice(0, 3), q.answer[3] === q.shown[3]]).toEqual([q.shown.slice(0, 3), false]);
    expect(lessonChart({ ...items[0]!, played: 4 }, true).notes).toHaveLength(8);
    // the answer's bar is there before its first note
    expect(lessonChart({ ...items[0]!, played: 0 }, true).bars).toHaveLength(2);
    expect(load('C4 D4 E4 D4', [{ from: 0, to: 3, kind: 'question' }])).not.toThrow();
    expect(load('C4 D4 E4 D4', [{ from: 0, to: 3, kind: 'reply' }])).toThrow(/reply mark/);
  });

  it("asks the thumb's keys in the usual fingerings, in both hands, from white keys and black", () => {
    const of = (figure: 'scale' | 'arpeggio') => new Map(answers({ kind: 'thumbs', of: figure, hands: ['R', 'L'] }).map((q) => [`${q.hand} ${q.sign}`, `${q.helped}: ${q.to}`]));
    const scales = of('scale'), arpeggios = of('arpeggio');
    expect(['R C', 'R F', 'R E♭', 'R A♭', 'R D♭', 'L C', 'L E♭'].map((key) => scales.get(key))).toEqual(['123 [1]: F4', '1234 [1]: C5', '3 [1]234 [1]: F4 C5', '34 [1]23 [1]: C5 F5', '23 [1]234 [1]: F4 C5', '5432[1] 32[1]: G2 C3', '32[1] 432[1]: G2 D3']);
    expect(['R D', 'L D', 'L Dm', 'R E♭', 'L A♭', 'R C♯m'].map((key) => arpeggios.get(key))).toEqual(['123 [1]: D5', '532[1]: D3', '542[1]: D3', '2 [1]: G4', '2[1]: C3', '2 [1]: E4']);
  });

  it('asks chords from outside the key: borrowed ones in any inversion, sixths as they stand, and all in any octave', () => {
    const of = new Map(answers({ kind: 'altered', of: ['borrowedFour', 'borrowedSix', 'borrowedSeven', 'neapolitan', 'italianSixth', 'germanSixth'] }).map((q) => [q.sign!, q]));
    expect(['C: iv', 'G: ♭VI', 'D: ♭VII', 'C: ♭II6', 'A: It6', 'C: Ger6'].map((sign) => of.get(sign)!.to)).toEqual(['F4 Ab4 C5', 'Eb5 G5 Bb5', 'C5 E5 G5', 'F4 Ab4 Db5', 'F4 A4 D#5', 'Ab4 C5 Eb5 F#5']);
    const play = (sign: string, keys: number[]) => keys.reduce<LessonItem | null>((item, midi, played) => item && takeKey(item, played, midi), of.get(sign)!)?.answer ?? null;
    // C4 is the fifth of F minor under its root; B flat 3 lies under the key's first note
    expect([play('C: iv', [60, 65, 68]), play('C: ♭VII', [58, 62, 65]), play('C: It6', [56, 60, 66]), play('G: Ger6', [75, 79, 82, 85])]).toEqual([[60, 65, 68], [58, 62, 65], [56, 60, 66], [75, 79, 82, 85]]);
    // on D flat the Neapolitan chord is no sixth
    expect([play('C: ♭II6', [61, 65, 68]), play('C: It6', [60, 66, 68])]).toEqual([null, null]);
    expect(load('F4 Ab4 Db5', [{ from: 0, to: 2, kind: 'neapolitan' }], { chords: [3] })).not.toThrow();
    expect(load('Db4 F4 Ab4', [{ from: 0, to: 2, kind: 'neapolitan' }], { chords: [3] })).toThrow(/neapolitan mark/);
    expect(load('F4 A4 C5', [{ from: 0, to: 2, kind: 'borrowedFour' }], { chords: [3] })).toThrow(/borrowedFour mark/);
  });

  it('harmonizes a bar whose strong beats lie together in one of I, IV and V only, on two staves from the start', () => {
    const of = { I: [0, 4, 7], IV: [5, 9, 0], V: [7, 11, 2] } as const, tonics: Record<string, number> = { C: 0, D: 2, 'E♭': 3, F: 5, G: 7, A: 9 };
    for (const q of answers({ kind: 'harmonize' })) {
      const [key, numeral] = q.helped!.split(/: | = /) as [string, keyof typeof of], place = (midi: number) => (midi - tonics[key]! + 120) % 12;
      expect((Object.keys(of) as (keyof typeof of)[]).filter((name) => [q.shown[0]!, q.shown[2]!].every((midi) => (of[name] as readonly number[]).includes(place(midi))))).toEqual([numeral]);
      expect(q.answer.map(place).sort()).toEqual([...of[numeral]].sort());
      expect(lessonChart({ ...q, played: 0 }, true).tracks).toHaveLength(2);
      // the chord is struck with the melody's first note
      expect(lessonChart({ ...q, played: 3 }, true).notes.slice(4).map((note) => note.tick)).toEqual([0, 0, 0]);
    }
  });

  it('asks ninth chords over their root in the left hand, the other four notes in any inversion', () => {
    const items = answers({ kind: 'ninth', kinds: ['dominantNinth', 'majorNinth', 'minorNinth'] }), of = new Map(items.map((q) => [q.sign!, q]));
    expect(['C9', 'Dmaj9', 'Gm9'].map((sign) => of.get(sign)!.to)).toEqual(['C3 E4 G4 Bb4 D5', 'D3 F#4 A4 C#5 E5', 'G2 Bb4 D5 F5 A5']);
    // D4 E4 G4 B flat 4 over C2
    let item: LessonItem = of.get('C9')!;
    for (const [played, midi] of [36, 62, 64, 67, 70].entries()) item = takeKey(item, played, midi)!;
    expect(item.answer).toEqual([36, 62, 64, 67, 70]);
    expect(load('C3 Bb4 E5 A5', [{ from: 0, to: 3, kind: 'dominantThirteenth' }], { chords: [4] })).not.toThrow();
  });
});

describe('phrases asked in the order they are written (ft_1_39.AC18)', () => {
  const items = itemsSchema.parse({ kind: 'read', inOrder: true, of: [{ notes: 'C4 D4' }, { notes: 'E4 F4' }, { notes: 'C4 D4 E4 F4' }] });
  it('begins with the first whatever the seed, and goes on after the one before', () => {
    const order = [[60, 62], [64, 65], [60, 62, 64, 65]];
    for (const seed of ['a', 'b', 'c']) {
      const first = lessonItems(items, seed, 4);
      expect(first.map((item) => item.shown)).toEqual([...order, order[0]]);
      expect(lessonItems(items, seed, 2, first[0]).map((item) => item.shown)).toEqual([order[1], order[2]]);
    }
  });

  it('keeps its place where the same notes come again at another speed, and is not one of Kiur\'s cards', () => {
    const twice = itemsSchema.parse({ kind: 'read', inOrder: true, of: [{ notes: 'C4 D4 E4 F4', words: [[0, '♩ = 60']] }, { notes: 'G4 F4' }, { notes: 'C4 D4 E4 F4', words: [[0, '♩ = 120']] }, { notes: 'A4 G4' }] });
    const third = lessonItems(twice, 'a', 3)[2]!;
    expect(lessonItems(twice, 'a', 1, third)[0]!.shown).toEqual([69, 67]);
    expect(staysInLesson(twice)).toBe(true);
  });
});

describe('phrases read at first sight (ft_1_39.AC20)', () => {
  it('asks none twice before all were read', () => {
    const items = itemsSchema.parse({ kind: 'read', firstSight: true, of: ['C4 D4', 'E4 F4', 'G4 A4', 'D4 E4', 'F4 G4'].map((notes) => ({ notes })) });
    for (const seed of ['a', 'b', 'c', 'd']) expect(new Set(lessonItems(items, seed, 5).map((item) => item.shown.join())).size).toBe(5);
  });
});

describe('a rhythm heard, not seen (ft_1_39.AC19)', () => {
  it.each(['r4 4 2', '4 4 2 | r2 2', '4 4 4 4 + (4 4 4 4)', '4 4 2 + r1', '4 r8t r8t r8t 2'])('refuses %s, whose rests or silent click would be told by the screen', (bar) => {
    expect(itemsSchema.safeParse({ kind: 'rhythm', heard: true, bars: [bar, '2 2'] }).success).toBe(false);
    expect(itemsSchema.safeParse({ kind: 'rhythm', bars: [bar, '2 2'] }).success).toBe(true);
  });
  it('has the game play each bar first, and is tapped', () => {
    const items = itemsSchema.parse({ kind: 'rhythm', heard: true, bars: ['4 4 2', '2 4 4'] });
    for (const item of lessonItems(items, 'a', 4)) {
      expect(item.unseen).toBe(true);
      expect(rhythmQuestion(item, 72, true).step).toBe('hear');
    }
    expect(lessonItems(itemsSchema.parse({ kind: 'rhythm', bars: ['4 4 2', '2 4 4'] }), 'a', 1)[0]!.unseen).toBeUndefined();
  });
});
