import { scenePalette } from './keriPalette.ts';

/**
 * The colours of the island map's top half (`mapTopPicture.ts`), each run dark to light. The map is a chart, so it keeps
 * a sea and a turf of its own (art-direction rule 27): the deep saturated blue, the near-white shallows and the dark
 * olive land of the 1991 game's island maps.
 */
const OWN = {
  water: [0x15306e, 0x204c9c, 0x2e6abc, 0x4490d4, 0x6cb8e4, 0xa4dcf2, 0xe2f6fa],
  /** The shoal over the tail: the sea's own blue at its edge, pale cobbles seen through a hand of water in its middle. */
  shoal: [0x3478b0, 0x68a4c0, 0xa2c4c2, 0xd4d6be, 0xf2ead0],
  turf: [0x0d1610, 0x1a2a18, 0x2b421b, 0x425e27, 0x5f8036, 0x88a54c, 0xbcc472],
  cliff: [0x160e12, 0x341d1c, 0x5a392a, 0x86603e, 0xb28e60, 0xe0c698],
  lime: [0x5c5474, 0x958f98, 0xc2bbaa, 0xe6dec4, 0xfaf4de],
  crag: [0x1c1626, 0x2c2538, 0x4c4256, 0x746878, 0x9c908e, 0xd0c8b6],
  tin: [0x141c46, 0x28407e, 0x4470ae, 0x78a6d2],
  red: [0x300a16, 0x6c1620, 0xae2c28, 0xd8553a],
  boards: [0x2a1c28, 0x4a3640, 0x785c50, 0xa88a68, 0xccbca0],
  ochre: [0x9a6432, 0xd8a24a, 0xe6c88e],
  hut: [0x2a7462, 0x7cbeb0],
  thatch: [0x6e4a2a, 0xa87c38, 0xd2ac50, 0xe0c88c],
  /** What an open fire lights in the dark: its own light, no hour changes it. */
  firelit: [0x38361c, 0x524622, 0x6c5828, 0x826432, 0x9a7836, 0xb08c3e, 0xc8a04c, 0xe0b460],
} as const;
export const INKS = scenePalette(OWN, [], { burning: ['firelit'], ownSea: true });
export const R = INKS.run, F = INKS.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
