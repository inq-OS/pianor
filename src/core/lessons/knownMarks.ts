/**
 * The marks a student already knows (ft_1_39.AC8): once the lesson that teaches a term (a half step in D1, a skip in
 * B7) has its medal, every lesson's Show writes its mark alone (½, 3) and no longer the term in words (d312). Pure.
 */
import { isNumeral, type MarkKind } from './parts';

/** The catalog topic that teaches each mark's term. */
const TAUGHT_BY: Readonly<Record<MarkKind, string>> = {
  half: 'D1', whole: 'D2', second: 'B7', third: 'B7', octave: 'A3', fourth: 'F1', fifth: 'F1', sixth: 'F1', seventh: 'F1', sharp: 'D3', flat: 'D3', majorThird: 'F2', minorThird: 'F2', perfectFourth: 'F3', perfectFifth: 'F3', major: 'G1', minor: 'G1', diminished: 'G2', augmented: 'G2', same: 'D5', augmentedSecond: 'E10',
  dominantSeventh: 'G5', majorSeventh: 'G6', minorSeventh: 'G7', halfDiminishedSeventh: 'G8', diminishedSeventh: 'G9', tonic: 'E6', supertonic: 'E6', mediant: 'E6', subdominant: 'E6', dominant: 'E6', submediant: 'E6', leading: 'E6', one: 'H2', four: 'H2', five: 'H2', two: 'H1', three: 'H1', six: 'H1', seven: 'H1', augmentedFourth: 'F4', diminishedFifth: 'F4', perfectCadence: 'H3', plagalCadence: 'H3', imperfectCadence: 'H3', interruptedCadence: 'H3', suspendedFourth: 'G10', suspendedSecond: 'G10', signature: 'E5', turned: 'F6',
  addedSixth: 'G11', minorAddedSixth: 'G11', addedNinth: 'G11', majorPentatonic: 'E12', minorPentatonic: 'E12', blues: 'E13', flatFifth: 'E13', dorian: 'E14', phrygian: 'E14', lydian: 'E14', mixolydian: 'E14', locrian: 'E14', arpeggioUp: 'G14', arpeggioDown: 'G14', alberti: 'H13', waltz: 'H13', stride: 'H13', slash: 'G13', passing: 'H7', neighbour: 'H7', suspension: 'H7', line: 'B1', space: 'B1', position: 'A6', ninth: 'F5', tenth: 'F5', eleventh: 'F5', twelfth: 'F5', majorFive: 'P2', minorFive: 'P2', wholeTone: 'E15', closeVoicing: 'G15', openVoicing: 'G15', tie: 'I2', slur: 'I2', consonant: 'F7', dissonant: 'F7', fiveOfTwo: 'H8', fiveOfFive: 'H8', fiveOfSix: 'H8', thumbUnder: 'P3', crossOver: 'P3', borrowedFour: 'H9', borrowedSix: 'H9', borrowedSeven: 'H9', neapolitan: 'H10', italianSixth: 'H10', germanSixth: 'H10', dominantNinth: 'G12', majorNinth: 'G12', minorNinth: 'G12', dominantEleventh: 'G12', dominantThirteenth: 'G12', motif: 'N3', sequence: 'N3', question: 'N2', reply: 'N2',
  legato: 'I1', lift: 'I1', staccato: 'I3', accent: 'I4', fermata: 'K7', pianissimo: 'K1', piano: 'K1', mezzoPiano: 'K1', mezzoForte: 'K1', forte: 'K1', fortissimo: 'K1', twice: 'M1', firstTime: 'M2', secondTime: 'M2', motifAgain: 'N1', phrase: 'N1',
  tenuto: 'I5', staccatissimo: 'I6', marcato: 'I6', portato: 'I6', crescendo: 'K2', diminuendo: 'K2', sforzando: 'K3', sforzato: 'K3', fortePiano: 'K3', largo: 'K4', adagio: 'K4', andante: 'K4', moderato: 'K4', allegro: 'K4', presto: 'K4', ritardando: 'K6', accelerando: 'K6', aTempo: 'K6', daCapo: 'M3', fine: 'M3', dalSegno: 'M4', segno: 'M4', toCoda: 'M4', coda: 'M4', trebleClef: 'B10', bassClef: 'B10', octaveUp: 'B11', octaveDown: 'B11', twoOctavesUp: 'B11',
  courtesy: 'D7', rolled: 'G16', phraseMark: 'I7', graceNote: 'J1', leaningNote: 'J2', upperMordent: 'J3', lowerMordent: 'J3', trill: 'J4', ornamentTurn: 'J5', glissando: 'J6', metronome: 'K5',
  dolce: 'K9', cantabile: 'K9', leggiero: 'K9', maestoso: 'K9', agitato: 'K9', tranquillo: 'K9', unaCorda: 'L2', treCorde: 'L2', leftHand: 'L3', rightHand: 'L3', sustainPedal: 'L1', simile: 'M6',
  exposition: 'N9', development: 'N9', recapitulation: 'N9', firstTheme: 'N9', secondAway: 'N9', secondHome: 'N9', waltzBar: 'R4', mazurkaBar: 'R4', sarabandeBar: 'R4', marchBar: 'R4', tangoBar: 'R4', figureFive: 'H15', figureSix: 'H15', figureSixFour: 'H15',
  partA: 'N4', partB: 'N4', partAgain: 'N5', partC: 'N6', theme: 'N7', variation: 'N7', newNote: 'N7', verse: 'N8', chorus: 'N8', upperVoice: 'B9', lowerVoice: 'B9',
};

export function knownMarks(lessons: readonly { id: string; topic: string }[], medals: Readonly<Record<string, unknown>>): ReadonlySet<MarkKind> {
  const learned = new Set(lessons.filter((l) => medals[l.id] !== undefined).map((l) => l.topic));
  return new Set((Object.keys(TAUGHT_BY) as MarkKind[]).filter((kind) => learned.has(TAUGHT_BY[kind])));
}

/** More marks of one kind than this on one staff are written alone: their words would run into each other. Half and whole steps count as one kind, whose seven in a major scale still have room, but six whole steps in a row do not. */
const MOST_IN_WORDS = 5, MOST_STEPS = 7;
const isStep = (kind: MarkKind): boolean => kind === 'half' || kind === 'whole';

/** Whether a mark in Show says its term in words: until the lesson that teaches it has its medal, where the staff has room for the words. */
export const saysTerm = (kind: MarkKind, marks: readonly { kind: MarkKind }[], known: ReadonlySet<MarkKind>): boolean => {
  const like = marks.filter((mark) => mark.kind === kind || (isStep(kind) && isStep(mark.kind)));
  // numerals of one staff all speak alike: one that comes too often for words leaves the others as signs too
  if (isNumeral(kind) && marks.some((mark) => isNumeral(mark.kind) && marks.filter((other) => other.kind === mark.kind).length > MOST_IN_WORDS)) return false;
  return !known.has(kind) && like.length <= (isStep(kind) ? MOST_STEPS : MOST_IN_WORDS) && marks.filter((mark) => mark.kind === kind).length <= MOST_IN_WORDS;
};

/** Whether a staff's marks name so many chords of a key ("ii = Dm") that they stand packed, "ii=Dm", to keep in one row. */
export const packedNumerals = (marks: readonly { kind: MarkKind }[]): boolean => marks.filter((mark) => isNumeral(mark.kind)).length > MOST_IN_WORDS;
