import type Phaser from 'phaser';
import { C } from '../pixel/palette';
import { sharpIcon } from '../sharp/sharpIcons';
import { SharpImage } from '../sharp/SharpImage';

/** A sign's height over its sheet's. */
const SHARE = 0.1;
/** Its place along the sheet's top: beside each screen's Back button, on the row also clear of Kiur on the first bubble, which on the big staff stands further in. */
const LEFT = { shelf: 0.12, row: 0.065, staff: 0.086 } as const;

/** The left hand at the top left of the sheet of songs (ft_1_61 rule 18), so the student sees which hand plays; the right, the usual one, has no sign. */
export function leftHandSign(scene: Phaser.Scene, sheet: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, on: keyof typeof LEFT): SharpImage {
  const icon = sharpIcon('tool.handLeft')!;
  const size = sheet.h * SHARE;
  return new SharpImage(scene, sheet.x + sheet.w * LEFT[on], sheet.y + size * 0.25, icon, new Map([[C.white, C.ink]]), 1, size / icon.height).setName('leftHand');
}
