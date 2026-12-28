import type { Bitmap } from './bitmap.ts';

/**
 * The name of an icon of the application layer (d338), kept beside its pixel bitmap: `tool.close`, `icon.settings`,
 * `setting.lines.2`. A screen of the application layer draws the sharp icon of that name (`ui/sharp/sharpIcons.ts`) in
 * place of the bitmap, and the bitmap where no sharp one is drawn yet. A copy of the bitmap in other colours (`recolor`)
 * keeps the name, with the colours it changed.
 */
export interface IconName {
  readonly id: string;
  /** The colours the copy changed from the named bitmap's, palette index to palette index. */
  readonly recolour?: ReadonlyMap<number, number>;
}

const names = new WeakMap<Bitmap, IconName>();

/** Give `bitmap` the icon name `id`; returns the bitmap. */
export function nameIcon<T extends Bitmap>(bitmap: T, id: string): T {
  names.set(bitmap, { id });
  return bitmap;
}

/** Name every bitmap of `icons` `<prefix>.<key>`; returns `icons`. */
export function nameIcons<T extends Readonly<Record<string, Bitmap>>>(prefix: string, icons: T): T {
  for (const [key, bitmap] of Object.entries(icons)) nameIcon(bitmap, `${prefix}.${key}`);
  return icons;
}

const ownColours = new WeakSet<Bitmap>();

/** A picture that says something by its colours (the note palettes): a button never tints it. Returns the bitmap. */
export function keepColours<T extends Bitmap>(bitmap: T): T {
  ownColours.add(bitmap);
  return bitmap;
}
export const keepsColours = (bitmap: Bitmap): boolean => ownColours.has(bitmap);

/** The icon name of `bitmap`, or undefined for a bitmap that is no named icon. */
export function iconNameOf(bitmap: Bitmap): IconName | undefined {
  return names.get(bitmap);
}

/** `copy` is `source` with the colours of `map` changed (`recolor`): it keeps `source`'s name, its colours changed after any change before. */
export function nameRecoloured(copy: Bitmap, source: Bitmap, map: Readonly<Record<number, number>>): void {
  const name = names.get(source);
  if (!name) return;
  const recolour = new Map(name.recolour ?? []);
  // the colours changed before go on to their new colour too
  for (const [from, to] of recolour) recolour.set(from, map[to] ?? to);
  for (const [key, to] of Object.entries(map)) if (!recolour.has(Number(key))) recolour.set(Number(key), to);
  names.set(copy, { id: name.id, recolour });
}
