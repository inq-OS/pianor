import { describe, expect, it } from 'vitest';
import type { PlaceKind } from '../../core/world/placeKind';
import { ACTORS, CHARACTERS, WANDERER_RULES } from '../adventure/scenesData';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { POSTCARD, postcard } from './postcard';

const PLACES: readonly PlaceKind[] = ['water', 'nature', 'village'];
const at = ({ rgba }: RgbaArt, x: number, y: number) => [...rgba.slice((y * POSTCARD.w + x) * 4, (y * POSTCARD.w + x) * 4 + 4)].join();

describe('postcard', () => {
  it('ft_1_66.AC14 shows everybody who can stand in a scene, each unlike the others', () => {
    const who = [...new Set([...CHARACTERS.values(), ...WANDERER_RULES.wanderers].map(({ actor }) => actor))];
    const cards = [null, ...who.map((id) => ACTORS.get(id)!)].map((actor) => postcard(actor, ['nature']));
    for (const { width, height } of cards) expect({ w: width, h: height }).toEqual(POSTCARD);
    expect(new Set(cards.map(({ rgba }) => rgba.join())).size).toBe(who.length + 1);
  });

  it('ft_1_66.AC14 shows the kind of place behind them, inside the same white edge', () => {
    const cards = PLACES.map((kind) => postcard([...ACTORS.values()][0]!, [kind]));
    expect(new Set(cards.map(({ rgba }) => rgba.join())).size).toBe(PLACES.length);
    expect(new Set(cards.map((card) => at(card, 1, 20))).size).toBe(1);
  });
});
