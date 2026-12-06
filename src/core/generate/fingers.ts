import { PPQ, noteName, type LevelDefinition } from '../chart';
import type { Finger } from '../fingering/costs';
import { bestFingering } from '../fingering/search';
import { handSlices } from '../fingering/slices';
import type { FingerFor } from './abcWriter';
import type { Draft, Hand } from './model';
import { spellInKey } from './theory';

/**
 * The fingers a generated piece writes (ft_1_30): the level's hand-position finger of a note, only where the best fingering
 * of the hand (`bestFingering`) also takes it. A scale that climbs out of the position gets no finger past the thumb's
 * turn, instead of a 5 on G that would leave the hand stuck.
 */
export function positionFingers(draft: Draft, level: LevelDefinition): FingerFor {
  const agreed = new Map<Hand, (number | undefined)[]>();
  for (const voice of draft.voices) {
    const table = level.fingerings[voice.hand];
    const notes: { midi: number; start: number; end: number; preferred: Finger | undefined }[] = [];
    let at = 0;
    for (const slot of voice.bars.flat()) {
      const end = at + slot.beats * PPQ;
      if (slot.midi !== null) notes.push({ midi: slot.midi, start: at, end, preferred: table?.[noteName(spellInKey(slot.midi, draft.fifths ?? 0))] as Finger | undefined });
      at = end;
    }
    const { slices, places } = handSlices(notes);
    const best = bestFingering(voice.hand, slices);
    agreed.set(voice.hand, notes.map((n, i) => {
      const found = best.fingers[places[i]!.slice]?.[places[i]!.key];
      return n.preferred !== undefined && found === n.preferred ? n.preferred : undefined;
    }));
  }
  return (hand, _midi, index) => agreed.get(hand)?.[index];
}

