// Covers ft_1_61.AC1 (the teacher marks a player young and sets the wait before the key lights).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { curriculumDocument } from '../../core/save/documents';
import { COLOUR_SWITCHES, LIGHT_AFTER_SECONDS, OFF_TO_START, YOUNG_SWITCHES } from '../../core/young/youngPlayer';
import { becomesYoung, canStepLightAfter, canStepRowColours, setColours, setHand, setHelp, setStage, setTint, setYoung, stepLightAfter, stepRowColours, youngChanged, youngOf, youngPages } from './youngForm';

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

});

describe('the young-player page switches each help (ft_1_61.AC6)', () => {
  const base: Curriculum = { base: 85, pieces: [], calendar: [], young: { lightAfterS: 5 } };
  it('ft_1_61.AC6 off is kept as false, on leaves it out; nothing changes for a player not young', () => {
    const off = setHelp(base, 'ring', false);
    expect(off.young).toEqual({ lightAfterS: 5, ring: false });
    expect(youngChanged(base, off)).toBe(true);
    expect(setHelp(off, 'ring', true).young).toEqual({ lightAfterS: 5 });
    const notYoung: Curriculum = { base: 85, pieces: [], calendar: [] };
    expect(setHelp(notYoung, 'grows', false)).toBe(notYoung);
  });
});

describe('the young-player page\'s colour lines (ft_1_61 slice 3)', () => {
  it('ft_1_61.AC8 the stage, the colour set, the letters and the holds are each the teacher\'s, the defaults left out of the save', () => {
    let c = setYoung(plain, true);
    c = setStage(c, 'row');
    c = setColours(c, 'blind');
    c = setHelp(c, 'letters', false);
    c = setHelp(c, 'holds', true);
    expect(youngOf(c)).toEqual({ lightAfterS: 5, stage: 'row', colours: 'blind', letters: false, holds: true });
    // saved and read back unchanged: the curriculum's schema keeps every field (no version step, d069.3)
    const withRow = stepRowColours(c, 1);
    expect(curriculumDocument.parse(curriculumDocument.serialize(withRow))).toEqual(withRow);
    c = setStage(setColours(setHelp(setHelp(c, 'letters', true), 'holds', false), 'classroom'), 'staff');
    expect(youngOf(c)).toEqual({ lightAfterS: 5 });
  });

  it('ft_1_61.AC1 every help the teacher turns the other way is saved and read back unchanged', () => {
    for (const help of [...YOUNG_SWITCHES, ...COLOUR_SWITCHES]) {
      const c = setHelp(setYoung(plain, true), help, OFF_TO_START.includes(help));
      expect(youngOf(c), help).toHaveProperty(help);
      expect(curriculumDocument.parse(curriculumDocument.serialize(c)), help).toEqual(c);
    }
  });

  it('ft_1_61.AC23 the songs are for the right hand until the teacher picks the left, saved and read back unchanged', () => {
    const c = setHand(setYoung(plain, true), 'left');
    expect(youngOf(c)).toEqual({ lightAfterS: 5, hand: 'left' });
    expect(curriculumDocument.parse(curriculumDocument.serialize(c))).toEqual(c);
    expect(youngOf(setHand(c, 'right'))).toEqual({ lightAfterS: 5 });
  });

  it('ft_1_61.AC10 the colour staff and the tint are each the teacher\'s, saved and read back unchanged', () => {
    const c = setTint(setHelp(setYoung(plain, true), 'staffColours', false), false);
    expect(youngOf(c)).toEqual({ lightAfterS: 5, staffColours: false, tint: false });
    expect(curriculumDocument.parse(curriculumDocument.serialize(c))).toEqual(c);
    expect(youngOf(setTint(setHelp(c, 'staffColours', true), 'used'))).toEqual({ lightAfterS: 5 });
    const all = setTint(c, 'all');
    expect(youngOf(all)).toEqual({ lightAfterS: 5, staffColours: false, tintAll: true });
    expect(curriculumDocument.parse(curriculumDocument.serialize(all))).toEqual(all);
  });

  it('ft_1_61.AC8 the colours of a tune step from 2 to 7, 3 to start, held at the ends', () => {
    let c = setYoung(plain, true);
    expect(canStepRowColours(c, -1)).toBe(true);
    c = stepRowColours(c, -1);
    expect(youngOf(c)?.rowColours).toBe(2);
    expect(canStepRowColours(c, -1)).toBe(false);
    for (let i = 0; i < 9; i++) c = stepRowColours(c, 1);
    expect(youngOf(c)?.rowColours).toBe(7);
    c = stepRowColours(stepRowColours(stepRowColours(stepRowColours(c, -1), -1), -1), -1);
    expect(youngOf(c)).toEqual({ lightAfterS: 5 });
    expect(stepRowColours(plain, 1)).toBe(plain);
    expect(setStage(plain, 'row')).toBe(plain);
  });

  it('ft_1_61.AC18 the first page holds what every grown-up sets, the progress and the stickers; every help is on a page after it', () => {
    const [main, ...rest] = youngPages(true, true);
    expect(main).toEqual({ group: 'main', lines: ['young', 'stage', 'songs', 'colours', 'letters', 'stickers', 'lightAfter'] });
    expect(rest.map((p) => p.group)).toEqual(['songs', 'notes', 'light']);
    const lines = youngPages(true, true).flatMap((p) => p.lines);
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of [...COLOUR_SWITCHES, ...YOUNG_SWITCHES, 'tint', 'rowColours'] as const) expect(lines).toContain(line);
  });

  it('ft_1_61.AC8 the colour lines show on every device; the light\'s lines only where keys light', () => {
    const lines = youngPages(true, false).flatMap((p) => p.lines);
    for (const line of COLOUR_SWITCHES) expect(lines).toContain(line);
    for (const line of ['lightAfter', ...YOUNG_SWITCHES] as const) expect(lines).not.toContain(line);
  });

  it('ft_1_61.AC20 and AC21 the star is on to start and the stripes off; each is kept once switched', () => {
    let c = setYoung(plain, true);
    c = setHelp(setHelp(c, 'stripes', true), 'steady', false);
    expect(youngOf(c)).toEqual({ lightAfterS: 5, stripes: true, steady: false });
    expect(curriculumDocument.parse(curriculumDocument.serialize(c))).toEqual(c);
    expect(youngOf(setHelp(setHelp(c, 'stripes', false), 'steady', true))).toEqual({ lightAfterS: 5 });
  });

  it('ft_1_61.AC18 a player not young has the one question alone', () => {
    expect(youngPages(false, true)).toEqual([{ group: 'main', lines: ['young'] }]);
  });

  it('ft_1_61.AC18 a page too short for its group goes on over the next, no line lost', () => {
    const pages = youngPages(true, true, 5);
    expect(pages.map((p) => [p.group, p.lines.length])).toEqual([['main', 5], ['main', 2], ['songs', 5], ['songs', 2], ['notes', 5], ['notes', 2], ['light', 3]]);
    expect(pages.flatMap((p) => p.lines)).toEqual(youngPages(true, true).flatMap((p) => p.lines));
  });

  it('ft_1_61.AC12 the holds and the marks start off: switched on they are saved as on, switched off again left out; the shine and shimmer the other way', () => {
    let c = setYoung(plain, true);
    c = setHelp(setHelp(setHelp(setHelp(c, 'holds', true), 'marks', true), 'shine', false), 'shimmer', false);
    expect(youngOf(c)).toEqual({ lightAfterS: 5, holds: true, marks: true, shine: false, shimmer: false });
    expect(curriculumDocument.parse(curriculumDocument.serialize(c))).toEqual(c);
    c = setHelp(setHelp(setHelp(setHelp(c, 'holds', false), 'marks', false), 'shine', true), 'shimmer', true);
    expect(youngOf(c)).toEqual({ lightAfterS: 5 });
  });
});
