// Covers ft_1_27.AC1 and ft_Y_17 rule "Carrier" (a custom visitor drawn for a kind of treat, a cinema operator and an ice cream seller first).
import { describe, expect, it } from 'vitest';
import { figureFrames } from './figure';
import { unknownFeatures } from './features';
import teacher from '../../../../../content/actors/teacher.json';
import { hallSpot, roomCamera, VISITOR_HEIGHT } from '../../../../core/layout/room';
import { hallwayFrames, hallwayScale, inHallway, VISITOR_IDS, VISITORS } from './visitors';

describe('the errand visitors (ft_Y_17)', () => {
  it('are made of the template\'s own features, each holding the thing of its trade', () => {
    for (const id of VISITOR_IDS) expect(unknownFeatures(VISITORS[id]), id).toEqual([]);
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

describe('the teacher in the hallway (ft_1_27)', () => {
  it('ft_1_27.AC1 has a look of her own, waiting and speaking', () => {
    const features = teacher.template.features;
    expect(unknownFeatures(features)).toEqual([]);
    const bytes = (of: Readonly<Record<string, string>>, state: 'idle' | 'talk') => Buffer.concat(inHallway(of, 'day', state).map((frame) => Buffer.from(frame.rgba)));
    for (const state of ['idle', 'talk'] as const) {
      expect(bytes(features, state).equals(bytes({}, state))).toBe(false);
      for (const id of VISITOR_IDS) expect(bytes(features, state).equals(bytes(VISITORS[id], state)), id).toBe(false);
    }
    expect(bytes(features, 'talk').equals(bytes(features, 'idle'))).toBe(false);
  });
});
