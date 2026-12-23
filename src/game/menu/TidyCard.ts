import type Phaser from 'phaser';
import type { TidyReason, Workset } from '../../core/progression/worksets';
import { clipToWidth } from '../../core/text/clip';
import { t } from '../../core/text/strings';
import { createBitmap, recolor, type Bitmap } from '../ui/pixel/bitmap';
import { nameIcon } from '../ui/pixel/iconId';
import { panelBitmap } from '../ui/pixel/frames';
import { C } from '../ui/pixel/palette';
import { PixelButton, PixelImage, SHARP_INK_BOX } from '../ui/pixel/PixelObjects';
import { SharpText } from '../ui/pixel/SharpText';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { namedIcon } from '../ui/sharp/namedIcon';
import { clefPrize } from '../practice/rewardNotes';
import { WORKSET_ICON, solidNumeral } from './worksetIcons';

/** One piece the tidy card offers for taking out (ft_1_65 rule 8), as the card shows it. */
export interface TidyRow {
  id: string;
  title: string;
  reason: TidyReason;
  days: number;
}

/** What the card needs from the book it is drawn over. */
export interface TidyCardHost {
  scene: Phaser.Scene;
  root: Phaser.GameObjects.Container;
  /** The screen in art pixels. */
  width: number;
  height: number;
  /** The workset being tidied. */
  n: Workset;
  rows: readonly TidyRow[];
  /** How many pieces the workset holds, and how many it holds before the card comes. */
  count: number;
  limit: number;
  /** Take one piece out of the workset. */
  out(id: string): void;
  /** Take every piece the card lists out. */
  all(): void;
  /** Close the card, nothing more taken out. */
  done(): void;
  /** Measure a sharp text's width in art pixels. */
  measure(value: string): number;
}

const PAD = 8;
const ROW = 15;
const BUTTON = 11;
const FOOT = 18;

/** A dither of ink over the book: dimmed behind the card; a press on it does nothing (only the tick closes the card). */
function dither(width: number, height: number): Bitmap {
  const bitmap = createBitmap(width, height);
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) bitmap.pixels[y * width + x] = C.ink;
  return bitmap;
}

/**
 * The tidy card (ft_1_65 rule 8), over the book when a long workset holds pieces that rest. Wordless (d312): at its head the
 * workset's numeral and how many pieces it holds over its limit; a row a piece, its reason in symbols (a gold clef when it is mastered, a play sign and 0 when it was
 * never played since put in), a clock and the days, its title, and the ribbon with a minus that takes it out; at its foot
 * the ribbon with a minus for all of them and a tick that closes the card. Returns the buttons, for the keyboard.
 */
export function drawTidyCard(host: TidyCardHost): PixelButton[] {
  const { scene, root, width, height, n, rows } = host;
  const panelWidth = Math.min(width - 24, 240);
  const left = Math.floor((width - panelWidth) / 2);
  const panelHeight = PAD + 12 + rows.length * ROW + 4 + FOOT + PAD / 2;
  const top = Math.max(6, Math.floor((height - panelHeight) / 2));
  const backdrop = new PixelImage(scene, 0, 0, dither(width, height)).setName('tidyBackdrop');
  backdrop.setInteractive();
  const panel = new PixelImage(scene, left, top, panelBitmap(panelWidth, panelHeight, 'bubble')).setName('tidyCard');
  panel.setInteractive();
  root.add([backdrop, panel]);
  // the tool icons are drawn in white for a button to colour: on the card they are written in ink
  const image = (x: number, y: number, bitmap: Bitmap, name: string, ink = true) => root.add(namedIcon(scene, x, y, ink ? recolor(bitmap, { [C.white]: C.ink }) : bitmap, root.scaleX).setName(name));
  const text = (x: number, y: number, value: string, color: number, maxWidth: number, name: string) => {
    const object = new SharpText(scene, x, y, value, { color, maxWidth }, root.scaleX).setName(name);
    root.add(object);
    return object;
  };
  const x0 = left + PAD;
  // the head: which workset, as its ribbon's numeral drawn solid beside the ribbon with a minus
  image(x0, top + PAD - 2, TOOL_ICONS.fromWorkset, 'tidyHead');
  image(x0 + TOOL_ICONS.fromWorkset.width + 3, top + PAD - 1, solidNumeral(WORKSET_ICON[n]), 'tidyWorkset');
  // why the card came: the pieces the workset holds over what it should, red while it holds too many (d312)
  text(x0 + TOOL_ICONS.fromWorkset.width + WORKSET_ICON[n].width + 10, top + PAD - 1, `${host.count}/${host.limit}`, host.count > host.limit ? C.redDark : C.panelDark, 60, 'tidyCount');
  const buttons: PixelButton[] = [];
  const right = left + panelWidth - PAD;
  rows.forEach((row, i) => {
    const y = top + PAD + 12 + i * ROW;
    let x = x0;
    // the reason: a gold clef for a mastered piece, a play sign and 0 for one never played since put in
    if (row.reason === 'mastered') {
      const clef = clefPrize('gold');
      image(x, y + Math.floor((ROW - clef.height) / 2) - 1, clef, 'tidyMastered', false);
      x += clef.width + 3;
    } else if (row.reason === 'unplayed') {
      image(x, y - 1, TOOL_ICONS.play, 'tidyUnplayed');
      text(x + TOOL_ICONS.play.width + 2, y, '0', C.panelDark, 12, 'tidyZero');
      x += TOOL_ICONS.play.width + 12;
    }
    x = Math.max(x, x0 + 22);
    // the clock and the days
    image(x, y, TOOL_ICONS.orderRecent, 'tidyClock');
    text(x + TOOL_ICONS.orderRecent.width + 2, y, String(row.days), C.panelDark, 20, 'tidyDays');
    const titleX = x + TOOL_ICONS.orderRecent.width + 22;
    const room = right - BUTTON - 4 - titleX;
    const title = clipToWidth(row.title, room, host.measure);
    text(titleX, y, title, C.ink, room, 'tidyTitle');
    buttons.push(new PixelButton(scene, root, {
      x: right - BUTTON / 2, y: y + ROW / 2 - 2, width: BUTTON, height: BUTTON, ...SHARP_INK_BOX, iconOnly: true,
      icon: TOOL_ICONS.fromWorkset, label: t('menu.outOfWorkset', { n }), tooltip: t('menu.outOfWorkset', { n }), onClick: () => host.out(row.id),
    }));
  });
  // the foot: all of them out (two ribbons with a minus), and the tick that closes the card
  const footY = top + panelHeight - PAD / 2 - FOOT / 2 - 1;
  const minus = TOOL_ICONS.fromWorkset;
  const both = createBitmap(minus.width * 2 + 2, minus.height);
  minus.pixels.forEach((p, i) => {
    const row = Math.floor(i / minus.width), col = i % minus.width;
    both.pixels[row * both.width + col] = p;
    both.pixels[row * both.width + col + minus.width + 2] = p;
  });
  nameIcon(both, 'tool.fromWorkset.all');
  buttons.push(new PixelButton(scene, root, {
    // well apart from the tick, so a press meant to keep the rest never takes them all out
    x: right - 24 - 16 - 14, y: footY, width: 28, height: FOOT - 2, ...SHARP_INK_BOX, iconOnly: true, icon: both,
    label: t('menu.tidy.all', { n }), tooltip: t('menu.tidy.all', { n }), onClick: () => host.all(),
  }));
  buttons.push(new PixelButton(scene, root, {
    x: right - 12, y: footY, width: 24, height: FOOT - 2, ...SHARP_INK_BOX, iconOnly: true, icon: TOOL_ICONS.tick,
    label: t('menu.tidy.done'), tooltip: t('menu.tidy.done'), onClick: () => host.done(),
  }));
  return buttons;
}
