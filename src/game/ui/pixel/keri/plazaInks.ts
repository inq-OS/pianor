import { scenePalette } from './keriPalette.ts';

/** The colours of the plaza's picture (`plazaPicture.ts`): Keri's shared runs and the plaza's own, each dark to light. */

/** Lime and limestone: violet in its shade, cream in the sun. */
const LIME = [0x3a3262, 0x6a5e8c, 0x9a92a4, 0xbdb4a6, 0xd9cdb2, 0xf6edd0] as const;
/** The warm cobbles: plum in the shade, tan and straw in the sun. */
const TAN = [0x38243a, 0x6c4a52, 0xa27858, 0xcaa468, 0xead69c] as const;
const CRAG = [0x120c18, 0x2a2238, 0x483c54, 0x6e6072, 0x968889, 0xbdb2a5, 0xe2dcc6] as const;
const TIN = [0x161c48, 0x2a3c80, 0x4468b0, 0x78a4d4] as const;
const TILE = [0x380a16, 0x741622, 0xb42c2a, 0xd8553a] as const;
const BOARDS = [0x281c30, 0x4c3844, 0x785e56, 0xa6896c] as const;
/** The well house's blue-green boards. */
const HUT = [0x123e30, 0x26705e, 0x56a698, 0xa4d8d2] as const;
/** What lamplight falls on by night, whatever it is made of: umber to straw. */
const LAMP = [0x543230, 0x6d4436, 0x86573b, 0x9f6b41, 0xb78149, 0xce9851, 0xe3af5f] as const;
/** The runs of every picture that shows the village; a picture with runs of its own lays them after these, so the houses' painters (`plazaHouses.ts`) serve both. */
export const VILLAGE = { lime: LIME, tan: TAN, crag: CRAG, tin: TIN, tile: TILE, boards: BOARDS, hut: HUT, lamp: LAMP } as const;
export const SHARED = scenePalette(VILLAGE, ['far', 'bush', 'shingle', 'rose'], { sky: 3, burning: ['lamp'] });
export const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
