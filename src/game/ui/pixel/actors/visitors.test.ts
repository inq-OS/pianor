// Covers ft_Y_17 rule "Carrier" (a custom visitor drawn for a kind of treat, a cinema operator and an ice cream seller first).
import { describe, expect, it } from 'vitest';
import { figureFrames } from './figure';
import { unknownFeatures } from './features';
import { DOORWAY_SCALE, doorwayFrames, VISITOR_IDS, VISITORS } from './visitors';

describe('the errand visitors (ft_Y_17)', () => {
  it('are made of the template\'s own features, each holding the thing of its trade', () => {
    for (const id of VISITOR_IDS) expect(unknownFeatures(VISITORS[id] as Record<string, string>), id).toEqual([]);
    expect(VISITORS['cinema-operator'].held).toBe('reel');
    expect(VISITORS['ice-cream-seller'].held).toBe('cone');
  });

  it('stand in the doorway at the teacher\'s place\'s height, and the thing in the hand changes the picture', () => {
    for (const id of VISITOR_IDS) {
      const frame = doorwayFrames(id)[0]!;
      expect(frame.h).toBeLessThanOrEqual(Math.ceil(104 * DOORWAY_SCALE) + 8);
      const empty = figureFrames({ ...VISITORS[id], held: 'none' }, 'idle', { scale: DOORWAY_SCALE })[0]!;
      expect(Buffer.from(frame.rgba).equals(Buffer.from(empty.rgba))).toBe(false);
    }
  });
});
