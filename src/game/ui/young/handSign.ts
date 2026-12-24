import type Phaser from 'phaser';
import { C } from '../pixel/palette';
import { sharpIcon } from '../sharp/sharpIcons';
import { SharpImage } from '../sharp/SharpImage';

/** A sign's height over its sheet's. */
const SHARE = 0.1;
/** Its place along the sheet's top, clear of the Back button in the corner. */
const LEFT = 0.12;

/** The left hand at the top left of the sheet of songs (ft_1_61 rule 18), so the student sees which hand plays; the right, the usual one, has no sign. */
export function leftHandSign(scene: Phaser.Scene, sheet: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): SharpImage {
  const icon = sharpIcon('tool.handLeft')!;
  const size = sheet.h * SHARE;
  return new SharpImage(scene, sheet.x + sheet.w * LEFT, sheet.y + size * 0.25, icon, new Map([[C.white, C.ink]]), 1, size / icon.height).setName('leftHand');
}
