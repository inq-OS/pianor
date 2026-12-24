/**
 * The string keys shown while the student plays (d312): on or by the staff in practice, learning, the tug, teaching, the
 * trainers and the theory lessons. Each is a mark or a number, never a sentence, in every language; most of what play
 * shows is built from the marks in `marks.ts` and needs no key at all. Character talk between rounds, tooltips, menus and
 * teacher pages are not here: they may be words. Pure: no DOM, no engine.
 */
import type { StringKey } from './strings';

export const IN_PLAY_KEYS: readonly StringKey[] = [
  // the trainers' round result: "9/15  +90 XP"
  'trainerResult.withXp',
  // a lesson step's line and its count, the try and the pitfall marks
  'lessons.line.playAlong',
  'lessons.line.done',
  'lessons.blackKeys.try',
  'lessons.blackKeys.pitfall',
  'lessons.stepsSkips.try',
  'lessons.stepsSkips.pitfall',
  'lessons.whiteKeys.pitfall',
  'lessons.trebleStaff.pitfall',
  'lessons.bassStaff.pitfall',
  'lessons.landmarks.pitfall',
  'lessons.octaves.try',
  'lessons.octaves.pitfall',
  'lessons.sharpsFlats.try',
  'lessons.sharpsFlats.pitfall',
  'lessons.signInBar.try',
  'lessons.signInBar.pitfall',
  'lessons.intervals.try',
  'lessons.intervals.pitfall',
  'lessons.twelveScales.try',
  'lessons.twelveScales.pitfall',
  'lessons.sharpKeys.try',
  'lessons.sharpKeys.pitfall',
  'lessons.flatKeys.try',
  'lessons.flatKeys.pitfall',
  'lessons.halfStep.try',
  'lessons.fingers.pitfall',
  'lessons.fingers.try',
  'lessons.thirds.pitfall',
  'lessons.thirds.try',
  'lessons.triads.pitfall',
  'lessons.triads.try',
  'lessons.tritone.pitfall',
  'lessons.cadences.pitfall',
  'lessons.circle.sharps',
  'lessons.circle.flats',
  'lessons.parallelMinor.pitfall',
  'lessons.turnOver.pitfall',
  'lessons.seventhGoes.falls',
  'lessons.seventhGoes.rises',
  'lessons.cadence.perfectCadence',
  'lessons.cadence.plagalCadence',
  'lessons.cadence.imperfectCadence',
  'lessons.cadence.interruptedCadence',
  'lessons.perfect.try',
  'lessons.places.pitfall',
  'lessons.numerals.pitfall',
  'lessons.dominantSeventh.pitfall',
  'lessons.minorSeventh.pitfall',
  'lessons.mark.one',
  'lessons.mark.two',
  'lessons.mark.three',
  'lessons.mark.four',
  'lessons.mark.five',
  'lessons.mark.six',
  'lessons.mark.seven',
  'lessons.mark.augmentedSecond',
  'lessons.enharmonic.pitfall',
  'lessons.enharmonic.try',
  'lessons.chromatic.pitfall',
  'lessons.chromatic.try',
  'lessons.relativeMinor.pitfall',
  'lessons.naturalMinor.pitfall',
  'lessons.harmonicMinor.pitfall',
  'lessons.melodicMinor.pitfall',
  'lessons.inversions.pitfall',
  'lessons.inversions.try',
  'lessons.halfStep.pitfall',
  'lessons.wholeStep.try',
  'lessons.wholeStep.pitfall',
  'lessons.majorScale.try',
  'lessons.majorScale.pitfall',
  // practice: the section and start marks on the staff, the tempo percent and the latest pass
  'practice.markStart',
  'practice.markEnd',
  'practice.markFrom',
  'practice.percent',
  'practice.paneLatest',
  // the ear trainer's note length
  'ear.length',
  // First sight's numbers after a passage (ft_1_49.AC8): a count and the XP
  'sight.count',
  'sight.xp',
];

const DYNAMICS = 'shown with the note-name hints, the word teaches the sign beside it (core_09.AC15)';
const PICKING = 'picking a section is a tool, not play';

/**
 * The words still shown in play, each for its reason. AX-3 provisional: kept until a mark says the same as plainly.
 */
export const IN_PLAY_WORDS: Readonly<Partial<Record<StringKey, string>>> = {
  'lessons.mark.half': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.whole': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.second': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.third': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.fourth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.fifth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.sixth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.seventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.octave': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.dimAug.pitfall': 'chord symbols, as they stand over a song',
  'lessons.majorSeventh.pitfall': 'chord symbols, as they stand over a song',
  'lessons.halfDiminished.pitfall': 'chord symbols, as they stand over a song',
  'lessons.keyChords.pitfall': 'a numeral and a chord symbol',
  'lessons.diminishedSeventh.pitfall': 'chord symbols, as they stand over a song',
  'lessons.dimAug.try': 'chord symbols, as they stand over a song',
  'lessons.mark.majorThird': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.minorThird': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.major': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.minor': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.perfectFourth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.perfectFifth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.diminished': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.dominantSeventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.majorSeventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.minorSeventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.halfDiminishedSeventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.diminishedSeventh': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.same': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.augmentedFourth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.suspendedFourth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.suspendedSecond': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.suspended.pitfall': 'chord symbols, as they stand over a song',
  'lessons.suspended.try': 'chord symbols, as they stand over a song',
  'lessons.mark.diminishedFifth': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.perfectCadence': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.plagalCadence': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.imperfectCadence': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.interruptedCadence': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'lessons.mark.augmented': 'the step that teaches the term names it, until its lesson has a medal (ft_1_39.AC8)',
  'staff.dyn.pp': DYNAMICS,
  'staff.dyn.p': DYNAMICS,
  'staff.dyn.mp': DYNAMICS,
  'staff.dyn.mf': DYNAMICS,
  'staff.dyn.f': DYNAMICS,
  'staff.dyn.ff': DYNAMICS,
  'staff.legato': 'shown with the note-name hints over a slur (core_09.AC27)',
  'practice.bubbleHint': 'the one-time tip that the music has more tools',
  'marks.octaveTip': 'the one-time tip that names the 8 the first time a player sees it',
  'marks.halfTip': 'the one-time tip that names the ½ the first time a player sees it',
  'practice.pickStart': PICKING,
  'practice.pickEnd': PICKING,
  'practice.sectionEmpty': PICKING,
  'practice.badBar': PICKING,
};

/** The words of a shown text: runs of two letters or more, its placeholders left out (a singular-or-plural choice reads as its first word). */
export function wordsOf(text: string): string[] {
  return text.replace(/\{\w+\|([^|{}]*)\|[^|{}]*\}/g, ' $1 ').replace(/\{\w+\}/g, ' ').match(/\p{L}{2,}/gu) ?? [];
}

/** A text is a sentence when it has more than one word of letters ("XP" alone is a unit, not a sentence). */
export function isSentence(text: string): boolean {
  return wordsOf(text).length > 1;
}
