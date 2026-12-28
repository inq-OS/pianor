/**
 * What a lesson's mark says and its colour (ft_1_39 rule 4), the same in the lesson screen and on the studio's desk (ft_1_43):
 * its term in words, or its sign alone. Pure: no Phaser, no DOM.
 */
import type { Spelling } from '../core/chart/pitch';
import { isSignMark } from '../core/lessons/signMarks';
import { copyStep } from '../core/lessons/keyQuestions';
import { packedNumerals } from '../core/lessons/knownMarks';
import { chordSymbol, isMode, letterOf, numeralKind, patternChord, scaleTells, signsOfKey, figuredSymbol, slashSymbol, staffPlaceOf, turnedNumbers, type LessonMark } from '../core/lessons/lesson';
import { ALTERED, CADENCES, COMPOUNDS, compoundSum, FIGURES, intervalOf, isAltered, isBassFigure, isCadence, isChord, isCompound, isFigure, isIdea, isNumeral, isPlace, isScale, isSecondary, isTone, NUMERALS, PLACES, SECONDARY, type FigureKind, type MarkKind } from '../core/lessons/parts';
import { MARK } from '../core/text/marks';
import type { NoteNaming } from '../core/text/noteName';
import { t } from '../core/text/strings';
import { cadenceSign, scaleName } from './lessonAsk';

/** Colours with one meaning in every lesson: a half step's mark, a whole step's mark, an interval's number, a sign or a name. */
export const MARK_INK = { half: 0xc0392b, whole: 0x2e6fb0, interval: 0x4b2a8c, sign: 0x4b2a8c } as const;
export const inkOf = (kind: MarkKind): keyof typeof MARK_INK => (kind === 'half' || kind === 'whole' ? kind : kind === 'sharp' || kind === 'flat' || isChord(kind) || isNumeral(kind) || isPlace(kind) || kind === 'signature' || kind === 'flatFifth' ? 'sign' : 'interval');
/** A mark written alone: ½, 1, or an interval's number. */
export const signOf = (kind: MarkKind): string => (kind === 'half' ? MARK.half : kind === 'whole' ? MARK.whole : kind === 'sharp' ? '♯' : kind === 'flat' ? '♭' : kind === 'same' ? '=' : kind === 'flatFifth' ? '♭5' : isPlace(kind) ? String(PLACES[kind]) : kind === 'augmentedSecond' ? '½ ½ ½' : kind === 'majorThird' ? '½ ½ ½ ½' : kind === 'minorThird' ? '½ ½ ½' : kind === 'perfectFourth' ? '4: ½ ½ ½ ½ ½' : kind === 'perfectFifth' ? '5: ½ ½ ½ ½ ½ ½ ½' : kind === 'augmentedFourth' ? '4+: ½ ½ ½ ½ ½ ½' : kind === 'diminishedFifth' ? '5°: ½ ½ ½ ½ ½ ½' : isCadence(kind) ? cadenceSign(kind) : isCompound(kind) ? compoundSum(COMPOUNDS[kind]) : String(intervalOf(kind)));

/** The staff a mark stands on: its notes as written, all its marks and the finger numbers at its notes. */
export interface MarkedStaff { written: readonly Spelling[]; marks: readonly LessonMark[]; fingers?: readonly number[] | undefined }

/** What a mark over a figure, a slash chord or a tone out of the chord says: its name, with the chord's symbol where the notes tell it. */
function figureText(kind: FigureKind, from: number, to: number, { written: staff, fingers = [] }: MarkedStaff, naming: NoteNaming): string {
  if (isSignMark(kind)) return t(`lessons.mark.${kind}`);
  if (isTone(kind) || kind === 'consonant' || kind === 'dissonant' || kind === 'tie') return t(`lessons.mark.${kind}`);
  const written = staff.slice(from, to + 1);
  if (kind === 'sequence') return copyStep(staff, from, to) ?? '';
  if (isIdea(kind)) return t(`lessons.mark.${kind}`);
  if (isAltered(kind)) {
    const { sign, chord } = ALTERED[kind], named = chord === null ? null : chordSymbol(written, chord, naming);
    return named ? `${sign} = ${named.symbol}` : sign;
  }
  if (kind === 'line' || kind === 'space') {
    const number = staffPlaceOf(written[0]!, staff)!.number;
    // line 1 and space 1 are two places: a number alone does not say which
    return t(`lessons.named.${kind}`, { number });
  }
  if (kind === 'thumbUnder' || kind === 'crossOver') return t(`lessons.mark.${kind}`, { fingers: fingers.slice(from, to + 1).join(MARK.to) });
  if (isSecondary(kind)) return `${SECONDARY[kind].sign} = ${chordSymbol(written, 'major', naming)?.symbol ?? ''}`;
  if (kind === 'slur') return t('lessons.mark.slur', { number: to - from + 1 });
  if (kind === 'position') return t('lessons.mark.position', { key: letterOf(written[0]!, naming) });
  // the chord is named after its figure as in a lead sheet
  if (isBassFigure(kind)) return `${FIGURES[kind].sign} = ${figuredSymbol(written, naming) ?? ''}`;
  return kind === 'slash' ? slashSymbol(written, naming) ?? '' : t(`lessons.named.${kind}`, { key: patternChord(written, kind, naming) ?? '' });
}

/** What a mark on a staff's `notes`, among its `marks`, says: the term in `words`, else its sign; a chord's kind ends in the chord's symbol. */
export function markText({ kind, from, to }: LessonMark, staff: MarkedStaff, words: boolean, naming: NoteNaming): string {
  const { written, marks } = staff;
  if (kind === 'turned') return turnedNumbers(written.slice(from, to + 1));
  // verses have their own words each, so they are numbered; the chorus is always the same
  if (kind === 'verse') return t('lessons.mark.verse', { number: marks.filter((mark) => mark.kind === 'verse' && mark.from <= from).length });
  if (isFigure(kind)) return figureText(kind, from, to, staff, naming);
  if (isScale(kind)) {
    const first = letterOf(written[from]!, naming);
    const name = scaleName(kind, kind === 'minorPentatonic' || kind === 'minorFive' ? first.toLowerCase() : first);
    return isMode(kind) ? `${name} ${scaleTells(kind, first)}` : name;
  }
  if (kind === 'signature') return signsOfKey(written[from]!) ?? '';
  if (isChord(kind) || isNumeral(kind)) {
    const found = chordSymbol(written.slice(from, to + 1), isNumeral(kind) ? numeralKind(kind) : kind, naming);
    // a teacher may have changed the notes under the mark: then it says nothing
    if (!found) return '';
    const { root, symbol } = found;
    if (isNumeral(kind)) {
      const named = t(`lessons.mark.${kind}`, { chord: symbol });
      return !words ? NUMERALS[kind] : packedNumerals(marks) ? named.replaceAll(' ', '') : named;
    }
    // a chord on its third or fifth says its symbol alone; a minor key's own name is in small letters, as everywhere in the game (d087)
    // beside numbered notes a chord says its symbol alone too: its name would run into them
    return words && !symbol.includes('/') && !marks.some((mark) => isPlace(mark.kind)) ? t(`lessons.mark.${kind}`, { chord: symbol, key: kind === 'minor' ? root.toLowerCase() : root }) : symbol;
  }
  // beside a chord's own name its thirds say only their half steps, packed: longer labels would run into each other
  if (marks.some((mark) => isChord(mark.kind) || isNumeral(mark.kind))) return signOf(kind).replaceAll(' ', '');
  return words && !isPlace(kind) && !isCompound(kind) && kind !== 'sharp' && kind !== 'flat' && kind !== 'flatFifth' ? t(`lessons.mark.${kind}`) : signOf(kind);
}

/** What stands under the staff while a mark over it says its term alone: each chord's numeral of a cadence, the sign of a tritone, for name and sign together do not fit over it. */
export function underMark({ kind, from, to }: LessonMark): { text: string; from: number; to: number }[] {
  if (isCadence(kind)) return CADENCES[kind].map((numeral, i) => ({ text: NUMERALS[numeral], from: from + 3 * i, to: from + 3 * i }));
  return kind === 'augmentedFourth' || kind === 'diminishedFifth' ? [{ text: signOf(kind), from, to }] : [];
}
