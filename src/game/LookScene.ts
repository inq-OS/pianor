import { LOOK_CHOICES, withLook, type LookPart, type StudentLook } from '../core/character/studentLook';
import { BOOK_PAGE, bookPages } from '../core/layout/bookPages';
import { ART_DETAIL } from '../core/layout/frame';
import { lookPage } from '../core/layout/lookPage';
import { rectCentre, type Rect } from '../core/layout/rect';
import { t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { goTo, startScene, type ReturnTo } from './scenes';
import { createBitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { choiceArt, penRing, studentArt } from './ui/pixel/studentArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** The open book's cover from the screen's sides, as on the settings. */
const BOOK_EDGE = 3;
/** The student at life size, hat and all, in fine pixels: how large it may stand on the page is counted from this. */
const LIFE_ROWS = 72;
/** The shade under the student's boots, in fine pixels. */
const SHADE = { w: 130, h: 14 } as const;
/** How strongly the ring shows round a choice under the pointer, and a choice that cannot be worn with the rest. */
const RING_HOVER = 0.4;
const REFUSED = 0.25;

/** Where the page leads: a new player goes on to their room and has no Back; opened again, it goes back where it was opened. */
export interface LookData {
  returnTo?: ReturnTo;
}

/**
 * The page where a player dresses the student (ft_1_07.AC18, d154): the book whose cover took the name lies open, the
 * student on its left page over the player's name, and on the right the hats, the shirts and the hair as pictures. A
 * press puts the thing on at once and saves it; a pen's ring marks what is worn. No words but the name. What may be chosen
 * is in `core/character/studentLook`, the places in `core/layout/lookPage`.
 */
export class LookScene extends PixelScene {
  /** As on the name's page: only the player's own look is here, no rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  private returnTo: ReturnTo | null = null;
  /** The last choice could not be saved: said under the name. */
  private saveFailed = false;

  constructor() {
    super('look');
  }

  init(data?: LookData): void {
    this.returnTo = data?.returnTo ?? null;
    this.toolbarBack = this.returnTo !== null;
    this.saveFailed = false;
  }

  protected override back(): void {
    this.leave();
  }

  private leave(): void {
    if (this.returnTo) goTo(this, this.returnTo);
    else startScene(this, 'profile');
  }

  protected override bandActions(): ToolbarItem[] {
    return [this.done()];
  }

  private done(): ToolbarItem {
    return { label: t('name.done'), icon: TOOL_ICONS.tick, tooltip: t('name.done'), main: true, onClick: () => this.leave() };
  }

  protected draw(): void {
    const { profiles } = contextOf(this), look = profiles.studentLook;
    this.sky();
    const top = this.bandShown ? this.cornerStrip.rows : BOOK_EDGE;
    const foot = this.bandShown ? this.mainRows - 1 + BOOK_PAGE.foot : this.px.height - BOOK_EDGE + 1;
    const book = { x: BOOK_EDGE, y: top, w: this.px.width - 2 * BOOK_EDGE, h: foot - top };
    this.openBook(book);
    this.inkWriting = true;
    const page = lookPage(bookPages(book));

    this.shadeUnder(page.student.x, page.student.foot);
    const student = studentArt(look, Math.floor(((page.student.height * ART_DETAIL) / LIFE_ROWS) * 10) / 10);
    this.fineImage(page.student.x * ART_DETAIL - Math.round(student.width / 2), page.student.foot * ART_DETAIL - student.height, student).setName('student');
    this.label(0, page.name.y, profiles.profile.name, C.ink, { shadow: false }).centerAt(page.name.x);
    if (this.saveFailed) this.label(0, page.name.y + 9, t('settings.saveFailed'), C.redDark, { shadow: false }).centerAt(page.name.x);

    for (const r of page.rules) {
      const line = createBitmap(r.w, r.h);
      line.pixels.fill(C.umberLight);
      this.root.add(new PixelImage(this, r.x, r.y, line).setAlpha(0.6));
    }
    for (const part of Object.keys(LOOK_CHOICES) as LookPart[]) LOOK_CHOICES[part].forEach((value, i) => this.choice(part, value, page.choices[part][i]!, look));
    if (!this.bandShown) this.button({ x: this.px.width - 32, y: this.px.height - 14, width: 40, height: 16, look: 'ink', inkBox: true, iconOnly: true, ...this.done() });
  }

  /** The shade on the paper under the student's boots, so the student stands. */
  private shadeUnder(x: number, foot: number): void {
    const shade = createBitmap(SHADE.w, SHADE.h), rx = SHADE.w / 2, ry = SHADE.h / 2;
    for (let i = 0; i < shade.pixels.length; i++) if ((((i % SHADE.w) + 0.5 - rx) / rx) ** 2 + ((Math.floor(i / SHADE.w) + 0.5 - ry) / ry) ** 2 <= 1) shade.pixels[i] = C.umber;
    this.fineImage(x * ART_DETAIL - rx, foot * ART_DETAIL - Math.round(SHADE.h * 0.65), shade).setAlpha(0.35);
  }

  /** One thing to choose: its picture, the ring round it while it is worn, a fainter one under the pointer; faint and still where it may not be worn with the rest. */
  private choice(part: LookPart, value: string, box: Rect, look: StudentLook): PixelButton {
    const next = withLook(look, { [part]: value }), worn = look[part] === value;
    const w = box.w * ART_DETAIL, h = box.h * ART_DETAIL;
    const art = choiceArt(part, value, look, h - 8);
    const picture = this.fineImage(box.x * ART_DETAIL + Math.round((w - art.width) / 2), box.y * ART_DETAIL + Math.round((h - art.height) / 2), art).setAlpha(next ? 1 : REFUSED);
    const ring = this.fineImage(box.x * ART_DETAIL, box.y * ART_DETAIL, penRing(w, h)).setAlpha(worn ? 1 : RING_HOVER).setVisible(worn);
    const label = t(`look.${part}.${value}` as StringKey);
    const button = this.button({
      // the one pair not worn together (`lookAllowed`) says why it is off
      ...rectCentre(box), label, tooltip: next ? label : t(part === 'hat' ? 'look.refusedHat' : 'look.refused'), picture: createBitmap(box.w, box.h), disabled: next === null,
      onHover: (over) => { if (!worn && next && ring.active) ring.setVisible(over); },
      onClick: () => { if (next && !worn) void this.wear(next); },
    });
    button.setActive(worn);
    button.attach(picture, ring);
    return button;
  }

  private async wear(look: StudentLook): Promise<void> {
    const saved = contextOf(this).profiles.updateStudentLook(look);
    this.redraw();
    const failed = !(await saved);
    if (failed === this.saveFailed || !this.sys.isActive()) return;
    this.saveFailed = failed;
    this.redraw();
  }
}
