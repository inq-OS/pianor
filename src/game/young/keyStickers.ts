import { keyColours, type ColourSet } from '../../core/young/colours';
import type { GameContext } from '../context';
import { hex } from '../ui/young/colourDraw';

/**
 * A young player's colours on the on-screen keys (ft_1_61 rule 10): each white key a sticker of its notes' colour, so the
 * key matches the bubble; `null` takes them off. The screen that puts them on takes them off when it closes.
 */
export function showKeyStickers(context: Pick<GameContext, 'keyboardSwitch'>, set: ColourSet | null): void {
  context.keyboardSwitch.setKeyColours(set === null ? null : new Map([...keyColours(set)].map(([midi, fill]) => [midi, hex(fill)])));
}
