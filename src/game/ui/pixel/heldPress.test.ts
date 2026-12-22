import { describe, expect, it } from 'vitest';
import { heldAgain, type PressPlace } from './heldPress';

const at = (label: string, x: number, y = 0): PressPlace => ({ label, box: { x, y, w: 20, h: 10 } });

describe('heldAgain: a press goes on over a redraw of its screen', () => {
  it('finds the same button where it was, also when the redraw moved it a little or put another in front of it', () => {
    expect(heldAgain(at('Piano', 40), [at('Map', 40), at('Piano', 43)])?.box.x).toBe(43);
  });

  it('takes the nearest of two with the same label', () => {
    expect(heldAgain(at('Up', 40), [at('Up', 55), at('Up', 41)])?.box.x).toBe(41);
  });

  it('drops the press when the button is gone or stands elsewhere', () => {
    expect(heldAgain(at('Piano', 40), [at('Map', 40)])).toBeNull();
    expect(heldAgain(at('Piano', 40), [at('Piano', 90)])).toBeNull();
  });
});
