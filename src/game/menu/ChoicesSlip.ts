import type Phaser from 'phaser';
import { WORKSETS, type Workset } from '../../core/progression/worksets';
import type { Rect } from '../../core/layout/rect';
import { t } from '../../core/text/strings';
import { recolor, type Bitmap } from '../ui/pixel/bitmap';
import { panelBitmap } from '../ui/pixel/frames';
import { C } from '../ui/pixel/palette';
import { PixelButton, type PixelButtonOptions, PixelImage, SHARP_INK_BOX } from '../ui/pixel/PixelObjects';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { namedIcon } from '../ui/sharp/namedIcon';
import { WORKSET_ICON } from './worksetIcons';

/** One choice of the slip that is no workset. */
export interface SlipTool {
  label: string;
  look: Partial<PixelButtonOptions>;
  /** What holds is filled with ink. */
  active?: boolean;
  onClick: () => void;
}

export interface ChoicesSlipHost {
  scene: Phaser.Scene;
  root: Phaser.GameObjects.Container;
  /** The screen's width in art pixels: the slip goes from its button toward the screen's middle. */
  width: number;
  /** The centre of the button that opened the slip. */
  outer: { x: number; y: number };
  /** The size of a choice, in art pixels. */
  size: number;
  /** The choices before the worksets, from left to right; at least one. */
  tools: readonly SlipTool[];
  /** Whether the piece is in a workset, and the press on it. */
  inside: (n: Workset) => boolean;
  toggle: (n: Workset, inside: boolean) => void;
}

/**
 * The slip the three dots of a piece open (ft_1_12.AC18, ft_1_59 rule 9), beside them on either page: the piece's own choices,
 * then a ribbon and the worksets 1, 2 and 3 (ft_1_65 rule 4). Returns the buttons, for the screen to own, and the slip's box.
 */
export function drawChoicesSlip(host: ChoicesSlipHost): { tools: PixelButton[]; sets: Map<Workset, PixelButton>; box: Rect } {
  const { scene, root, outer, size } = host;
  const tools = host.tools.length, step = size + 3, inward = outer.x < host.width / 2 ? 1 : -1;
  // the worksets stand apart, a ribbon before them saying what 1, 2 and 3 are
  const ribbon: Bitmap = recolor(TOOL_ICONS.toWorkset, { [C.white]: C.umberDeep }), apart = ribbon.width + 5;
  const span = (tools + WORKSETS.length - 1) * step + apart, near = outer.x + inward * (step + 4), first = inward === 1 ? near : near - span;
  const box = { x: Math.round(first - size / 2 - 3), y: Math.round(outer.y - size / 2 - 3), w: span + size + 6, h: size + 6 };
  const slip = new PixelImage(scene, box.x, box.y, panelBitmap(box.w, box.h, 'bubble')).setName('worksetSlip');
  slip.setInteractive(); // a press between the choices never reaches the card under it
  root.add(slip);
  root.add(namedIcon(scene, Math.round(first + (tools - 1) * step + size / 2 + 4), Math.round(outer.y - ribbon.height / 2), ribbon, root.scaleX).setName('worksetSign'));
  let place = 0;
  const choice = (label: string, look: Partial<PixelButtonOptions>, active: boolean, onClick: () => void): PixelButton => {
    const x = first + place * step + (place < tools ? 0 : apart);
    place++;
    const button = new PixelButton(scene, root, { x, y: outer.y, width: size, height: size, label, ...SHARP_INK_BOX, ...look, onClick });
    button.setActive(active);
    return button;
  };
  const own = host.tools.map((tool) => choice(tool.label, tool.look, tool.active === true, tool.onClick));
  const sets = new Map(WORKSETS.map((n) => {
    const inside = host.inside(n);
    return [n, choice(t(inside ? 'menu.outOfWorkset' : 'menu.intoWorkset', { n }), { icon: WORKSET_ICON[n], iconOnly: true, inkFilled: true }, inside, () => host.toggle(n, inside))] as const;
  }));
  return { tools: own, sets, box };
}
