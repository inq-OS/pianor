// Covers ft_Y_17 plan step 3 (the parent's phone page shows the errand pictures, the coin and the tokens as PNG files).
import { describe, expect, it } from 'vitest';
import { ERRAND_IDS, TOKEN_IDS } from '../../src/game/ui/pixel/errandArt';
import { errandExports, errandMock } from './errandSheet';

describe('errands from home on the painter\'s sheets (ft_Y_17)', () => {
  it('exports every errand picture, the errand coin and every token as a PNG file named by its id', () => {
    const files = errandExports(2);
    expect(Object.keys(files).sort()).toEqual([...ERRAND_IDS, 'errand-coin', ...TOKEN_IDS].map((id) => `${id}.png`).sort());
    for (const bytes of Object.values(files)) expect([...bytes.subarray(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG');
  });

  it('paints the kit on a mock screen of 640 x 360 fine pixels', () => {
    const mock = errandMock('kit');
    expect([mock.width, mock.height]).toEqual([640, 360]);
    expect(mock.rgba.length).toBe(640 * 360 * 4);
  });
});
