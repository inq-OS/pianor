import type { StringKey } from '../core/text/strings';
import { t } from '../core/text/strings';
import type { PasswordLock } from '../io/admin/passwordLock';
import { REGISTER } from '../core/layout/register';
import { createBitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { openSecretField, typingInto } from './ui/secretField';

const MARGIN = 12;
const TITLE_Y = 6;
const HINT_Y = 32;
/** The name of each box; the box itself is a line under it. */
const FIELD_Y = [58, 87, 116];
const LABEL_KEYS = ['adminPassword.old', 'adminPassword.new', 'adminPassword.repeat'] as const;
const STATUS_Y = 150;
const BUTTON_Y = 168;
const BUTTON_HEIGHT = 14;
const BUTTON_WIDTH = 120;
const MAX_LENGTH = 32;
/** A box to write a password in (layout cells). */
const FIELD_WIDTH = 110;
/** The see-through field a tablet's keyboard types into, over the box being written in (read by the tests). */
export const PASSWORD_CHANGE_INPUT_ID = 'password-change-field';

/**
 * Change a password (the teacher's own, d140): the old password, then the new one twice. Tab moves to the next box, Enter saves
 * (on the last box), Esc goes back. A refused change says why and changes nothing. Typed with the laptop keyboard, shown as stars.
 */
export abstract class PasswordChangeScene extends PixelScene {
  /** No player here yet (d088): the toolbar shows no name, rank, XP or settings. */
  /** The application layer (d338): its words in the sharp text, not the pixel font. */
  protected override sharpText = true;
  protected override pianoNavigation = true;
  protected override toolbarPlayer = false;
  /** Written in the teacher's register (d145): the boxes on the left page, the hint and what went wrong on the right. */
  protected inRegister = false;
  private fields: [string, string, string] = ['', '', ''];
  private active = 0;
  private status = '';
  private saving = false;
  /**
   * One see-through password field over the box being written in: a tap on the screen focuses it and brings up a tablet's or
   * phone's own keyboard; it holds the active box's text, and Enter on that keyboard moves to the next box.
   */
  private field: HTMLInputElement | null = null;

  /** The lock whose password is changed, and the heading. */
  protected abstract lock(): PasswordLock;
  protected abstract readonly titleKey: StringKey;
  /** Keeps the screen behind its lock (`guardLocked`), at the end of `create`. */
  protected abstract guard(): void;
  /** The line under the heading. */
  protected hintKey: StringKey = 'adminPassword.hint';
  /** False when there is no password yet (a player's first, ft_1_07): the old password's box is left out. */
  protected askOld = true;

  /** One more action under the boxes (a band action with the band), such as removing the password; none by default. */
  protected extra(): ToolbarItem[] {
    return [];
  }

  /** What is typed in the old password's box. */
  protected oldTyped(): string {
    return this.fields[0];
  }

  /** Says the old password was wrong on the status line, and empties only its box, where typing goes next. */
  protected refused(status: string): void {
    this.status = status;
    this.fields[0] = '';
    this.active = 0;
    this.redraw();
  }

  /** The first box shown: the old password's, or the new one's when it is not asked. */
  private first(): number {
    return this.askOld ? 0 : 1;
  }

  protected override bandActions(): ToolbarItem[] {
    return this.extra();
  }

  init(): void {
    this.fields = ['', '', ''];
    this.active = this.first();
    this.status = '';
    this.saving = false;
  }

  override create(): void {
    // the field first, so the first drawing lays it over the box
    this.makeField();
    super.create();
    this.onWindowKey((event) => this.key(event));
    this.guard();
  }

  private makeField(): void {
    const field = openSecretField(this, {
      id: PASSWORD_CHANGE_INPUT_ID,
      label: t(this.titleKey),
      onInput: (value) => {
        this.fields[this.active] = value.slice(0, MAX_LENGTH);
        this.redraw();
      },
      relayout: () => this.redraw(),
    });
    field.maxLength = MAX_LENGTH;
    this.field = field;
    this.events.once('shutdown', () => { if (this.field === field) this.field = null; });
  }

  /** The field holds the active box's text and lies over it, `w` wide at layout cells x, y, `h` high. */
  private placeField(x: number, y: number, w: number, h: number): void {
    const field = this.field;
    if (!field) return;
    if (field.value !== this.fields[this.active]) field.value = this.fields[this.active]!;
    field.setAttribute('enterkeyhint', this.active < 2 ? 'next' : 'done');
    this.placeOver(field, x, y, w, h);
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    if (this.inRegister) {
      this.drawInRegister();
      return;
    }
    const w = width - 2 * MARGIN;
    this.label(this.titleX(MARGIN), TITLE_Y, t(this.titleKey), C.gold, { big: true });
    this.label(MARGIN, HINT_Y, t(this.hintKey), C.dim, { maxWidth: w });
    LABEL_KEYS.forEach((key, i) => {
      if (i < this.first()) return;
      const y = FIELD_Y[i - this.first()]!;
      this.label(MARGIN, y, t(key), i === this.active ? C.white : C.dim, { maxWidth: w });
      const box = y + REGISTER.row;
      // a plain light ground under the ink box, which is drawn for a page
      const ground = createBitmap(FIELD_WIDTH, REGISTER.row - 2);
      ground.pixels.fill(C.cream);
      this.root.add(new PixelImage(this, MARGIN - 3, box - 1, ground));
      this.passwordBox(MARGIN, box, FIELD_WIDTH, i);
    });
    if (this.status) this.label(MARGIN, STATUS_Y, this.status, C.dim, { maxWidth: w });
    if (!this.bandShown) this.extra().forEach((item, i) => this.button({ x: MARGIN + BUTTON_WIDTH / 2 + i * (BUTTON_WIDTH + MARGIN), y: BUTTON_Y, width: BUTTON_WIDTH, height: BUTTON_HEIGHT, ...item }));
  }

  /**
   * The register's pages, ruled, a line of writing to a ruled line: on the left the heading, then each box's name and the box
   * to write in under it, the one being written in red; the hint and what went wrong on the right.
   */
  private drawInRegister(): void {
    const book = this.register();
    const { left, right, top } = book;
    const line = (k: number) => top + k * REGISTER.row;
    this.ruleToFoot(book, line(1));
    const title = this.ruledText(left, top, t(this.titleKey), C.gold);
    const hint = this.ruledText(right, top, t(this.hintKey), C.dim);
    LABEL_KEYS.forEach((key, i) => {
      if (i < this.first()) return;
      const at = line(title + 2 * (i - this.first()));
      this.label(left.x, at, t(key), C.umberDark, { maxWidth: left.w });
      this.passwordBox(left.x, at + REGISTER.row, Math.min(left.w, FIELD_WIDTH), i);
    });
    if (this.status) this.ruledText(right, line(hint + 1), this.status, C.redDark);
  }

  /** Box `i` under its name: framed, its stars in it, red with a caret while it is the one being typed in. */
  private passwordBox(x: number, y: number, w: number, i: number): void {
    this.ruledField(x, y, w, '*'.repeat(this.fields[i]!.length), i === this.active).setName(`passwordBox:${i}`)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => { if (i !== this.active) this.writeIn(i); });
    if (i === this.active) this.placeField(x - 3, y - 1, w, REGISTER.row - 2);
  }

  /** Box `i` pressed: the letters typed next go into it, on a tablet with its keyboard up. */
  private writeIn(i: number): void {
    this.active = i;
    this.status = '';
    this.redraw();
    this.field?.focus();
  }

  /** Printable keys go to the active box; Tab moves on; Backspace deletes; Enter goes on or saves; Esc goes back. */
  private key(event: KeyboardEvent): void {
    // with the field focused its own typing writes the active box (a tablet's keyboard sends no key names): a printable key
    // and Backspace go no further, so the computer-key piano plays no note
    if (typingInto(this.field, event)) {
      event.stopImmediatePropagation();
      return;
    }
    if (event.key === 'Escape') return this.back();
    if (event.key === 'Tab') {
      event.preventDefault();
      this.active = this.active === 2 ? this.first() : this.active + 1;
    } else if (event.key === 'Enter') {
      if (this.active < 2) this.active += 1;
      else void this.save();
    } else if (event.key === 'Backspace') {
      this.fields[this.active] = this.fields[this.active]!.slice(0, -1);
    } else if (event.key.length === 1 && this.fields[this.active]!.length < MAX_LENGTH) {
      this.fields[this.active] += event.key;
    } else {
      return;
    }
    // a key typed here is the password's, not a note on the computer-keyboard piano (as in the name box)
    event.preventDefault();
    event.stopImmediatePropagation();
    this.redraw();
  }

  protected async save(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const [oldPassword, next, repeat] = this.fields;
    const result = await this.lock().changePassword(oldPassword, next, repeat).catch(() => null);
    this.saving = false;
    if (result === 'ok') {
      this.back();
      return;
    }
    const status = t(result === null ? 'admin.failed' : `adminPassword.${result}`);
    // all three boxes start again, with the old password first
    if (result === 'wrong') {
      this.fields = ['', '', ''];
      return this.refused(status);
    }
    this.status = status;
    this.redraw();
  }
}
