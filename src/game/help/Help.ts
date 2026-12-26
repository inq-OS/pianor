import type Phaser from 'phaser';
import { helpParts, isLabelOf, type HelpPart } from '../../core/help/help';
import type { TimeStop } from '../../io/TimeStop';
import { HelpScene, type HelpSpot, type ScreenArea } from '../HelpScene';
import { hasLeft, openOverlay } from '../scenes';
import { standStill, withTopScreen } from '../standStill';
import { PixelScene } from '../ui/pixel/PixelScene';
import { areaOfPicture, areaRound, staffArea } from './areas';

/**
 * The help of whatever screen is on top (ft_1_97), by the "?" beside the gear or F1: the screen stands still under it and goes on
 * where it was. The screens only say their topic; where a thing is, is found here.
 */
export class Help {
  private busy = false;

  constructor(private readonly game: Phaser.Game, private readonly time: TimeStop) {}

  /** F1: the help of the screen on top; pressed in the help it closes it. */
  openTop(): void {
    withTopScreen(this.game, (top) => {
      if (top instanceof HelpScene) top.close('closed');
      else void this.open(top);
    });
  }

  async open(from: Phaser.Scene): Promise<void> {
    if (this.busy || !(from instanceof PixelScene) || hasLeft(from)) return;
    const topic = from.helpTopic();
    if (topic === null) return;
    this.busy = true;
    try {
      from.putPianoNotesAway();
      from.helpOpened(topic);
      const parts = helpParts(topic), doors = from.helpDoors();
      let result: number | string = 'closed';
      await standStill(from, this.time, async () => {
        result = await openOverlay(from, 'help', { topic, spots: () => spotsOf(from, parts), doors: doors.map((d) => d.label) });
      });
      if (typeof result === 'number' && !hasLeft(from)) doors[result]?.open();
    } finally {
      this.busy = false;
    }
  }
}

/** The things of `parts` in sight on `scene`, with where they are: the scene's own word first, then its staff, named pictures and buttons. */
export function spotsOf(scene: PixelScene, parts: readonly HelpPart[]): HelpSpot[] {
  const own = scene.helpAreas();
  const { width, height } = scene.scale;
  return parts.flatMap((part) => {
    const found = [own[part.id] ?? null, ...part.marks.map((mark) => (mark === '#staff' ? staffArea(scene) : mark.startsWith('#') ? pictureArea(scene, mark.slice(1)) : buttonArea(scene, mark as Exclude<typeof mark, `#${string}`>)))].filter((a): a is ScreenArea => a !== null);
    const round = areaRound(found);
    if (!round) return [];
    const area = { left: Math.max(0, round.left), top: Math.max(0, round.top), right: Math.min(width, round.right), bottom: Math.min(height, round.bottom) };
    return area.right > area.left && area.bottom > area.top ? [{ part: part.id, area }] : [];
  });
}

function buttonArea(scene: PixelScene, key: Parameters<typeof isLabelOf>[1]): ScreenArea | null {
  const button = scene.reportButtons().find((b) => b.inSight && b.words.some((words) => isLabelOf(words, key)));
  return button?.screenRect() ?? null;
}

/** Round every picture called `name`, wherever it hangs in the scene (a row of hearts is one thing). */
function pictureArea(scene: Phaser.Scene, name: string): ScreenArea | null {
  type Picture = Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.GetBounds>;
  const seek = (list: readonly Phaser.GameObjects.GameObject[]): Picture[] => list.flatMap((o) => {
    if (!(o as unknown as Phaser.GameObjects.Components.Visible).visible) return [];
    return o.name === name ? [o as Picture] : 'list' in o ? seek((o as Phaser.GameObjects.Container).list) : [];
  });
  return areaRound(seek(scene.children.list).map(areaOfPicture).filter((a) => a !== null));
}
