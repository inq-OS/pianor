// Covers ft_1_61.AC1 (the teacher marks a player young and sets the wait before the key lights).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { LIGHT_AFTER_SECONDS } from '../../core/young/youngPlayer';
import { becomesYoung, canStepLightAfter, setYoung, stepLightAfter, youngChanged, youngLines, youngOf } from './youngForm';

const plain: Curriculum = { base: 85, pieces: [], calendar: [] };

describe('the young-player page (ft_1_61 slice 1)', () => {
  it('ft_1_61.AC1 marking a player young starts at a 5 second wait; not young leaves the field out', () => {
    const young = setYoung(plain, true);
    expect(youngOf(young)).toEqual({ lightAfterS: 5 });
    expect('young' in setYoung(young, false)).toBe(false);
    expect(setYoung(plain, false)).toBe(plain);
  });

  it('ft_1_61.AC1 the wait steps through its choices and holds at the ends', () => {
    let c = setYoung(plain, true);
    c = stepLightAfter(c, 1);
    expect(youngOf(c)?.lightAfterS).toBe(8);
    for (let i = 0; i < 9; i++) c = stepLightAfter(c, 1);
    expect(youngOf(c)?.lightAfterS).toBe(LIGHT_AFTER_SECONDS[LIGHT_AFTER_SECONDS.length - 1]);
    expect(canStepLightAfter(c, 1)).toBe(false);
    for (let i = 0; i < 9; i++) c = stepLightAfter(c, -1);
    expect(youngOf(c)?.lightAfterS).toBe(LIGHT_AFTER_SECONDS[0]);
    expect(canStepLightAfter(c, -1)).toBe(false);
    expect(stepLightAfter(plain, 1)).toBe(plain);
  });

  it('the page knows what is not saved, and when saving switches the light on', () => {
    const young = setYoung(plain, true);
    expect(youngChanged(plain, young)).toBe(true);
    expect(youngChanged(young, { ...young })).toBe(false);
    expect(becomesYoung(plain, young)).toBe(true);
    expect(becomesYoung(young, stepLightAfter(young, 1))).toBe(false);
  });

  it('the light\'s line is only there where the device lights keys', () => {
    expect(youngLines(true)).toEqual(['young', 'lightAfter']);
    expect(youngLines(false)).toEqual(['young']);
  });
});
