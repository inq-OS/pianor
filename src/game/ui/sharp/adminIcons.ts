import { C } from '../pixel/palette';
import { arc, ellipse, line, loop, pt, polygon, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The sharp icons of the admin, teacher and name screens (d338): flat shapes of one line weight, each in its pixel icon's box
 * and colours (`toolArt.ts`, `sprites.ts`), registered in `sharpIcons.ts` by the pixel icon's name. Drawn for this project
 * after the pixel icons, as the others (`iconShapes.ts`; AX-3 provisional, own shapes over a pack, d084). Stars, ranks, items and
 * coins stay pixel art (d338), so the player's star beside a name is not here.
 */
const W = C.white;
const K = C.ink;
const LINE = 1.25;

const icon = (width: number, height: number, parts: SharpPart[]): SharpIcon => ({ width, height, parts });
const dot = (cx: number, cy: number, r: number, fill: number): SharpPart => ellipse(cx, cy, r, r, { fill });

/** An arrow head at `tip` pointing the way `angle` says (radians, clockwise from three o'clock), `size` long. */
function head(tipX: number, tipY: number, angle: number, size: number, fill: number): SharpPart {
  const at = (a: number, r: number) => pt(tipX - r * Math.cos(angle + a), tipY - r * Math.sin(angle + a));
  return polygon([pt(tipX, tipY), at(0.55, size), at(-0.55, size)], fill);
}

/** A head: dark hair over a face with two eyes and a mouth. */
function person(): SharpIcon {
  return icon(10, 9, [
    ellipse(5, 4.5, 4.5, 4.5, { fill: K }),
    ellipse(5, 5.6, 3.6, 3.1, { fill: C.skin }),
    dot(3.4, 4.9, 0.65, K), dot(6.6, 4.9, 0.65, K),
    line([pt(4.1, 6.9), pt(5.9, 6.9)], 0.8, K, 'butt'),
  ]);
}

/** A mortarboard: a white board over its cap, a gold tassel hanging from its corner. */
function teacherHat(): SharpIcon {
  return icon(12, 8, [
    polygon([pt(2.6, 4), pt(6, 5.6), pt(9.4, 4), pt(9.4, 6.8), pt(6, 8), pt(2.6, 6.8)], W),
    polygon([pt(6, 0.2), pt(11.7, 2.7), pt(6, 5.2), pt(0.3, 2.7)], W),
    line([pt(11.1, 2.9), pt(11.1, 6.3)], 1, C.gold, 'butt'),
    dot(11.1, 6.9, 0.85, C.gold),
  ]);
}

/** A curled arrow: the piece again. */
function link(): SharpIcon {
  return icon(7, 7, [arc(3.5, 3.4, 2.7, Math.PI, 2 * Math.PI + 0.3, LINE, W), head(5.4, 6.6, Math.PI / 2, 2.3, W)]);
}

/** A box with an arrow out of its corner: this leaves the game for a page in the browser. */
function external(): SharpIcon {
  return icon(7, 7, [
    line([pt(2.6, 2.5), pt(0.6, 2.5), pt(0.6, 6.4), pt(6.4, 6.4), pt(6.4, 4.3)], LINE, W, 'butt'),
    line([pt(3.2, 3.8), pt(5.9, 1.1)], LINE, W),
    polygon([pt(3.9, 0), pt(7, 0), pt(7, 3.1)], W),
  ]);
}

/** Three piano keys, the middle one pressed. */
function keyLight(): SharpIcon {
  return icon(7, 7, [
    loop([pt(0.5, 0.5), pt(6.5, 0.5), pt(6.5, 6.5), pt(0.5, 6.5)], 1, W),
    line([pt(2.5, 0.5), pt(2.5, 3)], 1, W, 'butt'),
    line([pt(4.5, 0.5), pt(4.5, 3)], 1, W, 'butt'),
    rect(2, 3, 3, 3.5, W),
  ]);
}

const plus = (): SharpIcon => icon(7, 7, [line([pt(3.5, 0.4), pt(3.5, 6.6)], LINE, W, 'butt'), line([pt(0.4, 3.5), pt(6.6, 3.5)], LINE, W, 'butt')]);

/** A pen laid slanting: the name written again. */
function rename(): SharpIcon {
  return icon(7, 7, [line([pt(2.6, 4.4), pt(6.1, 0.9)], 1.8, W, 'butt'), polygon([pt(0.4, 6.6), pt(1.6, 3.7), pt(3.3, 5.4)], W)]);
}

/** Four arrows out of a centre: move it. */
function move(): SharpIcon {
  const arms: SharpPart[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 - Math.PI / 2;
    arms.push(line([pt(3.5 + 0.7 * Math.cos(a), 3.5 + 0.7 * Math.sin(a)), pt(3.5 + 2.5 * Math.cos(a), 3.5 + 2.5 * Math.sin(a))], 1, W, 'butt'), head(3.5 + 3.5 * Math.cos(a), 3.5 + 3.5 * Math.sin(a), a, 1.6, W));
  }
  return icon(7, 7, arms);
}

/** A note with a pen across its stem: write the part. */
function write(): SharpIcon {
  return icon(10, 8, [
    line([pt(3.5, 0.2), pt(3.5, 5.6)], 1, W, 'butt'),
    ellipse(2.3, 6.5, 2.1, 1.4, { fill: W }),
    line([pt(6.4, 5.1), pt(9.3, 1.5)], 1.7, W, 'butt'),
    polygon([pt(5.1, 6.6), pt(5.7, 4.2), pt(7.4, 5.7)], W),
  ]);
}

/** An open tray with an arrow down into it. */
function importFile(): SharpIcon {
  return icon(9, 9, [
    line([pt(0.6, 4.3), pt(0.6, 8.4), pt(8.4, 8.4), pt(8.4, 4.3)], LINE, W, 'butt'),
    line([pt(4.5, 0), pt(4.5, 4.4)], LINE, W, 'butt'),
    polygon([pt(1.8, 3.3), pt(7.2, 3.3), pt(4.5, 6.3)], W),
  ]);
}

/** An open tray with an arrow up out of it. */
function exportFile(): SharpIcon {
  return icon(9, 9, [
    line([pt(0.6, 4.3), pt(0.6, 8.4), pt(8.4, 8.4), pt(8.4, 4.3)], LINE, W, 'butt'),
    line([pt(4.5, 2.5), pt(4.5, 6.6)], LINE, W, 'butt'),
    polygon([pt(4.5, 0), pt(7.2, 3), pt(1.8, 3)], W),
  ]);
}

/** A bin: a lid with its handle over a body with two ribs. */
function trash(): SharpIcon {
  return icon(8, 8, [
    line([pt(2.4, 1.3), pt(2.4, 0.6), pt(5.6, 0.6), pt(5.6, 1.3)], 1, W, 'butt'),
    line([pt(0, 1.9), pt(8, 1.9)], 1.2, W, 'butt'),
    loop([pt(1.5, 3.5), pt(6.5, 3.5), pt(6.5, 7.5), pt(1.5, 7.5)], 1, W),
    line([pt(3.2, 4.6), pt(3.2, 6.6)], 0.9, W, 'butt'),
    line([pt(4.8, 4.6), pt(4.8, 6.6)], 0.9, W, 'butt'),
  ]);
}

/** A key with a cross, pointing left: delete the last letter. */
function backspace(): SharpIcon {
  return icon(12, 9, [
    loop([pt(3.7, 0.6), pt(11.4, 0.6), pt(11.4, 8.4), pt(3.7, 8.4), pt(0.7, 4.5)], 1, W),
    line([pt(5.2, 2.9), pt(8.6, 6.1)], 1, W),
    line([pt(8.6, 2.9), pt(5.2, 6.1)], 1, W),
  ]);
}

/** A line graph rising over a gold dotted line, on its axes. */
function learnGraph(): SharpIcon {
  return icon(11, 10, [
    line([pt(0.6, 0), pt(0.6, 9.4), pt(11, 9.4)], 1, W, 'butt'),
    ...[1.6, 3.6, 5.6, 7.6, 9.6].map((x) => dot(x, 7.5, 0.55, C.gold)),
    line([pt(1.4, 6.4), pt(4.4, 3.4), pt(6.4, 5.4), pt(10.3, 1.5)], LINE, W),
  ]);
}

/** A to B: the section, its two bars round an arrow. */
function section(): SharpIcon {
  return icon(18, 9, [
    text('A', 2.2, 2, 5, W),
    line([pt(5, 0.4), pt(5, 8.6)], 1, W, 'butt'),
    line([pt(6.8, 4.5), pt(11.2, 4.5)], 1, W, 'butt'),
    polygon([pt(9.6, 2.7), pt(12.2, 4.5), pt(9.6, 6.3)], W),
    line([pt(13, 0.4), pt(13, 8.6)], 1, W, 'butt'),
    text('B', 15.8, 2, 5, W),
  ]);
}

/** A padlock: its shackle over a body with a keyhole. */
function lock(): SharpIcon {
  return icon(9, 10, [
    arc(4.5, 3.6, 3, Math.PI, 2 * Math.PI, 1.2, K),
    line([pt(1.5, 3.6), pt(1.5, 5)], 1.2, K, 'butt'),
    line([pt(7.5, 3.6), pt(7.5, 5)], 1.2, K, 'butt'),
    rect(0, 4, 9, 6, K, 0.8),
    rect(1, 5, 7, 4, C.dim, 0.3),
    rect(4, 6, 1, 2.2, K),
  ]);
}

/** Registered in `sharpIcons.ts`: by the name of the pixel icon each replaces (`iconId.ts`). */
export const ADMIN_ICONS: Readonly<Record<string, () => SharpIcon>> = {
  'tool.head': person,
  'tool.teacherHat': teacherHat,
  'tool.link': link,
  'tool.external': external,
  'tool.keyLight': keyLight,
  'tool.add': plus,
  'tool.rename': rename,
  'tool.move': move,
  'tool.write': write,
  'tool.importFile': importFile,
  'tool.exportFile': exportFile,
  'tool.trash': trash,
  'tool.backspace': backspace,
  'tool.learnGraph': learnGraph,
  'tool.section': section,
  'sprite.lock': lock,
};
