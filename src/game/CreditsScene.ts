import { t } from '../core/text/strings';
import { shareRows } from '../core/layout/shareRows';
import { C } from './ui/pixel/palette';
import { Mascot } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { startScene } from './scenes';

const MARGIN = 24;
/** Under the top left corner vine's arm, as on the main menu. */
const TITLE_Y = 14;
/** The five paragraphs: the first starts at FIRST_Y, one every PARAGRAPH_STEP, wrapped at most this wide. */
const FIRST_Y = 42;
const PARAGRAPH_STEP = 23;
const TEXT_MAX_WIDTH = 260;
/** Kiur in the top right corner (24 art pixels wide), under and left of the corner vine. */
const MASCOT_WIDTH = 24;
const MASCOT_Y = 16;
const MASCOT_RIGHT = 20;
/** With the band: the title, and the first paragraph's top; the paragraphs share out the card under it (`shareRows`). */
const BAND_TITLE_Y = 5;
const BAND_FIRST_Y = 32;
/** The card's foot is kept this many rows clear of writing, its torn edge and a line's descenders. */
const BAND_CARD_FOOT = 10;
const PARAGRAPHS = 5;
/** Back at the bottom left: centre this far above the bottom. */

/**
 * Who made what: the piano recordings (CC BY 3.0 asks for this credit), the pictures, and the source of Keri's map (the
 * Maa- ja Ruumiamet open data licence asks for it; docs/keri.md section 1, ft_1_18.AC2).
 */
export class CreditsScene extends PixelScene {
  /** No player here yet (d088): the toolbar shows no name, rank, XP or settings. */
  /** The application layer (d338): its words in the sharp text, not the pixel font. */
  protected override sharpText = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;

  protected override back(): void {
    startScene(this, 'profiles');
  }

  constructor() {
    super('credits');
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    // the credits on a card on the desk, written in ink, the title on a ribbon
    // with the band (ft_1_20) the card stands higher and the title right of the door; the paragraphs share out the card
    // under the title, however tall the main area is
    const band = this.bandShown;
    const top = band ? 2 : 6;
    const cardH = this.px.height - 2 * top;
    const shared = shareRows(BAND_FIRST_Y, top + cardH - BAND_CARD_FOOT - BAND_FIRST_Y, PARAGRAPHS);
    const [titleY, firstY, step] = band ? [BAND_TITLE_Y, BAND_FIRST_Y, shared.step] : [TITLE_Y, FIRST_Y, PARAGRAPH_STEP];
    this.parchmentCard({ x: 12, y: top, w: width - 24, h: cardH }, 4);
    this.inkWriting = true;
    const title = this.label(this.titleX(MARGIN), titleY, t('credits.title'), C.gold, { big: true });
    this.ribbon({ x: title.x, y: title.y, w: title.width * 2, h: title.height * 2 });
    this.root.bringToTop(title);
    const wrap = Math.min(width - 2 * MARGIN, TEXT_MAX_WIDTH);
    const lines = [[t('menu.credits'), C.white], [t('credits.band'), C.white], [t('credits.art'), C.white], [t('credits.map'), C.white], [t('credits.thanks'), C.dim]] as const;
    lines.forEach(([text, colour], i) => {
      const label = this.label(MARGIN, firstY + i * step, text, colour, { maxWidth: wrap });
      // with the band each paragraph stands in the middle of its share of the card
      if (band) label.y = Math.round(firstY + i * step + Math.max(0, step - label.height) / 2);
    });
    const mascot = this.own(new Mascot(this, this.root, width - MASCOT_RIGHT - MASCOT_WIDTH, MASCOT_Y));
    mascot.setMood('cheer');
  }
}
