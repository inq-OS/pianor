import Phaser from 'phaser';
import { STAFF_FONT } from './staffFont';

/** In staff spaces: the tag's height, the arrow's half and the room inside the tag. */
export const OCTAVE_TAG = { height: 1.6, arrow: 0.45, pad: 0.3 } as const;

/**
 * The octave sign in its tag (ft_1_89 rule 7): 8 (15 for two octaves) and an arrow the way to the key. An instruction, so
 * never bare as the 8 beside a wrong key is, and on paper of its own, as a slur may pass behind it. From `left` on around
 * `y`, in screen pixels; `space` is a staff space. Returns what was drawn, for its owner to keep and destroy, and the tag's `width`.
 */
export function drawOctaveTag(scene: Phaser.Scene, left: number, y: number, octaves: number, { space, ink, paper, line }: { space: number; ink: string; paper: number; line: number }): { text: Phaser.GameObjects.Text; tag: Phaser.GameObjects.Graphics; width: number } {
  const h = OCTAVE_TAG.height * space, pad = OCTAVE_TAG.pad * space, a = OCTAVE_TAG.arrow * space;
  const text = scene.add.text(left + pad, y, String(7 * Math.abs(octaves) + 1), { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(space * 1.3)}px`, color: ink }).setOrigin(0, 0.5).setDepth(1);
  const tag = scene.add.graphics();
  const colour = Phaser.Display.Color.HexStringToColor(ink).color;
  const ax = left + pad + text.width + 0.25 * space + a, tip = octaves > 0 ? -a : a;
  tag.fillStyle(paper, 1).fillRoundedRect(left, y - h / 2, ax + a + pad - left, h, 0.35 * space);
  tag.lineStyle(line, colour, 1).strokeRoundedRect(left, y - h / 2, ax + a + pad - left, h, 0.35 * space);
  tag.fillStyle(colour, 1).fillTriangle(ax - a, y - tip, ax + a, y - tip, ax, y + tip);
  return { text, tag, width: ax + a + pad - left };
}
