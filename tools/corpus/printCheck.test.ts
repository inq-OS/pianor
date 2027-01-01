// Covers core_08.AC44 and core_09.AC89.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart/schema';
import { bpmAt, wordKind } from '../../src/core/chart/words';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

/**
 * The bars of a book that were wrong until they were compared with the print, as the print has them (`books/<book>.printed.json`):
 * each hand's notes in order, a chord joined by `+`, a note its name and its length in ticks, `~` where a tie leaves it,
 * its finger in brackets in a row whose finger numbers were wrong. A machine
 * reading or a typing put back over one of them fails here.
 */
interface PrintedBar { number: number; part?: number; bar: number; hand: 'RH' | 'LH'; fingers?: true; printed: string }

/** The books compared with their print, each with how many numbers it has (of the second part of Türk's sixty, the first section), which of them the corpus does not hold yet and which are in minor. */
const BOOKS: { book: string; title: string; numbers: number; missing?: number[]; minor: number[] }[] = [{ book: 'czerny-op599', title: 'Czerny Op. 599', numbers: 100, minor: [] }, { book: 'gurlitt-op82', title: 'Gurlitt Op. 82', numbers: 100, minor: [33, 35, 37, 43, 52, 54, 57, 59, 65, 67, 74, 80, 85, 99, 100] }, {
  book: 'beyer-op101', title: 'Beyer Op. 101', numbers: 109, minor: [41, 42, 43, 60, 91, 92, 93],
  missing: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
}, { book: 'burgmuller-op100', title: 'Burgmüller Op. 100', numbers: 25, missing: [], minor: [2, 12, 15, 16, 18, 20] },
{ book: 'turk-handstuecke-1', title: 'Türk, Handstücke I', numbers: 60, missing: [], minor: [2, 9, 14, 23, 28, 33, 39, 53, 55] }, { book: 'turk-handstuecke-2', title: 'Türk, Handstücke II', numbers: 60, missing: [], minor: [6, 15, 22, 29, 31, 35, 52, 56] },
{ book: 'duvernoy-op176', title: 'Duvernoy Op. 176', numbers: 25, missing: [], minor: [18] },
{ book: 'schumann-op68', title: 'Schumann Op. 68', numbers: 43, missing: [], minor: [6, 8, 9, 11, 12, 16, 19, 23, 25, 27, 29, 32, 36, 37, 38, 39] },
{ book: 'lemoine-op37', title: 'Lemoine Op. 37', numbers: 50, missing: [], minor: [10, 18, 22, 31, 34, 38, 43] },
{ book: 'czerny-op821', title: 'Czerny Op. 821', numbers: 160, missing: [43, 60, 83, 112, 123, 132, 155], minor: [56, 57, 58, 61, 62, 64, 65, 66, 68, 69, 70, 72, 73, 74, 76, 77, 78, 80, 81, 82, 84, 85, 86, 88, 89, 90, 92, 93, 94, 96, 97, 98, 100, 101, 102, 113, 122, 129, 138, 142, 143] },
{ book: 'czerny-op840', title: 'Czerny Op. 840', numbers: 50, minor: [3, 4, 6, 10, 12, 13, 14, 16, 18, 20, 22, 24, 28, 35, 40, 48] },
{ book: 'czerny-op792', title: 'Czerny Op. 792', numbers: 36, minor: [24, 28, 30, 33] },
{ book: 'bartok-for-children-1', title: 'Bartók, For Children, book 1', numbers: 42, minor: [3, 6, 8, 10, 13, 14, 16, 17, 21, 24, 26, 28, 29, 30, 31, 33, 34, 35, 36, 37, 38, 39, 41] },
// Nos. 33 and 34 are Emma Kodály's, protected in the EU until the end of 2028; No. 41 is printed as one piece with No. 40
{ book: 'bartok-for-children-2', title: 'Bartók, For Children, book 2', numbers: 43, missing: [33, 34, 41], minor: [7, 8, 10, 11, 12, 13, 16, 17, 19, 22, 23, 24, 25, 27, 28, 30, 31, 36, 37, 38, 39, 42, 43] },
{ book: 'tchaikovsky-op39', title: 'Tchaikovsky Op. 39', numbers: 24, missing: [], minor: [2, 6, 7, 10, 16, 20, 24] },
{ book: 'kohler-op190', title: 'Köhler Op. 190', numbers: 36, missing: [], minor: [31, 34] },
{ book: 'gurlitt-op101', title: 'Gurlitt Op. 101', numbers: 20, missing: [], minor: [4, 7, 15, 16, 20] },
{ book: 'gurlitt-op74', title: 'Gurlitt Op. 74', numbers: 20, missing: [], minor: [2, 4, 13, 18] },
{ book: 'clementi-op36', title: 'Clementi Op. 36', numbers: 6, missing: [], minor: [] },
{ book: 'streabbog-op63', title: 'Streabbog Op. 63', numbers: 12, missing: [], minor: [10] },
{ book: 'heller-op138', title: 'Heller Op. 138', numbers: 25, missing: [], minor: [3, 5, 6, 8, 10, 12, 14, 17, 18, 19, 20] },
{ book: 'bach-anna-magdalena', title: 'Notebook for Anna Magdalena Bach', numbers: 25, missing: [], minor: [3, 9, 10, 11, 12, 14, 16, 20, 25] },
{ book: 'oesten-op61', title: 'Oesten Op. 61', numbers: 25, missing: [], minor: [10] },
{ book: 'scharwenka-op62', title: 'Scharwenka Op. 62', numbers: 12, missing: [], minor: [3, 4, 6, 8, 9, 11, 12] },
{ book: 'kuhlau-sonatinas', title: 'Kuhlau, Sonatinas', numbers: 12, missing: [], minor: [] },
{ book: 'gretchaninov-op98', title: 'Gretchaninov Op. 98', numbers: 15, missing: [], minor: [1, 4, 7, 9, 11, 13] },
{ book: 'fuchs-op47', title: 'Fuchs Op. 47', numbers: 24, missing: [], minor: [2, 5, 8, 10, 13, 15, 17, 18, 22] },
{ book: 'vogt-op133', title: 'Vogt Op. 133', numbers: 15, missing: [], minor: [12, 14] },
{ book: 'schumann-op15', title: 'Schumann Op. 15', numbers: 13, missing: [], minor: [3, 10, 12] },
{ book: 'heller-op119', title: 'Heller Op. 119', numbers: 32, missing: [], minor: [3, 4, 6, 8, 9, 10, 12, 15, 17, 19, 21, 23, 25, 27, 30, 31] },
{ book: 'hummel-op52', title: 'Hummel Op. 52', numbers: 6, missing: [], minor: [] },
{ book: 'gade-op36', title: 'Gade Op. 36', numbers: 5, missing: [], minor: [3] },
{ book: 'mendelssohn-op72', title: 'Mendelssohn Op. 72', numbers: 6, missing: [], minor: [5] },
{ book: 'enckhausen-op76', title: 'Enckhausen Op. 76', numbers: 2, missing: [], minor: [] },
{ book: 'hiller-op79', title: 'Hiller Op. 79', numbers: 8, missing: [], minor: [2, 4, 7] },
{ book: 'huber-jugendalbum', title: 'Huber, Jugendalbum', numbers: 16, missing: [], minor: [4, 7, 13, 15] },
{ book: 'amani-op15', title: 'Amani Op. 15', numbers: 12, missing: [], minor: [2, 4, 6, 9, 11] }];

/** The quarter-note tempo of a printed tempo word (core_08 rule 19), and the one of a number with no word. */
const WORD_TEMPOS: Readonly<Record<string, number>> = {
  Largo: 50, Lento: 50, Grave: 50, 'Molto sostenuto': 50, Adagio: 60, Larghetto: 63, Andante: 72, Andantino: 80, Maestoso: 84, Moderato: 88, Comodo: 88, 'Con moto': 92, Allegretto: 100, 'Allegro moderato': 108, Allegro: 120, Vivace: 138, Presto: 160,
  Langsam: 50, 'Sehr langsam': 50, 'Ziemlich langsam': 60, 'Ziemlich langsam, leise': 60, 'Lebhaft, doch nicht zu schnell': 108, 'Im Volkston': 80, 'Nicht schnell': 88, 'Nicht sehr schnell': 100, Schalkhaft: 100, Munter: 120, Frisch: 120, 'Im mässigen Tempo': 88, 'Etwas agitirt': 108, 'Im klagenden Ton': 80, 'Mit fröhlichem Ausdruck': 120,
  'Mouvement de Valse': 126, 'Tempo di Valse': 126, 'Tempo di Minuetto': 100, 'Tempo di Minuetto e grazioso': 100, Angloise: 100, Gavotta: 120, Polonoise: 88, Choralmäßig: 60, 'Con gravità': 50, Parlando: 72, Allegramente: 120, 'Poco vivace': 138, 'Molto vivace': 138,
  'Poco andante': 72, 'Molto andante': 60, 'Molto tranquillo': 60, 'Assai lento': 75, 'Molto allegro': 138, Prestissimo: 184, 'Molto moderato': 88, 'Molto rubato, non troppo lento': 60, 'Poco largo': 56,
  Spiritoso: 132, Veloce: 120, Velocissimo: 120, Agitato: 108, 'Molto vivace ed energico': 138, 'Con spirito': 132, 'Un poco adagio': 60, 'Etwas bewegt': 100, 'Langsam und klagend': 50, Wiegend: 72, 'Ziemlich bewegt, etwas gedrückt': 100, 'Sanft wiegend': 72, 'Sehr munter': 132, 'Mit sanftem, kindlich frommen Ausdruck': 72, Lustig: 120, Marschbewegung: 112, 'Sehr markirt und ritterlich': 108, 'Nicht zu schnell, aber fröhlich': 108, Fröhlich: 120, 'Sanft klagend': 66, 'Ziemlich bewegt': 108, 'Ziemlich rasch': 120, 'Nicht zu rasch': 108, 'Langsam und feierlich': 50, 'In mässig langsamer Bewegung': 72,
  'Moderato, quasi Allegretto': 88, 'Andante con espressione': 72, 'Vivace ma non troppo': 138, 'Molto vivo': 138, 'Tempo di Marcia': 108, Pastorale: 72, 'Sehr ruhig': 50, 'Alla Polacca': 88, Cantabile: 72, Marciale: 108, 'Tempo di Mazurka': 126,
  Lebhaft: 120, Ruhig: 60, 'Zart und innig': 60, 'Sehr zart': 60, Mässig: 88, 'Kräftig, gemessen': 88, 'Keck und lustig': 120, Innig: 60, 'Heiter bewegt': 108, 'Frisch und munter': 120, 'Etwas langsam, zierlich': 60, 'Einfach, zart': 72, 'Sehr langsam, innig': 50, Feurig: 132, 'Piu lento': 50, 'Poco allegro': 108,
  'Poco lento': 56, 'Semplice, ma non troppo andante': 72, 'Im Marschtempo': 108, Vivacissimo: 168, 'Tempo risoluto': 108, 'Poco vivo': 120, 'Più moderato': 80, Scherzando: 108, 'Tempo di Menuetto': 100, Romanze: 72, Ecossaise: 108,
};
const NO_WORD = 80;
/** No number asks one hand for more notes a second than this: its tempo is brought down to it. */
const MOST_NOTES_A_SECOND = 16;

/** The fastest tempo at which no hand plays more than that. */
function fastestTempo(chart: Chart): number {
  const gaps = chart.tracks.flatMap((track) => {
    const ticks = [...new Set(chart.notes.filter((n) => n.track === track.id).map((n) => n.tick))].sort((a, b) => a - b);
    return ticks.slice(1).map((tick, i) => tick - ticks[i]!);
  });
  return (MOST_NOTES_A_SECOND * 60 * Math.min(...gaps)) / chart.ppq;
}

const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
const corpus = listCorpus(join(import.meta.dirname, '../../content/corpus'));
const readBook = (book: string) => corpus.filter((p) => p.book === book).map((p) => {
  const { chart, meta } = readCorpusPiece(p, corpusLevels(levels));
  const { number, part = 1, tempoWord, tempoFrom, metronome } = meta!.generator.params as { number: number; part?: number; tempoWord?: string; tempoFrom?: number; metronome?: number };
  return { folder: p.folder, number, part, chart: chart!, tags: meta!.tags, word: tempoWord, from: tempoFrom, metronome };
});

const ALTER = new Map([[-2, 'bb'], [-1, 'b'], [0, ''], [1, '#'], [2, 'x']]);

/** One hand's bar, written as `PRINTED` writes it. */
function written(chart: Chart, bar: number, hand: string, fingers = false): string {
  const tracks = new Set(chart.tracks.filter((t) => t.hand === hand).map((t) => t.id));
  const notes = chart.notes.filter((n) => n.bar === bar - 1 && tracks.has(n.track));
  const ticks = [...new Set(notes.map((n) => n.tick))].sort((a, b) => a - b);
  const name = ({ spelling: s, dur, tieNext, finger }: Chart['notes'][number]) => `${s.step}${ALTER.get(s.alter)}${s.octave}/${dur}${tieNext ? '~' : ''}${fingers && finger ? `(${finger})` : ''}`;
  return ticks.map((tick) => notes.filter((n) => n.tick === tick).sort((a, b) => a.midi - b.midi || a.dur - b.dur).map(name).join('+')).join(' ');
}

describe.each(BOOKS)('$title beside its print (core_08.AC44)', ({ book, numbers, missing = [], minor }) => {
  const pieces = readBook(book);
  const printed = JSON.parse(readFileSync(join(import.meta.dirname, `books/${book}.printed.json`), 'utf8')) as PrintedBar[];

  it('core_08.AC44 holds the bars that were read wrong as the print has them', () => {
    const chartOf = (row: PrintedBar) => pieces.find((p) => p.number === row.number && p.part === (row.part ?? 1))!.chart;
    expect(printed.map((row) => ({ ...row, printed: written(chartOf(row), row.bar, row.hand, row.fingers) }))).toEqual(printed);
  });

  it('core_08.AC44 names the key of each number in minor as minor, and of no other', () => {
    expect([...new Set(pieces.filter((p) => p.chart.keyMap[0]!.mode === 'minor').map((p) => p.number))].sort((a, b) => a - b)).toEqual(minor);
  });

  it('core_08.AC44 has every number marked as compared with the print, each at its printed metronome number or the tempo of its printed word', () => {
    expect([...new Set(pieces.map((p) => p.number))].sort((a, b) => a - b)).toEqual(Array.from({ length: numbers }, (_, i) => i + 1).filter((n) => !missing.includes(n)));
    expect(pieces.filter((p) => !p.tags.includes('print-checked')).map((p) => p.folder)).toEqual([]);
    const tempo = (word: string | undefined) => (word === undefined ? NO_WORD : (WORD_TEMPOS[word] ?? word.split(/[ ,]+/).map((w) => WORD_TEMPOS[w]).find((bpm) => bpm !== undefined)));
    // a word the table lacks gives no number, which is off too
    // a number with no word that follows another without a break keeps its word's tempo
    const wordOf = (p: (typeof pieces)[number]) => (p.from === undefined ? p.word : pieces.find((q) => q.number === p.from)!.word);
    const off = pieces.filter((p) => !(Math.abs(p.chart.tempoMap[0]!.bpm - Math.min(p.metronome ?? tempo(wordOf(p))!, fastestTempo(p.chart))) <= 1));
    expect(off.map((p) => [p.folder, p.word, p.chart.tempoMap[0]!.bpm])).toEqual([]);
  });
});

// a key of a triplet held into the chord after the figure, with another key struck between: the print ties it so
const TIED_OVER_A_FIGURE = ['lemoine-op37-44 bar 8 rh 60'];

describe('the hands of a number (core_08.AC44)', () => {
  it.each(BOOKS)('core_08.AC44 $title: both hands reach the last bar, so a bar too many in one hand cannot pass (Bartók, For Children, book 1 No. 27)', ({ book }) => {
    const short = readBook(book).flatMap(({ folder, chart }) => chart.tracks.filter((track) => {
      const ends = [...chart.notes, ...chart.rests].filter((n) => n.track === track.id).map((n) => n.tick + n.dur);
      return Math.max(0, ...ends) <= chart.bars.at(-1)!.startTick;
    }).map((track) => `${folder} ${track.id}`));
    expect(short).toEqual([]);
  });

  it.each(BOOKS)('core_08.AC44 $title: every tie leads to the same key in the same hand, so a tie on a whole chord of which one key goes on cannot pass (Bartók, For Children, book 2 No. 15)', ({ book }) => {
    const loose = readBook(book).flatMap(({ folder, chart }) => {
      const starts = new Set(chart.notes.map((n) => `${n.track} ${n.midi} ${n.tick}`));
      return chart.notes.filter((n) => n.tieNext && !starts.has(`${n.track} ${n.midi} ${n.tick + n.dur}`)).map((n) => `${folder} bar ${n.bar + 1} ${n.track} ${n.midi}`);
    });
    expect(loose.filter((place) => !TIED_OVER_A_FIGURE.includes(place))).toEqual([]);
  });
});

/** Curves the print has so: Bartók No. 15 bar 9, two dotted notes and a third without a dot, no tie; No. 30 bar 38 and book 2 No. 24 bar 19, a phrase whose moving notes are in the other voice; Schumann Op. 15 No. 11, three strokes of one key under a curve; Heller Op. 119 No. 11 bar 30, whose low note is in the other voice, and No. 31 bar 38, one curve over two struck chords. */
const AS_PRINTED: readonly string[] = ['bartok-for-children-1-15 rh 7680', 'bartok-for-children-1-30 rh 62880', 'bartok-for-children-1-30 lh 62880', 'bartok-for-children-2-24 rh 17280', 'bartok-for-children-2-24 lh 17280', 'tchaikovsky-op39-02 rh 58560', ...[0, 11520, 26880, 38400].map((tick) => `schumann-op15-11 rh ${tick}`), 'heller-op119-11 lh 42120', 'heller-op119-31 rh 53280', ...[23520, 24480, 29280, 30240].map((tick) => `huber-jugendalbum-06 rh ${tick}`), ...['lh 19440', 'lh 20400', 'rh 22320', 'rh 25200', 'rh 37680'].map((at) => `huber-jugendalbum-13 ${at}`)];

describe('curves that could be read as ties (core_08.AC44)', () => {
  it.each(BOOKS)('core_08.AC44 $title has no curve over one repeated note without a tie or a dot on it: the print has a dot there, or the curve goes on', ({ book }) => {
    const ties = readBook(book).flatMap(({ folder, chart }) => (chart.slurs ?? []).filter((s) => {
      const under = chart.notes.filter((n) => n.track === s.track && n.voice === s.voice && n.tick >= s.startTick && n.tick <= s.endTick);
      const chords = [...new Set(under.map((n) => n.tick))].map((tick) => under.filter((n) => n.tick === tick).map((n) => n.midi).sort((a, b) => a - b).join());
      return new Set(chords).size === 1 && !under.every((n) => n.tieNext || n.tick === s.endTick) && !under.every((n) => n.articulations);
    }).map((s) => `${folder} ${s.track} ${s.startTick}`));
    expect(ties.filter((tie) => !AS_PRINTED.includes(tie))).toEqual([]);
  });

  it.each([
    [76, 'rh', 17280, 19680], [77, 'rh', 0, 2160], [77, 'lh', 10080, 10560], [78, 'lh', 0, 1920], [78, 'rh', 0, 3360], [78, 'lh', 23040, 24960], [78, 'rh', 23040, 25800], [86, 'rh', 13440, 14400], [86, 'lh', 28800, 29760],
  ])('core_08.AC44 has the curve of Czerny Op. 599 No. %i in %s from tick %i to %i as printed', (number, track, startTick, endTick) => {
    const slurs = readBook('czerny-op599').find((p) => p.number === number)!.chart.slurs!;
    expect(slurs.filter((s) => s.track === track && s.startTick < endTick && s.endTick > startTick)).toEqual([{ track, voice: 1, startTick, endTick }]);
  });
});

describe('the grace notes beside the print (core_08.AC44)', () => {
  const nameOf = ({ step, alter, octave }: { step: string; alter: number; octave: number }) => `${step}${alter > 0 ? '#' : alter < 0 ? 'b' : ''}${octave}`;
  const gracesOf = (book: string, number: number, bar: number) => {
    const { bars, graces } = readBook(book).find((p) => p.number === number)!.chart;
    const { startTick, endTick } = bars[bar - 1]!;
    return graces!.filter((g) => g.tick >= startTick && g.tick < endTick).map((g) => nameOf(g.pitch.spelling)).join(' ');
  };

  it.each([
    [74, 7, 'B4 C5 D5 C5 B4 C5'], [74, 14, 'D6 C6 B5'], [76, 1, 'C6 B5 A5 B5'], [76, 2, 'A5 G5 F#5 G5'], [77, 1, 'F#5 E5 D#5'],
    [81, 1, 'A5 G5 F#5'], [81, 2, 'A5 G5 F#5'], [81, 5, 'A5 G5 F#5'], [81, 6, 'D6 G6 B6 D7'], [81, 7, 'B6 A6 G#6 E6 D6 C#6'], [81, 8, 'F#6 F#6'], [81, 13, 'A5 G5 F#5 F6 E6 D#6'],
    [86, 4, 'B5 A5 G#5 A5'], [95, 2, 'C#6 D6'],
  ])('core_08.AC44 has the grace notes of Czerny Op. 599 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('czerny-op599', number, bar)).toBe(printed);
  });

  it.each([
    [3, 5, 'A4 B4'], [3, 19, 'F#5'], [3, 21, 'A4 B4'], [10, 13, 'D5 E5 C#5 D5'], [14, 1, 'C#4'],
    [14, 16, 'E5 F#5'], [14, 17, 'E5 F#5'], [14, 20, 'E5 F#5'], [14, 21, 'E5 F#5'], [14, 23, 'B4 C5'], [14, 24, 'A4 B4'], [14, 27, 'B4 C5'], [14, 28, 'A4 B4'],
  ])('core_08.AC44 has the grace notes of Burgmüller Op. 100 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('burgmuller-op100', number, bar)).toBe(printed);
  });

  it.each([
    [5, 6, 'C6 D6 A5 Bb5'], [5, 7, 'F5 G5 D5 E5 C5'], [13, 5, 'F5 Bb5'],
  ])('core_08.AC44 has the grace notes of Czerny Op. 821 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('czerny-op821', number, bar)).toBe(printed);
  });

  it.each([
    [80, 9, 'C#5 F#5'], [80, 11, 'D#5 G#5'], [100, 1, 'B4'], [100, 9, 'F#5'], [100, 13, 'D#3'], [100, 25, 'B2'], [105, 10, 'D#5'], [105, 14, 'D#5'], [105, 22, 'D#5'], [108, 16, 'B3'], [109, 48, 'C4'],
  ])('core_08.AC44 has the grace notes of Beyer Op. 101 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('beyer-op101', number, bar)).toBe(printed);
  });

  it.each([
    [2, 2, 'F5 G5 G5 A5'], [2, 3, 'A5 Bb5 G5'], [2, 4, 'G5 A5 A5 Bb5'], [2, 5, 'Bb5 C6 A5'], [2, 6, 'C6 D6'], [2, 7, 'C6 D6'], [2, 14, 'D6 E6'], [2, 15, 'C6 D6 Bb5 C6'],
    [2, 16, 'A5 Bb5 G5 A5'], [6, 12, 'C5 D5'], [6, 14, 'C6 D6'], [6, 15, 'F5 Bb5 D6'], [9, 1, 'F4 Bb4 Bb4 D5'], [9, 2, 'D5 F5 F5 Bb5'], [9, 4, 'Bb5 C6'],
    [9, 5, 'F4 Bb4 Bb4 D5'], [9, 6, 'D5 F5 F5 Bb5'], [9, 17, 'F4 Bb4 Bb4 D5'], [9, 18, 'D5 F5 F5 Bb5'], [9, 21, 'Bb5 D6 F6'],
  ])('core_08.AC44 has the grace notes of Czerny Op. 840 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('czerny-op840', number, bar)).toBe(printed);
  });

  it('core_08.AC44 has the meter of Duvernoy Op. 176 No. 15, the length of No. 4 and the Fine of No. 8 as printed', () => {
    const chartOf = (number: number) => readBook('duvernoy-op176').find((p) => p.number === number)!.chart;
    expect(chartOf(15).meterMap).toMatchObject([{ num: 4, den: 4 }]);
    expect(chartOf(4).bars).toHaveLength(32);
    const meta = JSON.parse(readFileSync('content/corpus/duvernoy-op176/duvernoy-op176-08/piece.meta.json', 'utf8')) as { generator: { params: { fine: number } } };
    expect(meta.generator.params.fine).toBe(16);
  });

  it.each([
    [11, 14, 'B4 C#5'], [13, 3, 'C#4 F#4'], [13, 5, 'A4 B4'], [13, 9, 'B4 D#5'], [13, 13, 'C#4 F#4'], [13, 15, 'A4 B4'],
    [13, 19, 'B4 D#5'], [13, 27, 'C#4 F#4'], [13, 29, 'A4 B4'], [13, 31, ''], [13, 43, 'C#4 F#4'], [13, 45, 'A4 B4'], [13, 47, ''],
  ])('core_08.AC44 has the grace notes of Schumann Op. 68 No. %i bar %i as printed', (number, bar, printed) => {
    expect(gracesOf('schumann-op68', number, bar)).toBe(printed);
  });

  it('core_08.AC44 has Schumann Op. 68 No. 4 in the two half notes the print has', () => {
    expect(readBook('schumann-op68').find((p) => p.number === 4)!.chart.meterMap).toMatchObject([{ num: 2, den: 2 }]);
  });

  it.each([
    [17, 25, '0-8,8-16,16-24'], [18, 52, undefined], [21, 33, '8-16,16-24,24-32'], [25, 71, '36-52,52-68'], [26, 49, undefined], [27, 33, '0-8,8-16,16-24'], [36, 33, undefined],
  ])('core_08.AC44 has each bar of Lemoine Op. 37 No. %i a sign stands in once, not as two whole bars', (number, bars, repeats) => {
    const piece = readBook('lemoine-op37').find((p) => p.number === number)!;
    expect(piece.chart.bars).toHaveLength(bars);
    const meta = JSON.parse(readFileSync(`content/corpus/lemoine-op37/${piece.folder.split('/').at(-1)}/piece.meta.json`, 'utf8')) as { generator: { params: { repeats?: string } } };
    expect(meta.generator.params.repeats).toBe(repeats);
  });

  it('core_08.AC44 has the first part of Burgmüller Op. 100 No. 14 again at its end, as the print writes it out', () => {
    const { bars, notes, graces } = readBook('burgmuller-op100').find((p) => p.number === 14)!.chart;
    const part = (from: number, to: number) => {
      const { startTick } = bars[from - 1]!, { endTick } = bars[to - 1]!;
      return [notes, graces!].map((all) => all.filter((n) => n.tick >= startTick && n.tick < endTick).map((n) => [n.tick - startTick, n.track, 'midi' in n ? [n.midi, n.dur] : n.pitch.midi]));
    };
    expect(part(40, 65)).toEqual(part(5, 30));
  });
});

describe('the signs beside the print (ft_1_59)', () => {
  /** How many slurs, hairpins, words, loudness letters and marks on notes a number has, counted in the print. */
  const signs = (chart: Chart) => {
    const of = (kinds: string[]) => (chart.directions ?? []).filter((d) => kinds.includes(d.kind)).length;
    return [(chart.slurs ?? []).length, of(['crescendo', 'diminuendo']), of(['words']), chart.notes.filter((n) => n.dynamic).length, chart.notes.filter((n) => n.articulations?.length).length];
  };
  const SIGNS: Readonly<Record<string, readonly number[]>> = {
    'beyer-op101-11': [2, 0, 1, 0, 0],
    'beyer-op101-12': [2, 0, 1, 0, 0],
    'beyer-op101-13': [2, 0, 0, 0, 0],
    'beyer-op101-14': [7, 0, 0, 0, 0],
    'beyer-op101-15': [11, 0, 0, 0, 3],
    'beyer-op101-16': [8, 0, 2, 0, 0],
    'beyer-op101-17': [5, 0, 2, 0, 0],
    'beyer-op101-18': [7, 0, 1, 0, 0],
    'beyer-op101-19': [13, 0, 1, 0, 8],
    'beyer-op101-20': [5, 0, 2, 0, 0],
    'beyer-op101-21': [5, 0, 2, 0, 0],
    'beyer-op101-22': [9, 0, 0, 0, 0],
    'beyer-op101-23': [10, 0, 1, 0, 2],
    'beyer-op101-24': [6, 0, 1, 0, 0],
    'beyer-op101-25': [8, 0, 0, 0, 0],
    'beyer-op101-26': [4, 0, 2, 0, 0],
    'beyer-op101-27': [16, 0, 0, 0, 0],
    'beyer-op101-28': [8, 0, 0, 0, 0],
    'beyer-op101-29': [8, 0, 0, 0, 0],
    'beyer-op101-30': [9, 0, 0, 0, 0],
    'beyer-op101-31': [5, 0, 1, 0, 0],
    'beyer-op101-32': [12, 0, 1, 0, 0],
    'beyer-op101-33': [5, 0, 1, 0, 0],
    'beyer-op101-34': [10, 0, 1, 0, 0],
    'beyer-op101-35': [7, 0, 2, 0, 0],
    'beyer-op101-36': [9, 0, 0, 0, 0],
    'beyer-op101-37': [3, 0, 1, 0, 0],
    'beyer-op101-38': [0, 0, 1, 0, 0],
    'beyer-op101-39': [4, 0, 0, 0, 0],
    'beyer-op101-40': [4, 0, 0, 0, 0],
    'beyer-op101-41': [5, 0, 2, 0, 0],
    'beyer-op101-42': [4, 0, 1, 0, 0],
    'beyer-op101-43': [7, 0, 1, 0, 0],
    'beyer-op101-44': [0, 0, 2, 0, 0],
    'beyer-op101-45': [11, 0, 1, 0, 0],
    'beyer-op101-46': [9, 0, 2, 0, 0],
    'beyer-op101-47': [16, 0, 1, 0, 0],
    'beyer-op101-48': [4, 0, 2, 0, 0],
    'beyer-op101-49': [34, 0, 1, 0, 0],
    'beyer-op101-50': [11, 0, 2, 0, 0],
    'beyer-op101-51': [4, 0, 1, 0, 0],
    'beyer-op101-51-part2': [8, 0, 0, 0, 0],
    'beyer-op101-52': [5, 0, 2, 0, 0],
    'beyer-op101-53': [9, 0, 1, 1, 0],
    'beyer-op101-54': [10, 0, 1, 1, 0],
    'beyer-op101-55': [6, 0, 2, 1, 0],
    'beyer-op101-56': [7, 0, 1, 1, 0],
    'beyer-op101-57': [20, 0, 1, 3, 0],
    'beyer-op101-58': [10, 8, 1, 1, 2],
    'beyer-op101-59': [8, 6, 2, 0, 3],
    'beyer-op101-60': [12, 0, 6, 3, 3],
    'beyer-op101-61': [5, 0, 3, 0, 0],
    'beyer-op101-62': [45, 0, 1, 1, 26],
    'beyer-op101-63': [0, 0, 1, 1, 4],
    'beyer-op101-64': [0, 0, 1, 3, 0],
    'beyer-op101-65': [9, 0, 2, 0, 0],
    'beyer-op101-66': [6, 8, 3, 0, 0],
    'beyer-op101-67': [8, 0, 1, 1, 5],
    'beyer-op101-68': [8, 0, 1, 1, 0],
    'beyer-op101-69': [8, 0, 0, 1, 0],
    'beyer-op101-70': [8, 0, 1, 1, 1],
    'beyer-op101-71': [8, 0, 1, 1, 1],
    'beyer-op101-72': [10, 9, 2, 0, 19],
    'beyer-op101-73': [2, 0, 2, 1, 1],
    'beyer-op101-74': [22, 10, 4, 2, 0],
    'beyer-op101-75': [12, 6, 2, 3, 0],
    'beyer-op101-76': [14, 6, 1, 4, 3],
    'beyer-op101-77': [25, 6, 4, 3, 0],
    'beyer-op101-78': [4, 7, 3, 4, 0],
    'beyer-op101-79': [11, 0, 1, 0, 17],
    'beyer-op101-80': [15, 11, 2, 4, 16],
    'beyer-op101-81': [12, 15, 2, 4, 18],
    'beyer-op101-82': [24, 10, 4, 6, 59],
    'beyer-op101-83': [25, 1, 4, 5, 4],
    'beyer-op101-84': [32, 0, 1, 1, 4],
    'beyer-op101-85': [19, 0, 1, 0, 0],
    'beyer-op101-86': [0, 1, 3, 1, 16],
    'beyer-op101-87': [19, 0, 1, 1, 12],
    'beyer-op101-88': [42, 4, 2, 5, 7],
    'beyer-op101-89': [24, 0, 3, 2, 19],
    'beyer-op101-90': [8, 4, 3, 5, 24],
    'beyer-op101-91': [43, 1, 4, 5, 2],
    'beyer-op101-92': [30, 6, 2, 6, 0],
    'beyer-op101-93': [25, 7, 1, 3, 13],
    'beyer-op101-94': [5, 0, 6, 2, 7],
    'beyer-op101-95': [14, 6, 1, 2, 8],
    'beyer-op101-96': [33, 8, 6, 8, 8],
    'beyer-op101-97': [22, 3, 3, 3, 87],
    'beyer-op101-98': [17, 16, 2, 4, 183],
    'beyer-op101-99': [29, 6, 2, 2, 4],
    'beyer-op101-100': [20, 6, 3, 9, 69],
    'beyer-op101-101': [24, 1, 9, 5, 6],
    'beyer-op101-102': [25, 2, 7, 5, 24],
    'beyer-op101-103': [3, 0, 1, 1, 0],
    'beyer-op101-104': [24, 6, 1, 3, 2],
    'beyer-op101-105': [37, 11, 2, 5, 4],
    'beyer-op101-106': [12, 1, 1, 3, 0],
    'beyer-op101-107': [16, 7, 1, 6, 0],
    'beyer-op101-108': [23, 5, 1, 18, 22],
    'beyer-op101-109': [20, 13, 5, 18, 9],
    'turk-handstuecke-1-01': [0, 0, 1, 0, 0],
    'turk-handstuecke-1-02': [3, 0, 1, 1, 0],
    'turk-handstuecke-1-03': [5, 0, 1, 0, 6],
    'turk-handstuecke-1-04': [0, 0, 1, 0, 0],
    'turk-handstuecke-1-05': [5, 0, 1, 1, 0],
    'turk-handstuecke-1-06': [0, 0, 1, 0, 0],
    'turk-handstuecke-1-07': [14, 0, 1, 1, 0],
    'turk-handstuecke-1-08': [2, 0, 1, 0, 0],
    'turk-handstuecke-1-09': [0, 0, 1, 2, 0],
    'turk-handstuecke-1-10': [7, 0, 1, 1, 0],
    'turk-handstuecke-1-11': [2, 0, 1, 2, 0],
    'turk-handstuecke-1-12': [2, 0, 1, 1, 0],
    'turk-handstuecke-1-13': [0, 0, 1, 1, 0],
    'turk-handstuecke-1-14': [2, 0, 3, 3, 0],
    'turk-handstuecke-1-15': [0, 0, 1, 1, 0],
    'turk-handstuecke-1-16': [0, 0, 1, 0, 0],
    'turk-handstuecke-1-17': [0, 0, 3, 2, 0],
    'turk-handstuecke-1-18': [9, 0, 5, 6, 2],
    'turk-handstuecke-1-19': [0, 0, 1, 2, 0],
    'turk-handstuecke-1-20': [0, 0, 1, 0, 0],
    'turk-handstuecke-1-21': [9, 0, 1, 0, 2],
    'turk-handstuecke-1-22': [5, 0, 1, 4, 0],
    'turk-handstuecke-1-23': [2, 0, 1, 0, 0],
    'turk-handstuecke-1-24': [0, 0, 1, 3, 0],
    'turk-handstuecke-1-25': [4, 0, 1, 0, 10],
    'turk-handstuecke-1-26': [18, 0, 1, 0, 0],
    'turk-handstuecke-1-27': [0, 0, 1, 2, 0],
    'turk-handstuecke-1-28': [3, 0, 1, 5, 0],
    'turk-handstuecke-1-29': [9, 0, 5, 5, 2],
    'turk-handstuecke-1-30': [8, 0, 1, 2, 0],
    'turk-handstuecke-1-31': [6, 0, 2, 0, 0],
    'turk-handstuecke-1-32': [4, 0, 1, 2, 28],
    'turk-handstuecke-1-33': [7, 0, 5, 3, 0],
    'turk-handstuecke-1-34': [1, 0, 1, 4, 24],
    'turk-handstuecke-1-35': [2, 0, 1, 1, 0],
    'turk-handstuecke-1-36': [8, 0, 3, 2, 0],
    'turk-handstuecke-1-37': [15, 0, 2, 3, 0],
    'turk-handstuecke-1-38': [3, 0, 1, 13, 85],
    'turk-handstuecke-1-39': [3, 0, 6, 10, 8],
    'turk-handstuecke-1-40': [7, 0, 3, 0, 0],
    'turk-handstuecke-1-41': [2, 0, 1, 4, 4],
    'turk-handstuecke-1-42': [3, 0, 1, 2, 28],
    'turk-handstuecke-1-43': [3, 0, 1, 1, 0],
    'turk-handstuecke-1-44': [18, 0, 1, 0, 0],
    'turk-handstuecke-1-45': [9, 0, 0, 5, 9],
    'turk-handstuecke-1-46': [4, 0, 1, 6, 0],
    'turk-handstuecke-1-47': [7, 0, 5, 6, 8],
    'turk-handstuecke-1-48': [5, 0, 1, 5, 0],
    'turk-handstuecke-1-49': [1, 0, 1, 0, 13],
    'turk-handstuecke-1-50': [18, 0, 5, 5, 8],
    'turk-handstuecke-1-51': [7, 0, 0, 2, 21],
    'turk-handstuecke-1-52': [16, 0, 6, 2, 55],
    'turk-handstuecke-1-53': [16, 0, 1, 17, 0],
    'turk-handstuecke-1-54': [1, 0, 1, 2, 0],
    'turk-handstuecke-1-55': [15, 0, 4, 7, 0],
    'turk-handstuecke-1-56': [0, 0, 3, 4, 34],
    'turk-handstuecke-1-57': [25, 2, 5, 10, 11],
    'turk-handstuecke-1-58': [2, 0, 0, 4, 19],
    'turk-handstuecke-1-59': [13, 0, 3, 6, 2],
    'turk-handstuecke-1-60': [0, 0, 1, 2, 19],
    'turk-handstuecke-2-01': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-02': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-03': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-04': [2, 0, 1, 0, 0],
    'turk-handstuecke-2-05': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-06': [4, 0, 1, 2, 0],
    'turk-handstuecke-2-07': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-08': [5, 0, 1, 0, 0],
    'turk-handstuecke-2-09': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-10': [0, 0, 1, 0, 16],
    'turk-handstuecke-2-11': [2, 0, 1, 0, 0],
    'turk-handstuecke-2-12': [1, 0, 1, 0, 0],
    'turk-handstuecke-2-13': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-14': [3, 0, 1, 2, 0],
    'turk-handstuecke-2-15': [0, 0, 1, 0, 0],
    'turk-handstuecke-2-16': [12, 0, 3, 2, 0],
    'turk-handstuecke-2-17': [0, 0, 1, 0, 20],
    'turk-handstuecke-2-18': [4, 0, 1, 0, 2],
    'turk-handstuecke-2-19': [4, 0, 1, 4, 0],
    'turk-handstuecke-2-20': [9, 0, 1, 0, 0],
    'turk-handstuecke-2-21': [0, 0, 1, 3, 0],
    'turk-handstuecke-2-22': [2, 0, 4, 0, 0],
    'turk-handstuecke-2-23': [4, 0, 0, 0, 4],
    'turk-handstuecke-2-24': [10, 0, 1, 6, 12],
    'turk-handstuecke-2-25': [5, 0, 1, 2, 0],
    'turk-handstuecke-2-26': [0, 0, 4, 8, 64],
    'turk-handstuecke-2-27': [7, 0, 2, 2, 0],
    'turk-handstuecke-2-28': [27, 0, 1, 12, 25],
    'turk-handstuecke-2-29': [15, 0, 3, 3, 3],
    'turk-handstuecke-2-30': [0, 0, 1, 6, 12],
    'turk-handstuecke-2-31': [4, 0, 3, 4, 0],
    'turk-handstuecke-2-32': [3, 0, 1, 2, 23],
    'turk-handstuecke-2-33': [6, 0, 1, 2, 8],
    'turk-handstuecke-2-34': [0, 0, 1, 8, 0],
    'turk-handstuecke-2-35': [8, 0, 2, 7, 0],
    'turk-handstuecke-2-36': [1, 0, 1, 2, 19],
    'turk-handstuecke-2-37': [17, 0, 6, 8, 15],
    'turk-handstuecke-2-38': [10, 0, 2, 1, 4],
    'turk-handstuecke-2-39': [4, 0, 1, 0, 0],
    'turk-handstuecke-2-40': [7, 0, 3, 4, 24],
    'turk-handstuecke-2-41': [5, 0, 2, 11, 0],
    'turk-handstuecke-2-42': [0, 0, 1, 4, 0],
    'turk-handstuecke-2-43': [10, 0, 1, 0, 0],
    'turk-handstuecke-2-44': [6, 0, 2, 8, 41],
    'turk-handstuecke-2-45': [7, 0, 6, 1, 4],
    'turk-handstuecke-2-46': [0, 0, 1, 16, 0],
    'turk-handstuecke-2-47': [0, 0, 1, 4, 4],
    'turk-handstuecke-2-48': [6, 0, 1, 0, 2],
    'turk-handstuecke-2-49': [0, 0, 1, 0, 34],
    'turk-handstuecke-2-50': [27, 0, 10, 7, 21],
    'turk-handstuecke-2-51': [1, 0, 10, 15, 147],
    'turk-handstuecke-2-52': [17, 0, 2, 8, 3],
    'turk-handstuecke-2-53': [6, 0, 2, 4, 26],
    'turk-handstuecke-2-54': [28, 0, 5, 5, 24],
    'turk-handstuecke-2-55': [0, 0, 7, 0, 62],
    'turk-handstuecke-2-56': [20, 1, 2, 15, 24],
    'turk-handstuecke-2-57': [0, 0, 1, 8, 44],
    'turk-handstuecke-2-58': [14, 0, 7, 0, 9],
    'turk-handstuecke-2-59': [2, 0, 1, 4, 5],
    'turk-handstuecke-2-60': [0, 0, 5, 0, 19],
    'czerny-op840-01': [26, 2, 6, 10, 87],
    'czerny-op840-02': [34, 0, 3, 10, 82],
    'czerny-op840-03': [46, 0, 3, 7, 18],
    'czerny-op840-04': [44, 4, 5, 12, 73],
    'czerny-op840-05': [56, 1, 7, 8, 38],
    'czerny-op840-06': [38, 6, 7, 9, 10],
    'czerny-op840-07': [56, 5, 6, 6, 54],
    'czerny-op840-08': [8, 3, 3, 7, 171],
    'czerny-op840-09': [26, 0, 5, 8, 144],
    'czerny-op840-10': [32, 3, 4, 8, 93],
    'czerny-op840-11': [49, 6, 4, 8, 72],
    'czerny-op840-12': [35, 0, 2, 5, 45],
    'czerny-op840-13': [24, 0, 4, 6, 2],
    'czerny-op840-14': [53, 4, 3, 6, 40],
    'czerny-op840-15': [15, 0, 5, 9, 168],
    'czerny-op840-16': [46, 1, 3, 8, 141],
    'czerny-op840-17': [32, 0, 5, 6, 88],
    'czerny-op840-18': [30, 2, 4, 10, 65],
    'czerny-op840-19': [23, 4, 3, 7, 6],
    'czerny-op840-20': [23, 6, 3, 11, 211],
    'czerny-op840-21': [52, 6, 4, 11, 36],
    'czerny-op840-22': [40, 3, 5, 9, 42],
    'czerny-op840-23': [50, 3, 3, 12, 59],
    'czerny-op840-24': [21, 0, 2, 6, 26],
    'czerny-op840-25': [40, 1, 5, 9, 105],
    'czerny-op840-26': [7, 2, 1, 6, 81],
    'czerny-op840-27': [21, 2, 3, 9, 24],
    'czerny-op840-28': [25, 1, 5, 6, 16],
    'czerny-op840-29': [74, 0, 3, 8, 54],
    'czerny-op840-30': [38, 1, 5, 8, 18],
    'czerny-op840-31': [57, 9, 4, 10, 49],
    'czerny-op840-32': [38, 3, 4, 8, 64],
    'czerny-op840-33': [37, 5, 2, 12, 124],
    'czerny-op840-34': [47, 2, 3, 9, 70],
    'czerny-op840-35': [42, 3, 4, 6, 18],
    'czerny-op840-36': [40, 0, 2, 6, 62],
    'czerny-op840-37': [22, 0, 6, 11, 162],
    'czerny-op840-38': [18, 0, 3, 8, 445],
    'czerny-op840-39': [32, 0, 6, 10, 37],
    'czerny-op840-40': [34, 0, 5, 7, 4],
    'czerny-op840-41': [43, 3, 3, 6, 181],
    'czerny-op840-42': [20, 0, 7, 7, 44],
    'czerny-op840-43': [24, 2, 3, 7, 12],
    'czerny-op840-44': [20, 0, 4, 8, 2],
    'czerny-op840-45': [31, 7, 5, 11, 9],
    'czerny-op840-46': [35, 3, 6, 14, 47],
    'czerny-op840-47': [18, 0, 6, 7, 115],
    'czerny-op840-48': [23, 4, 7, 9, 79],
    'czerny-op840-49': [8, 0, 5, 13, 36],
    'czerny-op840-50': [1, 0, 2, 6, 79],
    'czerny-op792-01': [19, 4, 3, 3, 7],
    'czerny-op792-02': [32, 3, 3, 5, 0],
    'czerny-op792-03': [40, 0, 3, 3, 26],
    'czerny-op792-04': [3, 0, 3, 3, 124],
    'czerny-op792-05': [1, 0, 2, 3, 144],
    'czerny-op792-06': [25, 5, 6, 5, 0],
    'czerny-op792-07': [36, 4, 4, 6, 16],
    'czerny-op792-08': [16, 3, 4, 4, 154],
    'czerny-op792-09': [13, 3, 3, 1, 2],
    'czerny-op792-10': [5, 0, 1, 5, 99],
    'czerny-op792-11': [14, 4, 3, 3, 13],
    'czerny-op792-12': [0, 0, 3, 4, 0],
    'czerny-op792-13': [14, 0, 3, 4, 4],
    'czerny-op792-14': [26, 0, 2, 4, 40],
    'czerny-op792-15': [7, 2, 4, 5, 10],
    'czerny-op792-16': [32, 0, 5, 5, 28],
    'czerny-op792-17': [7, 0, 2, 3, 23],
    'czerny-op792-18': [22, 2, 2, 4, 13],
    'czerny-op792-19': [28, 0, 1, 10, 20],
    'czerny-op792-20': [37, 6, 9, 4, 17],
    'czerny-op792-21': [20, 2, 5, 7, 51],
    'czerny-op792-22': [49, 2, 6, 6, 50],
    'czerny-op792-23': [0, 0, 2, 3, 0],
    'czerny-op792-24': [24, 1, 3, 5, 0],
    'czerny-op792-25': [7, 0, 5, 4, 0],
    'czerny-op792-26': [2, 0, 8, 5, 8],
    'czerny-op792-27': [17, 0, 3, 4, 3],
    'czerny-op792-28': [44, 0, 3, 2, 17],
    'czerny-op792-29': [9, 0, 1, 2, 0],
    'czerny-op792-30': [8, 0, 3, 4, 16],
    'czerny-op792-31': [17, 4, 3, 3, 15],
    'czerny-op792-32': [8, 0, 5, 3, 4],
    'czerny-op792-33': [21, 0, 2, 2, 92],
    'czerny-op792-34': [1, 1, 3, 5, 14],
    'czerny-op792-35': [59, 0, 4, 6, 0],
    'czerny-op792-36': [9, 0, 1, 3, 33],
    'fuchs-op47-01': [44, 12, 0, 3, 8],
    'fuchs-op47-02': [1, 2, 0, 1, 3],
    'fuchs-op47-03': [9, 11, 2, 3, 0],
    'fuchs-op47-04': [36, 16, 2, 2, 0],
    'fuchs-op47-05': [26, 0, 2, 2, 2],
    'fuchs-op47-06': [27, 7, 1, 3, 4],
    'fuchs-op47-07': [27, 3, 3, 3, 0],
    'fuchs-op47-08': [43, 12, 4, 4, 62],
    'fuchs-op47-09': [11, 10, 5, 8, 75],
    'fuchs-op47-10': [21, 6, 3, 1, 2],
    'fuchs-op47-11': [67, 10, 1, 5, 0],
    'fuchs-op47-12': [25, 3, 1, 5, 105],
    'fuchs-op47-13': [38, 6, 4, 4, 2],
    'fuchs-op47-14': [14, 3, 1, 5, 200],
    'fuchs-op47-15': [35, 0, 1, 8, 246],
    'fuchs-op47-16': [36, 6, 2, 2, 0],
    'fuchs-op47-17': [34, 7, 4, 6, 104],
    'fuchs-op47-18': [41, 12, 2, 6, 0],
    'fuchs-op47-19': [63, 4, 3, 5, 0],
    'fuchs-op47-20': [60, 5, 1, 7, 141],
    'fuchs-op47-21': [39, 23, 2, 4, 0],
    'fuchs-op47-22': [4, 0, 3, 10, 334],
    'fuchs-op47-23': [79, 8, 3, 6, 146],
    'fuchs-op47-24': [76, 2, 3, 10, 282],
    'vogt-op133-01': [28, 3, 3, 7, 59],
    'vogt-op133-02': [30, 10, 2, 15, 3],
    'vogt-op133-03': [31, 8, 10, 11, 55],
    'vogt-op133-04': [66, 1, 0, 11, 24],
    'vogt-op133-05': [26, 13, 5, 5, 0],
    'vogt-op133-06': [31, 8, 3, 9, 28],
    'vogt-op133-07': [13, 8, 5, 7, 56],
    'vogt-op133-08': [43, 17, 3, 11, 0],
    'vogt-op133-09': [68, 16, 5, 7, 20],
    'vogt-op133-10': [47, 14, 1, 11, 17],
    'vogt-op133-11': [27, 18, 8, 7, 32],
    'vogt-op133-12': [47, 11, 6, 16, 37],
    'vogt-op133-13': [57, 16, 9, 16, 37],
    'vogt-op133-14': [43, 14, 4, 8, 4],
    'vogt-op133-15': [70, 17, 3, 6, 7],
    'schumann-op15-01': [12, 3, 4, 3, 3],
    'schumann-op15-02': [73, 12, 4, 9, 112],
    'schumann-op15-03': [25, 1, 0, 0, 187],
    'schumann-op15-04': [10, 2, 4, 8, 9],
    'schumann-op15-05': [31, 13, 6, 2, 19],
    'schumann-op15-06': [8, 3, 0, 5, 229],
    'schumann-op15-07': [40, 7, 5, 3, 9],
    'schumann-op15-08': [29, 4, 3, 3, 28],
    'schumann-op15-09': [4, 0, 0, 3, 60],
    'schumann-op15-10': [53, 8, 13, 1, 39],
    'schumann-op15-12': [43, 6, 3, 4, 11],
    'heller-op119-01': [24, 3, 7, 14, 183],
    'heller-op119-02': [19, 0, 2, 6, 10],
    'heller-op119-03': [24, 2, 2, 2, 98],
    'heller-op119-04': [19, 1, 6, 7, 80],
    'heller-op119-05': [16, 6, 2, 8, 90],
    'heller-op119-06': [34, 2, 5, 13, 27],
    'heller-op119-07': [51, 8, 8, 12, 98],
    'heller-op119-08': [28, 1, 9, 16, 74],
    'heller-op119-09': [10, 2, 0, 7, 22],
    'heller-op119-10': [18, 6, 6, 18, 202],
    'heller-op119-11': [31, 6, 6, 9, 60],
    'heller-op119-12': [47, 3, 12, 13, 76],
    'heller-op119-14': [70, 1, 15, 50, 231],
    'heller-op119-15': [11, 1, 1, 8, 6],
    'heller-op119-17': [16, 13, 12, 11, 61],
    'heller-op119-18': [37, 0, 3, 10, 346],
    'heller-op119-19': [29, 2, 9, 7, 37],
    'heller-op119-20': [55, 1, 1, 5, 79],
    'heller-op119-21': [52, 0, 2, 3, 26],
    'heller-op119-22': [63, 4, 7, 8, 13],
    'heller-op119-23': [33, 0, 6, 16, 326],
    'heller-op119-24': [31, 1, 11, 9, 106],
    'heller-op119-25': [33, 1, 1, 2, 108],
    'heller-op119-26': [29, 0, 2, 9, 37],
    'heller-op119-27': [48, 5, 2, 17, 124],
    'heller-op119-28': [35, 3, 7, 10, 26],
    'heller-op119-29': [39, 8, 4, 7, 44],
    'heller-op119-30': [28, 5, 9, 11, 199],
    'heller-op119-31': [63, 4, 11, 12, 167],
    'heller-op119-32': [51, 14, 10, 35, 231],
    'hummel-op52-01': [0, 0, 0, 0, 0],
    'hummel-op52-02': [131, 8, 6, 15, 113],
    'hummel-op52-03': [49, 8, 6, 13, 32],
    'hummel-op52-04': [16, 4, 4, 4, 6],
    'hummel-op52-05': [4, 0, 0, 3, 18],
    'hummel-op52-06': [98, 7, 9, 29, 265],
    'gade-op36-01': [61, 23, 2, 9, 120],
    'gade-op36-02': [95, 11, 1, 13, 305],
    'gade-op36-03': [109, 6, 0, 13, 234],
    'gade-op36-04': [63, 31, 9, 6, 142],
    'gade-op36-05': [90, 27, 3, 17, 123],
    'enckhausen-op76-01': [0, 8, 1, 11, 0],
    'enckhausen-op76-01-part2': [12, 2, 1, 2, 1],
    'enckhausen-op76-01-part3': [99, 4, 10, 15, 18],
    'enckhausen-op76-02': [94, 24, 5, 19, 3],
    'enckhausen-op76-02-part2': [68, 9, 4, 9, 3],
    'enckhausen-op76-02-part3': [133, 21, 15, 18, 40],
    'hiller-op79-01': [150, 12, 14, 9, 41],
    'hiller-op79-02': [133, 16, 11, 18, 4],
    'hiller-op79-03': [76, 9, 7, 20, 418],
    'hiller-op79-04': [68, 39, 18, 11, 67],
    'hiller-op79-05': [98, 2, 9, 10, 222],
    'hiller-op79-06': [227, 47, 16, 17, 191],
    'hiller-op79-07': [92, 50, 6, 10, 80],
    'hiller-op79-08': [30, 9, 5, 7, 11],
    'mendelssohn-op72-01': [48, 0, 6, 12, 85],
    'mendelssohn-op72-02': [39, 1, 8, 9, 1],
    'mendelssohn-op72-03': [21, 0, 5, 6, 197],
    'mendelssohn-op72-04': [58, 1, 10, 11, 44],
    'mendelssohn-op72-05': [111, 1, 12, 21, 616],
    'mendelssohn-op72-06': [26, 0, 18, 15, 404],
    'amani-op15-01': [3, 0, 6, 4, 0],
    'amani-op15-02': [72, 2, 7, 11, 0],
    'amani-op15-03': [0, 0, 5, 22, 9],
    'amani-op15-04': [8, 0, 9, 14, 0],
    'amani-op15-05': [42, 1, 7, 38, 186],
    'amani-op15-06': [11, 3, 6, 11, 32],
    'amani-op15-07': [37, 8, 3, 20, 141],
    'amani-op15-08': [1, 15, 3, 27, 8],
    'amani-op15-09': [33, 14, 4, 7, 0],
    'amani-op15-10': [48, 0, 4, 17, 32],
    'amani-op15-11': [56, 4, 7, 15, 0],
    'amani-op15-12': [122, 6, 4, 13, 132],
    'huber-jugendalbum-01': [18, 17, 1, 5, 118],
    'huber-jugendalbum-02': [44, 27, 3, 12, 268],
    'huber-jugendalbum-03': [33, 14, 3, 7, 76],
    'huber-jugendalbum-04': [47, 17, 14, 24, 446],
    'huber-jugendalbum-05': [27, 7, 8, 10, 99],
    'huber-jugendalbum-06': [37, 11, 4, 8, 51],
    'huber-jugendalbum-07': [21, 20, 6, 8, 303],
    'huber-jugendalbum-08': [19, 19, 5, 11, 461],
    'huber-jugendalbum-09': [74, 17, 8, 14, 207],
    'huber-jugendalbum-10': [67, 36, 8, 28, 440],
    'huber-jugendalbum-11': [31, 27, 3, 6, 26],
    'huber-jugendalbum-12': [53, 27, 4, 6, 223],
    'huber-jugendalbum-13': [48, 24, 3, 6, 59],
    'huber-jugendalbum-14': [70, 12, 12, 11, 227],
    'huber-jugendalbum-15': [58, 9, 2, 5, 135],
    'huber-jugendalbum-16': [45, 18, 6, 10, 362],
    'czerny-op821-01': [0, 0, 2, 2, 1],
    'czerny-op821-02': [7, 1, 1, 1, 21],
    'czerny-op821-03': [26, 3, 1, 2, 11],
    'czerny-op821-04': [3, 0, 3, 2, 43],
    'czerny-op821-05': [10, 2, 1, 2, 12],
    'czerny-op821-06': [11, 1, 1, 1, 12],
    'czerny-op821-07': [8, 0, 2, 2, 3],
    'czerny-op821-08': [0, 0, 1, 1, 6],
    'czerny-op821-09': [6, 0, 2, 2, 6],
    'czerny-op821-10': [15, 1, 1, 1, 1],
    'czerny-op821-100': [0, 1, 3, 3, 17],
    'czerny-op821-101': [4, 0, 1, 0, 41],
    'czerny-op821-102': [16, 0, 1, 1, 10],
    'czerny-op821-103': [8, 0, 1, 2, 152],
    'czerny-op821-104': [1, 0, 3, 1, 128],
    'czerny-op821-105': [0, 0, 2, 1, 53],
    'czerny-op821-106': [18, 0, 1, 1, 0],
    'czerny-op821-107': [4, 0, 2, 2, 0],
    'czerny-op821-108': [4, 0, 1, 1, 11],
    'czerny-op821-109': [0, 0, 1, 1, 0],
    'czerny-op821-11': [9, 0, 1, 1, 0],
    'czerny-op821-110': [0, 0, 1, 1, 0],
    'czerny-op821-111': [2, 0, 2, 2, 48],
    'czerny-op821-113': [0, 0, 1, 1, 0],
    'czerny-op821-114': [0, 0, 3, 2, 54],
    'czerny-op821-115': [0, 0, 2, 1, 6],
    'czerny-op821-116': [0, 0, 1, 1, 0],
    'czerny-op821-117': [0, 0, 1, 1, 0],
    'czerny-op821-118': [0, 0, 1, 1, 31],
    'czerny-op821-119': [0, 0, 2, 0, 46],
    'czerny-op821-12': [7, 0, 2, 2, 14],
    'czerny-op821-120': [0, 0, 1, 1, 0],
    'czerny-op821-121': [17, 0, 2, 1, 4],
    'czerny-op821-122': [7, 0, 1, 1, 20],
    'czerny-op821-124': [29, 0, 1, 1, 28],
    'czerny-op821-125': [0, 0, 1, 1, 0],
    'czerny-op821-126': [0, 0, 1, 1, 0],
    'czerny-op821-127': [6, 0, 4, 2, 0],
    'czerny-op821-128': [0, 0, 1, 1, 4],
    'czerny-op821-129': [18, 0, 1, 1, 232],
    'czerny-op821-13': [0, 0, 1, 0, 12],
    'czerny-op821-130': [0, 0, 1, 0, 0],
    'czerny-op821-131': [41, 1, 2, 3, 24],
    'czerny-op821-133': [29, 0, 1, 1, 113],
    'czerny-op821-134': [0, 0, 1, 1, 0],
    'czerny-op821-135': [22, 0, 2, 2, 23],
    'czerny-op821-136': [2, 0, 3, 2, 37],
    'czerny-op821-137': [32, 0, 1, 1, 49],
    'czerny-op821-138': [4, 0, 1, 1, 0],
    'czerny-op821-139': [22, 0, 1, 1, 25],
    'czerny-op821-14': [17, 0, 2, 1, 91],
    'czerny-op821-140': [13, 0, 2, 2, 38],
    'czerny-op821-141': [4, 0, 1, 2, 15],
    'czerny-op821-142': [1, 0, 1, 2, 5],
    'czerny-op821-143': [40, 0, 2, 0, 89],
    'czerny-op821-144': [4, 0, 1, 1, 0],
    'czerny-op821-145': [10, 0, 1, 1, 0],
    'czerny-op821-146': [0, 0, 1, 2, 0],
    'czerny-op821-147': [3, 0, 2, 1, 0],
    'czerny-op821-148': [0, 0, 1, 1, 72],
    'czerny-op821-149': [0, 0, 1, 1, 0],
    'czerny-op821-15': [0, 0, 2, 2, 0],
    'czerny-op821-150': [18, 0, 1, 0, 38],
    'czerny-op821-151': [2, 0, 1, 1, 0],
    'czerny-op821-152': [0, 0, 4, 3, 10],
    'czerny-op821-153': [0, 0, 2, 1, 0],
    'czerny-op821-154': [5, 0, 2, 2, 0],
    'czerny-op821-156': [6, 0, 1, 44, 0],
    'czerny-op821-157': [6, 1, 1, 1, 8],
    'czerny-op821-158': [2, 0, 1, 1, 0],
    'czerny-op821-159': [0, 0, 1, 1, 0],
    'czerny-op821-16': [0, 0, 1, 1, 32],
    'czerny-op821-160': [0, 0, 1, 1, 0],
    'czerny-op821-17': [0, 0, 1, 1, 5],
    'czerny-op821-18': [5, 0, 2, 2, 37],
    'czerny-op821-19': [6, 0, 2, 1, 100],
    'czerny-op821-20': [9, 1, 3, 3, 0],
    'czerny-op821-21': [7, 0, 2, 1, 8],
    'czerny-op821-22': [0, 0, 1, 1, 0],
    'czerny-op821-23': [0, 0, 2, 2, 18],
    'czerny-op821-24': [3, 1, 2, 4, 5],
    'czerny-op821-25': [3, 0, 2, 1, 1],
    'czerny-op821-26': [2, 2, 2, 1, 0],
    'czerny-op821-27': [29, 0, 1, 1, 67],
    'czerny-op821-28': [3, 0, 2, 1, 0],
    'czerny-op821-29': [14, 0, 2, 1, 9],
    'czerny-op821-30': [1, 0, 1, 1, 13],
    'czerny-op821-31': [0, 0, 1, 1, 0],
    'czerny-op821-32': [4, 1, 2, 1, 0],
    'czerny-op821-33': [0, 0, 1, 1, 0],
    'czerny-op821-34': [0, 2, 1, 1, 0],
    'czerny-op821-35': [1, 0, 1, 1, 0],
    'czerny-op821-36': [6, 0, 2, 1, 4],
    'czerny-op821-37': [0, 0, 3, 2, 14],
    'czerny-op821-38': [9, 0, 3, 2, 10],
    'czerny-op821-39': [6, 1, 2, 2, 44],
    'czerny-op821-40': [1, 0, 1, 2, 0],
    'czerny-op821-41': [32, 0, 2, 2, 119],
    'czerny-op821-42': [2, 9, 3, 2, 0],
    'czerny-op821-44': [0, 0, 1, 1, 0],
    'czerny-op821-45': [22, 0, 2, 1, 0],
    'czerny-op821-46': [0, 0, 2, 2, 0],
    'czerny-op821-47': [0, 0, 2, 2, 0],
    'czerny-op821-48': [12, 0, 2, 3, 24],
    'czerny-op821-49': [9, 0, 1, 1, 2],
    'czerny-op821-50': [27, 0, 5, 3, 115],
    'czerny-op821-51': [4, 1, 3, 3, 1],
    'czerny-op821-52': [0, 0, 1, 1, 6],
    'czerny-op821-53': [11, 2, 2, 3, 0],
    'czerny-op821-54': [4, 0, 1, 1, 0],
    'czerny-op821-55': [12, 0, 1, 1, 0],
    'czerny-op821-56': [0, 0, 2, 1, 32],
    'czerny-op821-57': [3, 0, 1, 1, 0],
    'czerny-op821-58': [4, 2, 1, 2, 15],
    'czerny-op821-59': [0, 0, 2, 2, 0],
    'czerny-op821-61': [4, 0, 3, 2, 8],
    'czerny-op821-62': [13, 0, 2, 2, 81],
    'czerny-op821-63': [3, 0, 1, 2, 45],
    'czerny-op821-64': [8, 2, 3, 3, 0],
    'czerny-op821-65': [16, 0, 2, 2, 44],
    'czerny-op821-66': [0, 0, 1, 2, 0],
    'czerny-op821-67': [2, 0, 4, 2, 0],
    'czerny-op821-68': [0, 0, 4, 2, 0],
    'czerny-op821-69': [0, 0, 1, 1, 0],
    'czerny-op821-70': [0, 0, 1, 1, 0],
    'czerny-op821-71': [1, 0, 2, 1, 72],
    'czerny-op821-72': [1, 0, 2, 2, 0],
    'czerny-op821-73': [9, 0, 3, 2, 0],
    'czerny-op821-74': [4, 0, 1, 1, 21],
    'czerny-op821-75': [34, 0, 3, 1, 95],
    'czerny-op821-76': [10, 0, 1, 1, 57],
    'czerny-op821-77': [0, 0, 1, 1, 0],
    'czerny-op821-78': [7, 0, 1, 1, 51],
    'czerny-op821-79': [0, 0, 2, 2, 32],
    'czerny-op821-80': [0, 0, 3, 1, 10],
    'czerny-op821-81': [10, 0, 1, 1, 12],
    'czerny-op821-82': [2, 0, 4, 3, 0],
    'czerny-op821-84': [2, 0, 1, 1, 1],
    'czerny-op821-85': [2, 0, 6, 4, 18],
    'czerny-op821-86': [2, 0, 3, 2, 0],
    'czerny-op821-87': [3, 0, 2, 2, 2],
    'czerny-op821-88': [2, 0, 5, 4, 0],
    'czerny-op821-89': [0, 0, 3, 2, 32],
    'czerny-op821-90': [3, 0, 1, 1, 0],
    'czerny-op821-91': [4, 0, 1, 0, 1],
    'czerny-op821-92': [9, 0, 1, 1, 0],
    'czerny-op821-93': [19, 0, 2, 0, 27],
    'czerny-op821-94': [0, 0, 1, 1, 235],
    'czerny-op821-95': [7, 0, 3, 0, 12],
    'czerny-op821-96': [0, 0, 2, 2, 0],
    'czerny-op821-97': [2, 0, 3, 0, 6],
    'czerny-op821-98': [0, 0, 4, 3, 0],
    'czerny-op821-99': [6, 0, 3, 1, 0],
    'czerny-op599-01': [0, 0, 0, 0, 0],
    'czerny-op599-02': [0, 0, 0, 0, 0],
    'czerny-op599-03': [0, 0, 0, 0, 0],
    'czerny-op599-04': [0, 0, 0, 0, 0],
    'czerny-op599-05': [0, 0, 0, 0, 0],
    'czerny-op599-06': [0, 0, 0, 0, 0],
    'czerny-op599-07': [0, 0, 0, 0, 0],
    'czerny-op599-08': [0, 0, 0, 0, 0],
    'czerny-op599-09': [0, 0, 0, 0, 0],
    'czerny-op599-10': [0, 0, 0, 0, 0],
    'czerny-op599-11': [2, 0, 0, 0, 0],
    'czerny-op599-12': [11, 0, 0, 0, 12],
    'czerny-op599-13': [21, 0, 0, 0, 36],
    'czerny-op599-14': [6, 0, 0, 0, 52],
    'czerny-op599-15': [0, 0, 0, 0, 38],
    'czerny-op599-16': [22, 0, 0, 0, 118],
    'czerny-op599-17': [10, 0, 0, 0, 44],
    'czerny-op599-18': [0, 0, 0, 0, 70],
    'czerny-op599-19': [8, 0, 0, 0, 8],
    'czerny-op599-20': [8, 0, 0, 0, 0],
    'czerny-op599-21': [14, 0, 0, 0, 177],
    'czerny-op599-22': [9, 0, 0, 0, 140],
    'czerny-op599-23': [8, 0, 1, 0, 3],
    'czerny-op599-24': [14, 0, 0, 0, 63],
    'czerny-op599-25': [8, 0, 0, 0, 90],
    'czerny-op599-26': [10, 0, 0, 0, 95],
    'czerny-op599-27': [6, 0, 0, 0, 114],
    'czerny-op599-28': [7, 0, 0, 0, 38],
    'czerny-op599-29': [20, 0, 1, 0, 19],
    'czerny-op599-30': [38, 0, 0, 0, 12],
    'czerny-op599-31': [5, 0, 0, 1, 53],
    'czerny-op599-32': [1, 0, 1, 1, 100],
    'czerny-op599-33': [15, 0, 0, 1, 101],
    'czerny-op599-34': [50, 0, 0, 1, 33],
    'czerny-op599-35': [0, 0, 0, 3, 203],
    'czerny-op599-36': [29, 0, 0, 1, 0],
    'czerny-op599-37': [39, 0, 0, 0, 75],
    'czerny-op599-38': [15, 0, 1, 0, 172],
    'czerny-op599-39': [4, 0, 0, 1, 28],
    'czerny-op599-40': [10, 0, 1, 1, 42],
    'czerny-op599-41': [9, 0, 0, 0, 22],
    'czerny-op599-42': [26, 0, 1, 1, 31],
    'czerny-op599-43': [14, 0, 1, 3, 148],
    'czerny-op599-44': [14, 0, 1, 2, 9],
    'czerny-op599-45': [15, 0, 1, 4, 111],
    'czerny-op599-46': [18, 0, 2, 3, 104],
    'czerny-op599-47': [23, 0, 2, 0, 41],
    'czerny-op599-48': [11, 1, 1, 2, 85],
    'czerny-op599-49': [8, 0, 1, 2, 36],
    'czerny-op599-50': [7, 0, 1, 1, 45],
    'czerny-op599-51': [31, 0, 1, 5, 97],
    'czerny-op599-52': [24, 0, 2, 1, 44],
    'czerny-op599-53': [4, 0, 1, 1, 84],
    'czerny-op599-54': [30, 0, 2, 2, 14],
    'czerny-op599-55': [18, 0, 2, 3, 47],
    'czerny-op599-56': [18, 0, 1, 2, 190],
    'czerny-op599-57': [7, 0, 3, 3, 170],
    'czerny-op599-58': [9, 0, 1, 2, 23],
    'czerny-op599-59': [4, 0, 1, 2, 45],
    'czerny-op599-60': [4, 0, 2, 2, 16],
    'czerny-op599-61': [13, 0, 1, 2, 56],
    'czerny-op599-62': [16, 0, 1, 2, 66],
    'czerny-op599-63': [10, 0, 1, 3, 46],
    'czerny-op599-64': [18, 0, 4, 4, 406],
    'czerny-op599-65': [0, 0, 2, 3, 64],
    'czerny-op599-66': [7, 0, 1, 1, 65],
    'czerny-op599-67': [12, 0, 2, 3, 78],
    'czerny-op599-68': [6, 0, 1, 0, 180],
    'czerny-op599-69': [19, 0, 1, 1, 65],
    'czerny-op599-70': [13, 0, 2, 7, 8],
    'czerny-op599-71': [32, 1, 2, 1, 2],
    'czerny-op599-72': [32, 0, 1, 1, 6],
    'czerny-op599-73': [17, 0, 4, 3, 11],
    'czerny-op599-74': [20, 0, 4, 3, 0],
    'czerny-op599-75': [41, 1, 2, 4, 72],
    'czerny-op599-76': [12, 0, 2, 2, 14],
    'czerny-op599-77': [16, 0, 2, 0, 64],
    'czerny-op599-78': [30, 1, 2, 3, 27],
    'czerny-op599-79': [17, 3, 2, 2, 83],
    'czerny-op599-80': [25, 0, 3, 7, 85],
    'czerny-op599-81': [16, 0, 3, 2, 30],
    'czerny-op599-82': [17, 0, 2, 3, 116],
    'czerny-op599-83': [6, 0, 2, 3, 243],
    'czerny-op599-84': [20, 0, 1, 3, 22],
    'czerny-op599-85': [55, 0, 3, 3, 0],
    'czerny-op599-86': [16, 6, 2, 2, 28],
    'czerny-op599-87': [11, 0, 2, 2, 180],
    'czerny-op599-88': [20, 0, 1, 2, 236],
    'czerny-op599-89': [2, 0, 2, 3, 67],
    'czerny-op599-90': [0, 0, 1, 3, 104],
    'czerny-op599-91': [13, 0, 2, 2, 38],
    'czerny-op599-92': [17, 0, 1, 1, 52],
    'czerny-op599-93': [6, 0, 2, 2, 0],
    'czerny-op599-94': [6, 0, 1, 3, 131],
    'czerny-op599-95': [14, 0, 1, 2, 116],
    'czerny-op599-96': [7, 0, 2, 3, 89],
    'czerny-op599-97': [13, 0, 1, 5, 134],
    'czerny-op599-98': [5, 0, 2, 4, 25],
    'czerny-op599-99': [9, 0, 1, 5, 49],
    'czerny-op599-100': [9, 0, 1, 5, 66],
    'kohler-op190-01': [0, 0, 0, 0, 0],
    'kohler-op190-02': [0, 0, 0, 0, 0],
    'kohler-op190-03': [0, 0, 0, 0, 0],
    'kohler-op190-04': [0, 0, 0, 0, 0],
    'kohler-op190-05': [0, 0, 0, 0, 0],
    'kohler-op190-06': [0, 0, 0, 0, 0],
    'kohler-op190-07': [0, 0, 0, 0, 0],
    'kohler-op190-08': [0, 0, 0, 0, 0],
    'kohler-op190-09': [0, 0, 0, 0, 0],
    'kohler-op190-10': [0, 0, 0, 0, 0],
    'kohler-op190-11': [0, 0, 0, 0, 0],
    'kohler-op190-12': [0, 0, 0, 0, 0],
    'kohler-op190-13': [0, 0, 0, 0, 0],
    'kohler-op190-14': [0, 0, 0, 0, 0],
    'kohler-op190-15': [0, 0, 0, 0, 0],
    'kohler-op190-16': [0, 0, 0, 0, 0],
    'kohler-op190-17': [1, 0, 0, 0, 16],
    'kohler-op190-18': [5, 0, 0, 0, 56],
    'kohler-op190-19': [0, 0, 0, 0, 0],
    'kohler-op190-20': [0, 0, 0, 0, 0],
    'kohler-op190-21': [0, 0, 0, 0, 0],
    'kohler-op190-22': [0, 0, 0, 0, 0],
    'kohler-op190-23': [0, 0, 0, 0, 0],
    'kohler-op190-24': [0, 0, 0, 0, 2],
    'kohler-op190-25': [3, 0, 0, 0, 12],
    'kohler-op190-26': [5, 0, 0, 0, 10],
    'kohler-op190-27': [0, 0, 0, 0, 4],
    'kohler-op190-28': [0, 0, 0, 0, 8],
    'kohler-op190-29': [4, 0, 0, 0, 4],
    'kohler-op190-30': [0, 0, 0, 0, 4],
    'kohler-op190-31': [1, 0, 0, 0, 3],
    'kohler-op190-32': [14, 0, 0, 0, 20],
    'kohler-op190-33': [0, 0, 0, 0, 1],
    'kohler-op190-34': [10, 0, 0, 0, 26],
    'kohler-op190-35': [22, 0, 0, 0, 67],
    'kohler-op190-36': [22, 0, 0, 0, 106],
    'duvernoy-op176-01': [24, 8, 8, 9, 0],
    'duvernoy-op176-02': [34, 0, 1, 0, 0],
    'duvernoy-op176-03': [62, 1, 1, 2, 0],
    'duvernoy-op176-04': [86, 13, 8, 5, 0],
    'duvernoy-op176-05': [31, 11, 2, 5, 0],
    'duvernoy-op176-06': [37, 0, 2, 0, 0],
    'duvernoy-op176-07': [63, 4, 10, 9, 1],
    'duvernoy-op176-08': [20, 2, 3, 3, 78],
    'duvernoy-op176-09': [39, 2, 9, 9, 0],
    'duvernoy-op176-10': [56, 0, 5, 4, 10],
    'duvernoy-op176-11': [0, 0, 3, 4, 0],
    'duvernoy-op176-12': [91, 1, 15, 4, 6],
    'duvernoy-op176-13': [39, 16, 1, 5, 0],
    'duvernoy-op176-14': [27, 11, 1, 8, 0],
    'duvernoy-op176-15': [52, 1, 1, 0, 0],
    'duvernoy-op176-16': [27, 1, 7, 2, 18],
    'duvernoy-op176-17': [34, 3, 5, 7, 217],
    'duvernoy-op176-18': [72, 9, 4, 6, 56],
    'duvernoy-op176-19': [57, 3, 2, 3, 0],
    'duvernoy-op176-20': [8, 0, 3, 3, 0],
    'duvernoy-op176-21': [22, 2, 3, 4, 24],
    'duvernoy-op176-22': [46, 1, 2, 3, 0],
    'duvernoy-op176-23': [21, 3, 2, 5, 1],
    'duvernoy-op176-24': [1, 0, 3, 5, 312],
    'duvernoy-op176-25': [5, 0, 6, 7, 433],
    'lemoine-op37-01': [1, 0, 2, 1, 0],
    'lemoine-op37-02': [1, 0, 2, 1, 0],
    'lemoine-op37-03': [23, 2, 7, 11, 32],
    'lemoine-op37-04': [4, 0, 2, 2, 37],
    'lemoine-op37-05': [0, 0, 5, 2, 7],
    'lemoine-op37-06': [33, 4, 3, 12, 60],
    'lemoine-op37-07': [24, 5, 6, 11, 42],
    'lemoine-op37-08': [0, 0, 2, 2, 0],
    'lemoine-op37-09': [26, 3, 5, 10, 257],
    'lemoine-op37-10': [32, 1, 6, 8, 49],
    'lemoine-op37-11': [40, 3, 6, 6, 111],
    'lemoine-op37-12': [50, 0, 4, 5, 94],
    'lemoine-op37-13': [100, 3, 5, 11, 201],
    'lemoine-op37-14': [1, 2, 8, 3, 26],
    'lemoine-op37-15': [10, 2, 4, 7, 85],
    'lemoine-op37-16': [12, 1, 5, 7, 78],
    'lemoine-op37-17': [40, 0, 1, 4, 52],
    'lemoine-op37-18': [32, 7, 7, 9, 3],
    'lemoine-op37-19': [45, 4, 7, 22, 68],
    'lemoine-op37-20': [1, 1, 7, 7, 97],
    'lemoine-op37-21': [22, 6, 8, 5, 13],
    'lemoine-op37-22': [4, 1, 8, 17, 178],
    'lemoine-op37-23': [38, 1, 7, 11, 109],
    'lemoine-op37-24': [50, 9, 7, 20, 134],
    'lemoine-op37-25': [57, 5, 6, 11, 188],
    'lemoine-op37-26': [42, 3, 9, 11, 83],
    'lemoine-op37-27': [59, 0, 2, 8, 107],
    'lemoine-op37-28': [11, 1, 13, 7, 903],
    'lemoine-op37-29': [15, 5, 3, 14, 255],
    'lemoine-op37-30': [28, 15, 3, 10, 9],
    'lemoine-op37-31': [7, 2, 6, 6, 70],
    'lemoine-op37-32': [28, 1, 3, 3, 32],
    'lemoine-op37-33': [39, 7, 5, 8, 0],
    'lemoine-op37-34': [50, 7, 6, 15, 107],
    'lemoine-op37-35': [6, 2, 2, 7, 282],
    'lemoine-op37-36': [21, 0, 4, 7, 188],
    'lemoine-op37-37': [34, 5, 22, 15, 254],
    'lemoine-op37-38': [46, 7, 7, 9, 147],
    'lemoine-op37-39': [19, 15, 5, 13, 34],
    'lemoine-op37-40': [39, 5, 3, 4, 29],
    'lemoine-op37-41': [59, 0, 10, 12, 69],
    'lemoine-op37-42': [49, 3, 3, 10, 83],
    'lemoine-op37-43': [51, 22, 6, 12, 42],
    'lemoine-op37-44': [6, 0, 6, 2, 44],
    'lemoine-op37-45': [81, 1, 16, 6, 97],
    'lemoine-op37-46': [12, 2, 1, 4, 4],
    'lemoine-op37-47': [43, 2, 10, 6, 29],
    'lemoine-op37-48': [34, 6, 5, 17, 115],
    'lemoine-op37-49': [3, 0, 8, 8, 447],
    'lemoine-op37-50': [28, 1, 3, 5, 94],
  };

  it('core_09.AC89 the tempo of every number moves as each of its words says: down at a rit., up at a più mosso, back at an a tempo', () => {
    const wrong = [...new Set(corpus.map((p) => p.book))].flatMap(readBook).flatMap(({ folder, chart }) => {
      const map = chart.tempoMap, first = map[0]!.bpm;
      return (chart.directions ?? []).filter((d) => d.kind === 'words' && d.startTick > 0).flatMap((d) => {
        const kind = wordKind(d.text ?? ''), before = bpmAt(map, d.startTick - 1), now = bpmAt(map, d.startTick);
        const reach = chart.bars[chart.bars.findIndex((b) => d.startTick < b.endTick) + 1]?.endTick ?? Infinity;
        const soon = [now, ...map.filter((t) => t.tick >= d.startTick && t.tick < reach).map((t) => t.bpm)];
        const moves = kind === 'slower' || kind === 'held' ? Math.min(...soon) < before || now < first
          : kind === 'faster' || kind === 'quicker' ? Math.max(...soon) > before
          : kind === 'back' || kind === 'first' ? now === first || now > before
          : kind !== 'tempo' || now !== before;
        return moves ? [] : [`${folder} ${d.startTick} ${d.text}`];
      });
    });
    expect(wrong).toEqual([]);
  });

  it('every number tagged marks-checked keeps the slurs, hairpins, words, loudness letters and marks its print has', () => {
    const tagged = [...new Set(corpus.map((p) => p.book))].flatMap(readBook).filter((p) => p.tags?.includes('marks-checked'));
    expect(Object.fromEntries(tagged.map((p) => [p.folder, signs(p.chart)]))).toEqual(SIGNS);
  });

  it.each([[68, 4, 0], [85, 2, 0], [73, 0, 2], [121, 0, 1], [156, 0, 15]])('Czerny Op. 821 No. %i keeps its %i slurs from hand to hand and %i pedal signs', (number, slurs, pedals) => {
    const { directions = [] } = readBook('czerny-op821').find((p) => p.number === number)!.chart;
    expect([directions.filter((d) => d.kind === 'handSlur').length, directions.filter((d) => d.kind === 'pedal').length]).toEqual([slurs, pedals]);
  });
});
