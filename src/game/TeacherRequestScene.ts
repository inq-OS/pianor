import { REGISTER, type RegisterLayout } from '../core/layout/register';
import { mailAddress } from '../core/report/contact';
import { ISSUE_KINDS, issueRequestUrl, letterUrl, MAX_REQUEST_TEXT, MAX_REQUEST_TITLE, type RequestKind } from '../core/report/request';
import { noteLines } from '../core/text/fitText';
import { language } from '../core/text/language';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { TeacherPage } from './TeacherPage';
import { C } from './ui/pixel/palette';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { openTextField } from './ui/textField';

/** Whose pages Back returns to. */
export interface TeacherRequestData {
  player: string;
}

/** The kinds this build offers: a release build carries no address of the repository (ft_1_16.AC4), only the letter. */
const KINDS: readonly RequestKind[] = import.meta.env.VITE_PIANOR_RELEASE === '1' ? ['contact'] : [...ISSUE_KINDS, 'contact'];

type Line = 'address' | 'title' | 'text';

/**
 * The teacher's requests to the developer (ft_1_26.AC6): what kind, a title, her words; the tool on the bar opens GitHub's
 * new-issue page or the mail program with them written, where she reads and sends them herself. What she wrote stays on the
 * page until the game is closed. The links are `core/report/request.ts`; the address is kept on this device alone (d140).
 */
export class TeacherRequestScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  /** What is being written, kept over a visit to another page. */
  private draft: { kind: RequestKind; title: string; text: string } = { kind: KINDS[0]!, title: '', text: '' };
  private address = '';
  private status = '';
  /** This one was opened to be sent, so a new one may be begun. */
  private opened = false;
  private leaveField: (() => void) | null = null;
  /** Where each line's box lies, for the field laid over it. */
  private boxes: Partial<Record<Line, { x: number; y: number; w: number; h: number }>> = {};

  constructor() {
    super('teacherRequest');
  }

  init(data: TeacherRequestData): void {
    this.player = data.player;
    this.status = '';
    this.leaveField = null;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    void contextOf(this).teacher.contact().then((address) => {
      if (!this.scene.isActive() || address === null) return;
      this.address = address;
      this.redraw();
    });
  }

  protected override back(): void {
    this.settle();
    startScene(this, 'teacher', { player: this.player, view: 'setup' });
  }

  /** A press anywhere else keeps the words in the open field first. */
  private settle(): void {
    this.leaveField?.();
  }

  protected draw(): void {
    this.sky();
    const book = this.register({ across: true });
    const page = { x: book.left.x, w: book.right.x + book.right.w - book.left.x };
    const { draft } = this;
    this.boxes = {};
    let y = book.top + 2;
    this.choiceBoxes(page, page.x, y, KINDS.map((kind) => ({
      label: t(`teacher.request.${kind}`), chosen: draft.kind === kind,
      onClick: () => { this.settle(); this.draft = { ...this.draft, kind }; this.status = ''; this.redraw(); },
    })));
    y += REGISTER.row + 7;
    const letter = draft.kind === 'contact';
    const lines = [...(letter ? ['address' as const] : []), 'title' as const];
    const names = Math.max(...lines.map((line) => this.textWidth(t(`teacher.request.${line}`)))) + 6;
    for (const line of lines) {
      this.label(page.x, y, t(`teacher.request.${line}`), C.umberDark);
      this.writingBox(line, { x: page.x + names, y: y - 3, w: page.w - names, h: REGISTER.row + 1 });
      y += REGISTER.row + 5;
    }
    this.drawText(book, page, y - 3);
  }

  /** Her words in a box over the page's room, then what happens next under it. */
  private drawText(book: RegisterLayout, page: { x: number; w: number }, top: number): void {
    const note = this.status || t(this.draft.kind === 'contact' ? 'teacher.request.mailNote' : 'teacher.request.issueNote');
    const { lines } = noteLines(note, page.w, (v) => this.textWidth(v));
    const foot = book.bottom - lines.length * REGISTER.row;
    this.writingBox('text', { x: page.x, y: top, w: page.w, h: foot - top - 4 });
    this.note(page, foot, note, this.status ? C.redDark : C.umberDark);
  }

  /** A box she writes in: what it holds, as many lines as it has room for, or what belongs there while it is empty. */
  private writingBox(line: Line, box: { x: number; y: number; w: number; h: number }): void {
    this.boxes[line] = box;
    const value = this.written(line);
    this.button({
      x: box.x + box.w / 2, y: box.y + box.h / 2, width: box.w, height: box.h, look: 'ink', inkBox: true, iconOnly: true,
      label: t(`teacher.request.${line}`), onClick: () => this.write(line),
    });
    const measure = (v: string) => this.textWidth(v);
    const broken = (value || t(line === 'text' ? `teacher.request.text.${this.draft.kind}` : `teacher.request.${line}.hint`)).split('\n').map((part) => noteLines(part, box.w - 8, measure));
    const all = broken.flatMap(({ lines }) => (lines.length === 0 ? [''] : lines));
    const fit = Math.max(1, Math.floor((box.h - 2) / REGISTER.row));
    const shown = all.length > fit ? [...all.slice(0, fit - 1), `${all[fit - 1]!.slice(0, -1)}…`] : all;
    shown.forEach((words, i) => { if (words) this.scaled(box.x + 4, box.y + 3 + i * REGISTER.row, words, value ? C.ink : C.buffDeep, broken[0]!.scale); });
  }

  private written(line: Line): string {
    return line === 'address' ? this.address : this.draft[line];
  }

  /** A field over the line's box: a press anywhere else keeps what was typed, Esc leaves it as it was. */
  private write(line: Line): void {
    this.settle();
    // the page may have been drawn anew
    const box = this.boxes[line];
    if (box === undefined) return;
    this.leaveField = openTextField({ scene: this, root: this.root, scale: this.px.scale, ...box }, {
      value: this.written(line), label: t(`teacher.request.${line}`), keepOnLeave: true,
      maxLength: line === 'address' ? 254 : line === 'title' ? MAX_REQUEST_TITLE : MAX_REQUEST_TEXT,
      ...(line === 'text' ? { row: REGISTER.row } : {}),
      onDone: (value, entered) => {
        this.leaveField = null;
        this.status = '';
        if (line === 'address') this.keepAddress(value);
        else this.draft = { ...this.draft, [line]: value };
        if (this.scene.isActive()) this.redraw();
        // the title written, on to the words
        if (entered && line === 'title' && value !== '' && this.draft.text === '') this.write('text');
      },
      onCancel: () => { this.leaveField = null; },
    });
  }

  /** The address is kept on this device as soon as it is one; an emptied line forgets it. */
  private keepAddress(value: string): void {
    this.address = value;
    const address = mailAddress(value);
    if (address === null && value !== '') {
      this.status = t('teacher.request.noAddress');
      return;
    }
    void contextOf(this).teacher.keepContact(address).then((ok) => {
      if (ok || !this.scene.isActive()) return;
      this.status = t('admin.failed');
      this.redraw();
    });
  }

  protected override toolbarItems(): ToolbarItem[] {
    const again: ToolbarItem = { label: t('teacher.request.again'), onClick: () => {
      this.settle();
      this.draft = { ...this.draft, title: '', text: '' };
      this.opened = false;
      this.redraw();
    } };
    return [...(this.opened ? [again] : []), { label: t(this.draft.kind === 'contact' ? 'teacher.request.openMail' : 'teacher.request.openIssue'), icon: TOOL_ICONS.external, onClick: () => this.send() }];
  }

  /** Opens the filled-in page or letter; with something missing, the line it belongs to opens instead. */
  private send(): void {
    this.settle();
    const { kind, title, text } = this.draft;
    const address = mailAddress(this.address);
    if (kind === 'contact' && address === null) { this.write('address'); return; }
    if (title === '') { this.write('title'); return; }
    if (text === '') { this.write('text'); return; }
    this.opened = true;
    this.redraw();
    if (kind === 'contact') {
      // a link pressed, not a window: the mail program opens and no empty tab stays behind
      const link = document.createElement('a');
      link.href = letterUrl(address!, { title, text });
      document.body.append(link);
      link.click();
      link.remove();
      return;
    }
    // written out here so the bundler drops the repository's address from a release build (ft_1_16.AC4)
    if (import.meta.env.VITE_PIANOR_RELEASE === '1') return;
    const { flags } = contextOf(this);
    const url = issueRequestUrl(kind, { title, text }, {
      page: flags.pageBase, devServer: flags.devTools, language: language(), browser: navigator.userAgent, window: { width: window.innerWidth, height: window.innerHeight },
    });
    window.open(url, '_blank', 'noopener');
  }
}
