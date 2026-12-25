import { describe, expect, it } from 'vitest';
import knollJson from '../../../content/scenes/knoll.json';
import { KNOLL_FIRE } from '../layout/knoll';
import { TENDED, TendedFire } from './tendedFire';

describe('ft_1_19.AC16 the bonfire burns only while somebody is around it', () => {
  const place = (id: string, walking = false) => ({ ...knollJson.places.find((p) => p.id === id)!, walking });
  const fire = (): TendedFire => new TendedFire(KNOLL_FIRE);

  it('ft_1_19.AC16 burns at once where somebody already is, on every place round it, and lies in embers with nobody or somebody far', () => {
    for (const { id } of knollJson.places) {
      const f = fire();
      f.tick(0, [place(id)]);
      expect(f.high, id).toBe(/fire|log/.test(id) ? 1 : 0);
    }
    const none = fire();
    none.tick(0, []);
    none.tick(60_000, []);
    expect(none.high).toBe(0);
  });

  it('ft_1_19.AC16 rises when somebody comes to rest by it, and sinks a while after the last one left', () => {
    const f = fire();
    f.tick(0, []);
    f.tick(500, [place('on-the-left-log', true)]);
    expect(f.high).toBe(0);
    f.tick(TENDED.rises / 2, [place('on-the-left-log')]);
    expect(f.high).toBeCloseTo(0.5);
    f.tick(TENDED.rises, [place('on-the-left-log')]);
    expect(f.high).toBe(1);
    f.tick(TENDED.keeps - 1, [place('by-the-path')]);
    expect(f.high).toBe(1);
    f.tick(TENDED.sinks / 2, []);
    expect(f.high).toBeCloseTo(0.5);
    f.tick(TENDED.sinks, []);
    expect(f.high).toBe(0);
  });

  it('ft_1_19.AC16 with reduced motion it is up or down at once, never between', () => {
    const f = fire();
    for (const [people, high] of [[[], 0], [[place('on-the-left-log')], 1], [[], 0]] as const) {
      f.tick(16, people, true);
      expect(f.high).toBe(high);
    }
  });

  it('ft_1_19.AC16 burns on while one walks about it', () => {
    const f = fire();
    f.tick(0, [place('on-the-right-log')]);
    for (let i = 0; i < 100; i++) f.tick(200, [place('before-the-fire-right', true)]);
    expect(f.high).toBe(1);
  });
});
