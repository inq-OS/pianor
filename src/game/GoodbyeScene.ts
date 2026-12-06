import { t } from '../core/text/strings';
import { ICONS } from './ui/pixel/iconArt';
import { scale2x } from './ui/pixel/bitmap';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { startScene } from './scenes';

/** The door is drawn this many times its size (twice, twice). */
const DOOR_GAP = 8;

/**
 * What the main menu's door leaves behind when the browser would not close the window from the page: a dark screen with the
 * door, and the one line that tells the player the window may be closed by hand (the game's server has already stopped,
 * so nothing runs behind it). Esc and Back return to the main menu, for a copy that was never stopped (the dev server).
 */
export class GoodbyeScene extends PixelScene {
  protected override framed = false;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  /** The application layer (d338): the line sharp. */
  protected override sharpText = true;

  constructor() {
    super('goodbye');
  }

  protected override back(): void {
    startScene(this, 'profiles');
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], 1).setOrigin(0, 0));
    const door = scale2x(scale2x(ICONS.quit));
    const line = this.label(0, 0, t('goodbye.close'), C.white, { maxWidth: width - 40 });
    const top = Math.floor((height - door.height - DOOR_GAP - line.height) / 2);
    this.root.add(new PixelImage(this, Math.floor((width - door.width) / 2), top, door));
    line.setPosition(Math.floor((width - line.width) / 2), top + door.height + DOOR_GAP);
  }
}
