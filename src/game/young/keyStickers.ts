import { keyColours, letterText, whiteKeyLetter, type ColourSet } from '../../core/young/colours';
import type { GameContext } from '../context';
import { hex } from '../ui/young/colourDraw';

/**
 * A young player's colours on the on-screen keys (ft_1_61 rule 10): each white key a sticker of its notes' colour, so the
 * key matches the bubble; `null` takes them off. The screen that puts them on takes them off when it closes.
 * With `letters` each key also carries its letter as the player reads it, big (the row's one octave).
 */
export function showKeyStickers(context: Pick<GameContext, 'keyboardSwitch' | 'profiles'>, set: ColourSet | null, letters = false): void {
  const colours = set === null ? null : new Map([...keyColours(set)].map(([midi, fill]) => [midi, hex(fill)]));
  const nameOf = (midi: number): string => { const letter = whiteKeyLetter(midi); return letter ? letterText(letter, context.profiles.noteNaming) : ''; };
  context.keyboardSwitch.setKeyColours(colours, letters && colours ? new Map([...colours.keys()].map((midi) => [midi, nameOf(midi)])) : null);
}
