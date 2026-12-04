import { describe, expect, it } from 'vitest';
import { fitLettering, letteringWidth, letteredPicture, LETTERING_CUT } from './fit';
import { INKS } from './lettering';

describe('a name or title fitted to its room in the display lettering (d321)', () => {
  it('keeps a name that fits at its size, in both sets, Estonian letters too', () => {
    for (const set of ['front', 'angled'] as const)
      for (const text of ['ÕIE-LIIS', 'ŽANNA ÜLLE', 'Šokolaad öösel', 'Pääsu']) {
        const fit = fitLettering(text, { set, caps: set === 'angled', xHeight: 24, least: 18, room: 1000 });
        expect(fit, `${set} ${text}`).toEqual({ text, xHeight: 24 });
      }
  });

  it('a name too wide for its room is written smaller, never wider than the room', () => {
    const opts = { set: 'angled', caps: true, xHeight: 24, least: 16 } as const;
    const full = letteringWidth('ŽANNA ÜLLE', opts);
    const fit = fitLettering('ŽANNA ÜLLE', { ...opts, room: full * 0.8 })!;
    expect(fit.text).toBe('ŽANNA ÜLLE');
    expect(fit.xHeight).toBeLessThan(24);
    expect(fit.xHeight).toBeGreaterThanOrEqual(16);
    expect(letteringWidth(fit.text, { ...opts, xHeight: fit.xHeight })).toBeLessThanOrEqual(full * 0.8);
  });

  it('below the least size a name is cut at whole letters and ends in dots, still within the room', () => {
    const opts = { set: 'angled', caps: true, xHeight: 24, least: 20 } as const;
    const room = letteringWidth('WÕÄÖÜMMWWMMW', opts) * 0.5;
    const fit = fitLettering('WÕÄÖÜMMWWMMW', { ...opts, room })!;
    expect(fit.xHeight).toBe(20);
    expect(fit.text.endsWith(LETTERING_CUT)).toBe(true);
    expect(fit.text.startsWith('WÕÄ')).toBe(true);
    expect(letteringWidth(fit.text, { ...opts, xHeight: 20 })).toBeLessThanOrEqual(room);
  });

  it('a text with a letter the lettering lacks is not lettered: the screen writes it in the sharp text', () => {
    expect(fitLettering('Zoë & Ann', { set: 'angled', caps: true, xHeight: 24, least: 16, room: 1000 })).toBeNull();
    expect(fitLettering('Laulud…', { set: 'front', xHeight: 24, least: 16, room: 1000 })).toBeNull();
  });

  it("the angled set's width is measured along the screen, its line turned 13 degrees", () => {
    const front = letteringWidth('Kaspar', { set: 'front', xHeight: 30 });
    const angled = letteringWidth('Kaspar', { set: 'angled', xHeight: 30 });
    expect(front).toBeGreaterThan(0);
    // the same advance would be shorter by cos 13 on the screen; the italic is narrower besides
    expect(angled).toBeLessThan(front);
  });

  it('paints a text once per size and ink: drawing it again takes the kept picture', () => {
    const a = letteredPicture('ÕIE-LIIS', { set: 'angled', caps: true, xHeight: 21, ink: INKS.scroll });
    const b = letteredPicture('ÕIE-LIIS', { set: 'angled', caps: true, xHeight: 21, ink: INKS.scroll });
    expect(b).toBe(a);
    expect(letteredPicture('ÕIE-LIIS', { set: 'angled', caps: true, xHeight: 22, ink: INKS.scroll })).not.toBe(a);
    // the ink's own box lies inside the picture and holds every letter
    expect(a.ink.left).toBeGreaterThanOrEqual(0);
    expect(a.ink.right).toBeLessThanOrEqual(a.picture.width);
    expect(a.ink.bottom - a.ink.top).toBeGreaterThan(21);
    expect(a.key).toContain('ÕIE-LIIS');
  });
});
