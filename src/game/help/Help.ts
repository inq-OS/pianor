import type Phaser from 'phaser';
import { helpPartKeys, helpParts, isLabelOf } from '../../core/help/help';
import { HELP_COLOURS, HELP_COMMON, type HelpTopic } from '../../core/help/topics';
import { colourWords } from '../../core/text/colourWords';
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
  const { width, height } = scene.scale, colours = scene.helpColours();
  const named = helpParts(topic).flatMap(({ id, marks }) => {
    const [first, ...alike] = [own[id] ?? null].flat();
    const found = marks.map((mark) => (mark === '#staff' ? [staffArea(scene)] : mark.startsWith('#') ? [mark === '#gap' ? gapArea(scene) : pictureArea(scene, (name) => name === mark.slice(1))] : buttonAreas(scene, mark as Exclude<typeof mark, `#${string}`>)));
    const round = areaRound([first ?? null, ...found.map((areas) => areas[0] ?? null)].filter((a) => a !== null));
    // one button of many with the same words (play, by every song): each is lit
    if (found.length === 1) alike.push(...found[0]!.slice(1));
    if (!round) return [];
    const area = { left: Math.max(0, round.left), top: Math.max(0, round.top), right: Math.min(width, round.right), bottom: Math.min(height, round.bottom) };
    return area.right > area.left && area.bottom > area.top ? [{ part: id, says: [...helpPartKeys(topic, id), ...(colours && marks.includes('#staff') ? [HELP_COLOURS[colours]] : [])].map((key) => t(key, colourWords())), area, alike: alike.filter((a) => a !== null), staff: marks.includes('#staff') }] : [];
  });
  const others = new Map<string, HelpSpot & { alike: ScreenArea[] }>();
  for (const button of scene.helpButtons()) {
    const says = button.inSight ? wordsOf(button) : null;
    // one line for all of a kind: "How hard: ..." stands by every piece
    const kind = says?.split(':')[0];
    if (says === null || kind === undefined) continue;
    const area = button.screenRect(), x = (area.left + area.right) / 2, y = (area.top + area.bottom) / 2;
    if (x < 0 || y < 0 || x > width || y > height || (area.right - area.left) * (area.bottom - area.top) > LARGEST * width * height) continue;
    if (named.some(({ staff, area: one, alike }) => !staff && [one, ...alike].some((a) => x > a.left && x < a.right && y > a.top && y < a.bottom))) continue;
    const before = others.get(kind);
    if (before) before.alike.push(area);
    else others.set(kind, { part: `+${says}`, says: [says], area, alike: [] });
  }
  return [...named.map(({ part, says, area, alike }) => ({ part, says, area, alike })), ...others.values()];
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

function buttonAreas(scene: PixelScene, key: Parameters<typeof isLabelOf>[1]): ScreenArea[] {
  return scene.reportButtons().filter((b) => b.inSight && b.words.some((words) => isLabelOf(words, key))).map((b) => b.screenRect());
}

/** The empty box a note is asked for (`MendScene.drawSlots`): the next one while the student plays, else the first. */
const gapArea = (scene: Phaser.Scene): ScreenArea | null =>
  pictureArea(scene, (name) => /^gap:.*:next$/u.test(name)) ?? pictureArea(scene, (name) => name === 'gap:0');

/** Round every picture whose name `fits`, wherever it hangs in the scene (a row of hearts is one thing). */
function pictureArea(scene: Phaser.Scene, fits: (name: string) => boolean): ScreenArea | null {
  type Picture = Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.GetBounds>;
  const seek = (list: readonly Phaser.GameObjects.GameObject[]): Picture[] => list.flatMap((o) => {
    if (!(o as unknown as Phaser.GameObjects.Components.Visible).visible) return [];
    return fits(o.name) ? [o as Picture] : 'list' in o ? seek((o as Phaser.GameObjects.Container).list) : [];
  });
  return areaRound(seek(scene.children.list).map(areaOfPicture).filter((a) => a !== null));
}
