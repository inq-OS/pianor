import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { curriculumDocument } from '../../core/save/documents';
import { teacherOffers } from '../../core/lighting/keyLightPolicy';
import {
  anyLevel, chosenCharacters, keyLightsChanged, listedPieces, markPiece, pieceMarks, policyOf, sanctuaryUnit, stepMaxLevel, stepSanctuary, toggleAllow, toggleCharacter,
} from './keyLightsForm';

const plain: Curriculum = { base: 85, pieces: [{ piece: 'twinkle', deadline: '1999-01-01', priority: 5 }, { piece: 'ode', deadline: '1999-02-01', priority: 3 }], calendar: [] };
const all = ['fisherman', 'puuvaim'];
/** Saved and read back unchanged: the schema takes it. */
const roundTrip = (c: Curriculum) => curriculumDocument.parse(curriculumDocument.serialize(c));

describe("the teacher's key-light page (ft_Y_06 slice 4)", () => {
  it('ft_Y_06.AC14 a press offers the light and the next takes it back, leaving no policy behind', () => {
    const on = toggleAllow(plain);
    expect(on.keyLights).toEqual({ allow: true });
    expect(teacherOffers(on.keyLights, { kind: 'teaching', playerLevel: 1 })).toBe(true);
    expect(toggleAllow(on)).toEqual(plain);
    expect(roundTrip(on)).toEqual(on);
  });

  it('ft_Y_06.AC14 a character off narrows the offer to the others; every one on again is no list', () => {
    const narrowed = toggleCharacter(toggleAllow(plain), 'fisherman', all);
    expect(chosenCharacters(narrowed, all)).toEqual(['puuvaim']);
    expect(teacherOffers(narrowed.keyLights, { kind: 'teaching', character: 'fisherman', playerLevel: 1 })).toBe(false);
    expect(teacherOffers(narrowed.keyLights, { kind: 'teaching', character: 'puuvaim', playerLevel: 1 })).toBe(true);
    expect(toggleCharacter(narrowed, 'fisherman', all).keyLights).toEqual({ allow: true });
    expect(chosenCharacters(toggleCharacter(narrowed, 'puuvaim', all), all)).toEqual([]);
  });

  it('ft_Y_06.AC14 the level limit starts at the player level going down, never under 1, and Any takes it off', () => {
    expect(stepMaxLevel(plain, 1, 4)).toEqual(plain);
    const four = stepMaxLevel(plain, -1, 4);
    expect(policyOf(four).maxLevel).toBe(4);
    expect(policyOf(stepMaxLevel(four, 1, 4)).maxLevel).toBe(5);
    let low = four;
    for (let i = 0; i < 6; i++) low = stepMaxLevel(low, -1, 4);
    expect(policyOf(low).maxLevel).toBe(1);
    expect(anyLevel(four)).toEqual(plain);
  });

  it('ft_Y_06.AC14 the sanctuary steps from off through 1 to 9 by bar, its unit turns to the piece, and back to off', () => {
    expect(sanctuaryUnit(plain, 'piece')).toEqual(plain);
    const one = stepSanctuary(plain, 1);
    expect(policyOf(one).sanctuary).toEqual({ after: 1, unit: 'bar' });
    let high = sanctuaryUnit(one, 'piece');
    for (let i = 0; i < 12; i++) high = stepSanctuary(high, 1);
    expect(policyOf(high).sanctuary).toEqual({ after: 9, unit: 'piece' });
    expect(stepSanctuary(one, -1)).toEqual(plain);
    expect(roundTrip(high)).toEqual(high);
  });

  it('ft_Y_06.AC14 a piece is allowed or denied, the same press takes it back, and a marked piece off the curriculum stays listed', () => {
    const marked = markPiece(markPiece(plain, 'twinkle', 'allow'), 'old', 'deny');
    expect(policyOf(marked).pieces).toEqual({ twinkle: 'allow', old: 'deny' });
    expect(pieceMarks(marked)).toEqual({ allow: 1, deny: 1 });
    expect(listedPieces(marked)).toEqual(['twinkle', 'ode', 'old']);
    expect(policyOf(markPiece(marked, 'twinkle', 'deny')).pieces).toEqual({ twinkle: 'deny', old: 'deny' });
    expect(markPiece(markPiece(marked, 'twinkle', 'allow'), 'old', 'deny')).toEqual(plain);
    expect(teacherOffers(marked.keyLights, { kind: 'teaching', piece: 'twinkle', playerLevel: 1 })).toBe(true);
  });

  it('ft_Y_06.AC14 a change shows as not saved until saved, by contents and not by order', () => {
    const a = markPiece(markPiece(plain, 'twinkle', 'allow'), 'ode', 'deny');
    const b = markPiece(markPiece(plain, 'ode', 'deny'), 'twinkle', 'allow');
    expect(keyLightsChanged(a, b)).toBe(false);
    expect(keyLightsChanged(plain, a)).toBe(true);
    expect(keyLightsChanged(plain, toggleAllow(toggleAllow(plain)))).toBe(false);
  });
});
