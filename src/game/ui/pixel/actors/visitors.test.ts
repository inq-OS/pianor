// Covers ft_Y_17 rule "Carrier" (a custom visitor drawn for a kind of treat, a cinema operator and an ice cream seller first).
import { describe, expect, it } from 'vitest';
import { figureFrames } from './figure';
import { unknownFeatures } from './features';
import { hallSpot, roomCamera, VISITOR_HEIGHT } from '../../../../core/layout/room';
import { hallwayFrames, hallwayScale, VISITOR_IDS, VISITORS } from './visitors';

describe('the errand visitors (ft_Y_17)', () => {
  it('are made of the template\'s own features, each holding the thing of its trade', () => {
    for (const id of VISITOR_IDS) expect(unknownFeatures(VISITORS[id] as Record<string, string>), id).toEqual([]);
    expect(VISITORS['cinema-operator'].held).toBe('reel');
    expect(VISITORS['ice-cream-seller'].held).toBe('cone');
  });

  it('wait in the hallway behind the open door at the room\'s size there, and the thing in the hand changes the picture', () => {
    const spot = hallSpot(roomCamera());
    // a grown-up as tall as the room makes one there
    expect(Math.abs(104 * hallwayScale() - VISITOR_HEIGHT * spot.scale)).toBeLessThan(0.5);
    for (const id of VISITOR_IDS) {
      const frame = hallwayFrames(id)[0]!;
      expect(frame.h).toBeGreaterThan(100);
      const empty = figureFrames({ ...VISITORS[id], held: 'none' }, 'idle', { scale: hallwayScale() })[0]!;
      expect(Buffer.from(frame.rgba).equals(Buffer.from(empty.rgba))).toBe(false);
    }
  });
});
