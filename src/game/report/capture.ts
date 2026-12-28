import type Phaser from 'phaser';
import { showsName, thingName, type ReportBox, type ReportThing } from '../../core/report/playReport';
import { C, css } from '../ui/pixel/palette';
import type { PixelButton } from '../ui/pixel/PixelObjects';

/** A drawn object as Phaser keeps it, as far as its place and its words go. */
interface Drawn {
  readonly name?: string;
  readonly text?: unknown;
  readonly list?: readonly Drawn[];
  readonly width?: number;
  readonly height?: number;
  readonly letterBox?: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };
  readonly originX?: number;
  readonly originY?: number;
  getWorldTransformMatrix?(): { transformPoint(x: number, y: number): { x: number; y: number } };
}

/** A rectangle on the canvas, in its pixels. */
interface Area { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** Pictures with a player's name painted into them (the shield in the room, `shieldName`). */
const NAME_PICTURES: readonly string[] = ['shieldName', 'shieldRibbon'];

/** Where a player's name stands on the screens drawn now: every text that shows one, and the pictures it is painted into. */
export function namesDrawn(scenes: readonly { readonly children: { readonly list: readonly unknown[] } }[], names: readonly string[]): Area[] {
  const found: Area[] = [];
  const walk = (objects: readonly Drawn[]): void => {
    for (const o of objects) {
      if ((typeof o.text === 'string' && showsName(o.text, names)) || NAME_PICTURES.includes(o.name ?? '')) {
        const area = areaOf(o);
        if (area) found.push(area);
      }
      if (Array.isArray(o.list)) walk(o.list as readonly Drawn[]);
    }
  };
  for (const scene of scenes) walk(scene.children.list as readonly Drawn[]);
  return found;
}

function areaOf(o: Drawn): Area | null {
  const matrix = o.getWorldTransformMatrix?.();
  if (!matrix) return null;
  const w = o.width ?? 0, h = o.height ?? 0, ox = o.letterBox ? 0 : (o.originX ?? 0) * w, oy = o.letterBox ? 0 : (o.originY ?? 0) * h;
  // the letters may reach past the object's own size (slanted lettering), or stop short of it
  const box = { left: Math.min(0, o.letterBox?.left ?? 0), top: Math.min(0, o.letterBox?.top ?? 0), right: Math.max(w, o.letterBox?.right ?? 0), bottom: Math.max(h, o.letterBox?.bottom ?? 0) };
  const at = ([[box.left, box.top], [box.right, box.top], [box.left, box.bottom], [box.right, box.bottom]] as const).map(([x, y]) => matrix.transformPoint(x - ox, y - oy));
  const xs = at.map((p) => p.x), ys = at.map((p) => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** The screen's buttons by the keys of their texts, each where it is (shares of the canvas); none half off it. */
export function thingsDrawn(buttons: readonly PixelButton[], canvas: { readonly width: number; readonly height: number }): ReportThing[] {
  const share = (v: number, of: number) => Math.round((v / of) * 10000) / 10000;
  return buttons.flatMap((button) => {
    const { left, top, right, bottom } = button.screenRect();
    const box: ReportBox = { x: share(left, canvas.width), y: share(top, canvas.height), w: share(right - left, canvas.width), h: share(bottom - top, canvas.height) };
    return box.x < 0 || box.y < 0 || box.x + box.w > 1 || box.y + box.h > 1 ? [] : [{ name: thingName(button.labelText), box }];
  });
}

/**
 * The game's canvas after its next step, as a picture with `cover` painted over; null when the browser gives none. The picture
 * itself comes some steps later: what to cover is asked in the step it is read, while the screen it shows is still there.
 */
export function takePicture(game: Phaser.Game, cover: () => readonly Area[]): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    let covered: readonly Area[] = [];
    game.events.once('postrender', () => { covered = cover(); });
    game.renderer.snapshot((shot) => {
      if (!(shot instanceof HTMLImageElement)) return resolve(null);
      const canvas = document.createElement('canvas');
      canvas.width = shot.width;
      canvas.height = shot.height;
      const context = canvas.getContext('2d');
      if (!context) return resolve(null);
      context.drawImage(shot, 0, 0);
      context.fillStyle = css(C.lock);
      // whole blocks, a little larger than the words: no edge of a letter shows
      for (const { x, y, w, h } of covered) context.fillRect(Math.floor(x) - 4, Math.floor(y) - 4, Math.ceil(w) + 8, Math.ceil(h) + 8);
      resolve(canvas);
    });
  });
}

/** `picture` with the marks drawn on it: a red frame for each, a yellow one for a button picked. */
export function markPicture(picture: CanvasImageSource & { readonly width: number; readonly height: number }, marks: readonly ReportBox[], picked: readonly ReportBox[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(picture, 0, 0);
  const frame = (boxes: readonly ReportBox[], colour: string) => {
    for (const [width, style] of [[10, css(C.ink)], [5, colour]] as const) {
      context.lineWidth = width;
      context.strokeStyle = style;
      for (const b of boxes) context.strokeRect(b.x * canvas.width, b.y * canvas.height, b.w * canvas.width, b.h * canvas.height);
    }
  };
  frame(picked, css(C.gold));
  frame(marks, css(C.redLight));
  return canvas.toDataURL('image/png');
}
