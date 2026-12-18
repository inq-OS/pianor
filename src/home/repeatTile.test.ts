import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOARD_COLOUR, REPEAT_COLOURS } from '../core/errands/errands';
import { PALETTE, REPEAT_PAINT } from '../game/ui/pixel/palette';

describe("a repeating list's colour on the parent's page (ft_Y_17.AC31)", () => {
  it('ft_Y_17.AC31 the page paints each colour as the game does, its pale tint inside and the colour round it', () => {
    const css = readFileSync(new URL('./page.css', import.meta.url), 'utf8');
    const hex = (i: number) => `#${PALETTE[i]!.toString(16).padStart(6, '0')}`;
    // the repeating lists' colours, then the whiteboard's (ft_Y_17.AC40)
    expect(REPEAT_PAINT).toHaveLength(REPEAT_COLOURS + 1);
    expect(BOARD_COLOUR).toBe(REPEAT_COLOURS);
    REPEAT_PAINT.forEach(([main, , tint], c) => expect(css).toContain(`.tile.c${c} { background: ${hex(tint)}; border-color: ${hex(main)}; }`));
  });
});
