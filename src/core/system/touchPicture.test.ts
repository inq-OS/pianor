import { describe, expect, it } from 'vitest';
import { TOUCH_RULES } from '../trainer/touch';
import { touchBands, touchPicture } from './touchPicture';

const playback = { velocity: 80, staccatissimoShare: 0.2, staccatoShare: 0.5, portatoShare: 0.75, accentVelocity: 24, marcatoVelocity: 34 };

describe('the picture of the articulations (ft_1_63)', () => {
  it('ft_1_63.AC12 draws each touch band from the rules, and a change moves its edge', () => {
    expect(touchBands(TOUCH_RULES).portato).toEqual([0.55, 0.88]);
    const before = touchPicture(TOUCH_RULES, playback);
    const after = touchPicture({ ...TOUCH_RULES, tenutoFrom: 0.7 }, playback);
    const portato = (p: typeof before) => p.rects.find((r) => r.fill === 'portato')!;
    expect(portato(after).w).toBeLessThan(portato(before).w);
    expect(after.texts.some((t) => t.text === '70%')).toBe(true);
  });

  it('ft_1_63.AC12 draws the game\'s staccato and portato shorter and its accent taller, by the playback values', () => {
    const picture = touchPicture(TOUCH_RULES, playback);
    const played = picture.rects.filter((r) => r.fill === 'note' || r.fill === 'accent' || ((r.fill === 'staccato' || r.fill === 'portato') && r.h > 14));
    const [plain, staccato, portato, accent, marcato] = played;
    expect(marcato!.h).toBeGreaterThan(accent!.h);
    expect(staccato!.w).toBeCloseTo(plain!.w / 2);
    expect(portato!.w).toBeCloseTo(plain!.w * 0.75);
    expect(accent!.h).toBeGreaterThan(plain!.h);
    expect(picture.texts.some((t) => t.text === '100% long, velocity 104')).toBe(true);
  });
});
