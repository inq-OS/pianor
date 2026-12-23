import type Phaser from 'phaser';
import type { Bitmap } from '../pixel/bitmap';
import { iconNameOf } from '../pixel/iconId';
import { PixelImage } from '../pixel/PixelObjects';
import { iconColours } from './shapes';
import { SharpImage } from './SharpImage';
import { sharpIcon } from './sharpIcons';

/** `icon` at (x, y) in its own colours, drawn sharp where its name has a sharp shape (d338), else its pixel bitmap; `zoom` as `SharpImage`'s. Not yet added to a container. */
export function namedIcon(scene: Phaser.Scene, x: number, y: number, icon: Bitmap, zoom: number): PixelImage | SharpImage {
  const name = iconNameOf(icon);
  const shape = name ? sharpIcon(name.id) : null;
  return name && shape ? new SharpImage(scene, x, y, shape, iconColours(icon, icon, name.recolour), zoom) : new PixelImage(scene, x, y, icon);
}
