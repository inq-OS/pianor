import { describe, expect, it } from 'vitest';
import { CLICK_MAX, CLICK_MIN, clickBpm } from '../../core/transport';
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
});
