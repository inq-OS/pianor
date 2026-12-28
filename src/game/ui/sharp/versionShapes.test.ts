import { describe, expect, it } from 'vitest';
import { partsBounds } from './shapes';
import { VERSION_BUTTON, VERSION_SIGN, versionButtonIcon, versionSign, versionsLookAlike, versionRowWidth } from './versionShapes';

describe('the choice of a song\'s versions', () => {
  it('ft_1_80.AC4 versions that would look the same are found, so their note counts tell them apart', () => {
    const easy = { points: 10, shortest: 1, bars: 32 };
    expect(versionsLookAlike([easy, { ...easy, shortest: 0.5 }])).toBe(false);
    expect(versionsLookAlike([easy, { ...easy, bars: 16 }])).toBe(false);
    expect(versionsLookAlike([easy, { ...easy }])).toBe(true);
    expect(versionRowWidth({ ...easy, notes: 96 })).toBeGreaterThan(versionRowWidth(easy));
  });
});

describe('the sheets, the sign of a song of more than one version', () => {
  it('ft_1_80.AC1 shows a sheet for each version, three at most, inside its box', () => {
    const papers = (count: number) => new Set(versionSign(count).parts.map((p) => JSON.stringify(p))).size;
    expect(papers(3)).toBeGreaterThan(papers(2));
    expect(versionSign(7)).toEqual(versionSign(3));
    const box = partsBounds(versionSign(3).parts);
    expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(VERSION_SIGN.w);
    expect(box.bottom).toBeLessThanOrEqual(VERSION_SIGN.h);
  });

  it('ft_1_80.AC4 the button in practice starts with the same sheets, and all it shows is inside it', () => {
    const sheets = versionSign(2).parts;
    expect(versionButtonIcon(12, 2).parts.slice(0, sheets.length).map((p) => p.kind)).toEqual(sheets.map((p) => p.kind));
    const box = partsBounds(versionButtonIcon(12, 3).parts);
    expect(box.right).toBeLessThanOrEqual(VERSION_BUTTON.w);
    expect(box.bottom).toBeLessThanOrEqual(VERSION_BUTTON.h);
  });
});
