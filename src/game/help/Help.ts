import type Phaser from 'phaser';
import { helpPartKeys, helpParts, isLabelOf } from '../../core/help/help';
import { HELP_COMMON, type HelpTopic } from '../../core/help/topics';
import { fixedTextKey, t } from '../../core/text/strings';
import type { TimeStop } from '../../io/TimeStop';
import { HelpScene, type HelpSpot, type ScreenArea } from '../HelpScene';
import { hasLeft, openOverlay } from '../scenes';
import { standStill, withTopScreen } from '../standStill';
import type { PixelButton } from '../ui/pixel/PixelObjects';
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
      const doors = from.helpDoors();
      let result: number | string = 'closed';
      await standStill(from, this.time, async () => {
        result = await openOverlay(from, 'help', { topic, spots: () => spotsOf(from, topic), doors: doors.map((d) => d.label) });
      });
      if (typeof result === 'number' && !hasLeft(from)) doors[result]?.open();
    } finally {
      this.busy = false;
    }
  }
}

/** A button over more than this share of the screen is a place to press beside things (what closes a map), not a thing. */
const LARGEST = 0.3;

/**
 * Everything on `scene` that can be asked about now: first the things of its topic, found by the scene's own word, its staff, named
 * pictures and buttons; then every other button whose picture alone says too little, told of by its tooltip.
 */
export function spotsOf(scene: PixelScene, topic: HelpTopic): HelpSpot[] {
  const own = scene.helpAreas();
  const { width, height } = scene.scale;
  const named = helpParts(topic).flatMap(({ id, marks }) => {
    const round = areaRound([own[id] ?? null, ...marks.map((mark) => (mark === '#staff' ? staffArea(scene) : mark.startsWith('#') ? pictureArea(scene, mark.slice(1)) : buttonArea(scene, mark as Exclude<typeof mark, `#${string}`>)))].filter((a) => a !== null));
    if (!round) return [];
    const area = { left: Math.max(0, round.left), top: Math.max(0, round.top), right: Math.min(width, round.right), bottom: Math.min(height, round.bottom) };
    return area.right > area.left && area.bottom > area.top ? [{ part: id, says: helpPartKeys(topic, id).map((key) => t(key)), area, staff: marks.includes('#staff') }] : [];
  });
  const told = new Set<string>();
  const others = scene.helpButtons().flatMap((button) => {
    const says = button.inSight ? wordsOf(button) : null;
    // one of a kind is enough: "How hard: ..." stands by every piece
    const kind = says?.split(':')[0];
    if (says === null || kind === undefined || told.has(kind)) return [];
    const area = button.screenRect(), x = (area.left + area.right) / 2, y = (area.top + area.bottom) / 2;
    if (x < 0 || y < 0 || x > width || y > height || (area.right - area.left) * (area.bottom - area.top) > LARGEST * width * height) return [];
    if (named.some(({ staff, area: a }) => !staff && x > a.left && x < a.right && y > a.top && y < a.bottom)) return [];
    told.add(kind);
    return [{ part: `+${says}`, says: [says], area }];
  });
  return [...named.map(({ part, says, area }) => ({ part, says, area })), ...others];
}

/** What the help says of a button no topic speaks of: more than its short name where there is more, its own words where only a picture shows; null for one that says it all itself, and for a name or a title. */
function wordsOf(button: PixelButton): string | null {
  if (button.helpText !== null) return button.helpText;
  const [label, tooltip] = button.words;
  const common = HELP_COMMON.find(([key]) => button.words.some((words) => isLabelOf(words, key)));
  if (common) return t(common[1]);
  // a letter is a name (a drawer), whatever text is written so elsewhere
  if (label !== undefined && label.length < 3) return null;
  // a tooltip over words it only writes out is a title cut short
  if (button.showsWords) return tooltip !== undefined && fixedTextKey(tooltip) !== undefined ? tooltip : null;
  return tooltip || (label !== undefined && fixedTextKey(label) !== undefined ? label : null);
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
