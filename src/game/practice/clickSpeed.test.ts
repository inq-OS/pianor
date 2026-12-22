import { describe, expect, it } from 'vitest';
import { CLICK_MAX, CLICK_MIN, clickBpm, stepClickOffset } from '../../core/transport';
import { stripBpmLabel } from './clickSpeed';

describe('click speed', () => {
  it('keeps the click between CLICK_MIN and CLICK_MAX', () => {
    expect(clickBpm(100, 100, 0)).toBe(100);
    expect(clickBpm(100, 30, -50)).toBe(CLICK_MIN);
    expect(clickBpm(180, 150, 0)).toBe(270);
    expect(clickBpm(400, 150, 0)).toBe(CLICK_MAX);
  });
});

describe('the strip\'s BPM in the beat of the meter (core_09.AC74)', () => {
  it('core_09.AC74 shows 6/8 at 90 quarters a minute as 60, at a tempo percent and with the click moved', () => {
    expect(stripBpmLabel(90, { tempoMode: false, percent: 100, clickOn: false, offset: 0, beatQuarters: 1.5 })).toBe('60 BPM');
    expect(stripBpmLabel(90, { tempoMode: true, percent: 50, clickOn: false, offset: 0, beatQuarters: 1.5 })).toBe('60 BPM (30)');
    expect(stripBpmLabel(90, { tempoMode: false, percent: 100, clickOn: true, offset: -30, beatQuarters: 1.5 })).toBe('60 BPM (40)');
    expect(stripBpmLabel(90, { tempoMode: false, percent: 100, clickOn: false, offset: 0 })).toBe('90 BPM');
  });

  it('core_09.AC74 a press of the click keys moves the shown click by 5 in every meter', () => {
    const up = (pieceBpm: number, beatQuarters: number) => stripBpmLabel(pieceBpm, { tempoMode: false, percent: 100, clickOn: true, offset: stepClickOffset(0, 1, pieceBpm, 100, beatQuarters), beatQuarters });
    expect(up(90, 1.5)).toBe('60 BPM (65)'); // 6/8
    expect(up(60, 0.5)).toBe('120 BPM (125)'); // 3/8
    expect(up(120, 2)).toBe('60 BPM (65)'); // 2/2
    expect(up(90, 1)).toBe('90 BPM (95)');
  });
});
