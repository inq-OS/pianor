import { placesFor, type RhythmAsk } from '../../src/core/rhythm';
import { loadRhythmBars } from '../../tools/piece/rhythm';
import { shippedLadders } from './ladders';

export const VALUES = shippedLadders('values')[0]!;
/** The bars the game ships to the rhythm trainer (ft_1_78). */
export const RHYTHM_BARS = loadRhythmBars();

export const askOf = (level: number, over: Partial<RhythmAsk> = {}): RhythmAsk => ({
  level, hands: 'turns', bpm: 60, seed: 's', places: { RH: placesFor('RH', () => true), LH: placesFor('LH', () => true) }, ...over,
});

/** The charts of the pieces the game ships. */
export { loadPieceCharts as shippedPieces } from '../../tools/piece/rhythm';

export { tap, type Tapping } from '../../src/core/autoplay/rhythmTaps';
