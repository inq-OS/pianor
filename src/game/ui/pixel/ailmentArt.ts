import type { AilmentPicture } from '../../../core/ailment/ailment';
import type { SkyPhase } from '../../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from './bitmap';
import { KERI_HOURS, lit } from './keri/keriPalette';
import { C } from './palette';
import { paintAilment, paintThought, paintTune, THOUGHT, type PaintedAilment, type Painting } from './paint/ailmentPictures';
import type { RgbaArt } from './PixelObjects';

/**
 * What a character is unwell with, as a thought over its head on Keri and as a mark in its rounds (ft_1_73 rule 4): the
 * picture is the character's own, never the trainer's. Painted in `paint/ailmentPictures.ts`; here it gets its light.
 */

/** What a character asks its rounds for: what ails it, or for a musician of the band (ft_1_83) the `net` hauled to a beat, the bird whose `call` is to be found, the house by `night` whose sleepers a soft tune does not wake, the old `songs` that hang in the oak, or the `bridge` that waits for its other half. */
export type AskPicture = AilmentPicture | BandPicture;
const BAND_PICTURES = ['net', 'call', 'night', 'songs', 'bridge'] as const;
type BandPicture = (typeof BAND_PICTURES)[number];
export const isBandPicture = (picture: AskPicture): picture is BandPicture => (BAND_PICTURES as readonly AskPicture[]).includes(picture);

/** How far a thought follows the light of its hour, 0 to 1: enough not to glare over a night scene, not so far that it cannot be read. */
const DIMS = 0.6;

/** A colour of the day as a thought shows it at `phase`. */
function inLight(rgb: number, phase: SkyPhase): number {
  if (phase === 'day') return rgb;
  const under = lit(rgb, KERI_HOURS[phase]);
  return [16, 8, 0].reduce((sum, bits) => {
    const from = (rgb >> bits) & 255, to = (under >> bits) & 255;
    return sum | (Math.round(from + (to - from) * DIMS) << bits);
  }, 0);
}

function coloured({ w, h, rgb }: Painting, phase: SkyPhase): RgbaArt {
  const rgba = new Uint8Array(w * h * 4), seen = new Map<number, number>();
  rgb.forEach((colour, i) => {
    if (colour < 0) return;
    const shown = seen.get(colour) ?? inLight(colour, phase);
    seen.set(colour, shown);
    rgba.set([shown >> 16, (shown >> 8) & 255, shown & 255, 255], i * 4);
  });
  return { width: w, height: h, rgba };
}

/** The picture of what ails a character, or of it made well, as a mark on a panel or in the top of its rounds. */
export const ailmentPicture = (id: PaintedAilment, well = false): RgbaArt => coloured(paintAilment(id, well), 'day');

/** The size of a thought. */
export const THOUGHT_SIZE = { w: THOUGHT.w, h: THOUGHT.h } as const;
/** The same picture in a thought, two small puffs leading down to the head under its middle, softer in the dark hours. */
export const ailmentThought = (id: AilmentPicture, well: boolean, phase: SkyPhase): RgbaArt => coloured(paintThought(paintAilment(id, well)), phase);
/** What one who waits for a tune thinks of (ft_1_95): two notes joined by their beam. */
export const tuneThought = (phase: SkyPhase): RgbaArt => coloured(paintThought(paintTune()), phase);

type Pen = (x: number, y: number, colour: number) => void;

function pictureOf(w: number, h: number, draw: (pen: Pen) => void): Bitmap {
  const bitmap = createBitmap(w, h);
  draw((x, y, colour) => { if (x >= 0 && y >= 0 && x < w && y < h) bitmap.pixels[y * w + x] = colour; });
  return bitmap;
}

/** Where the boat's rim is in its pictures. */
const RIM = 7;
/** A boat's hull, as wide as its picture. */
function hull(pen: Pen): void {
  for (let j = 0; j < 4; j++) for (let i = j; i < 13 - j; i++) pen(i, RIM + j, j === 0 ? C.brownLight : j === 3 ? C.umberDark : C.brown);
}

/** The same with one who sits in it. */
function boat(pen: Pen): void {
  hull(pen);
  for (let j = 1; j <= 4; j++) for (let i = 5; i <= 7; i++) pen(i, RIM - j, C.blueDark);
  for (let j = 5; j <= 7; j++) for (let i = 5; i <= 7; i++) pen(i, RIM - j, j === 7 ? C.blueLight : C.cream);
}

/** The boat with nothing round it, the fisherman's place on the page of the boat round (ft_1_86): rowed, lying at its anchor, or under sail; and one with nobody in it, for whoever joins in. All one size. */
export const BOAT_PICTURES = {
  rowed: pictureOf(13, 18, boat),
  empty: pictureOf(13, 18, hull),
  anchored: pictureOf(13, 18, (pen) => {
    boat(pen);
    for (let y = RIM + 4; y <= RIM + 9; y++) pen(6, y, C.umberDark);
    for (const [x, y] of [[5, 12], [7, 12], [3, 15], [9, 15], [4, 16], [8, 16], [5, 17], [6, 17], [7, 17]] as const) pen(x, y, C.umberDark);
  }),
  sails: pictureOf(13, 18, (pen) => {
    boat(pen);
    for (let y = 0; y < RIM; y++) { pen(8, y, C.umberDark); for (let x = 9; x < 9 + Math.ceil((y * 4) / 6); x++) pen(x, y, y === RIM - 1 ? C.redDark : C.red); }
  }),
} as const satisfies Readonly<Record<string, Bitmap>>;
/** Rows from the top of those pictures to the water. */
export const BOAT_WATERLINE = RIM + 3;
