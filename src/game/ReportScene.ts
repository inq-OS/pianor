import type Phaser from 'phaser';
import { MAX_REPORT_TEXT, REPORT_KINDS, reportIssueUrl, reportPage, type PlayReport, type ReportBox, type ReportKind } from '../core/report/playReport';
import { noteLines, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from '../core/text/fitText';
import { t } from '../core/text/strings';
import { wrapToWidth } from '../core/text/clip';
import type { ReportFiles } from '../io/report/reportDesk';
import { contextOf } from './context';
import { markPicture } from './report/capture';
import { CANCELLED, closeOverlay, settleOverlay } from './scenes';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { openTextField } from './ui/textField';

export interface ReportData {
  /** The report just made, with its picture (null where the browser gave none) and its first save; absent to look at those kept. */
  made?: { report: PlayReport; picture: HTMLCanvasElement | null; saved: Promise<boolean> };
  /** Begin in the text field: the hands are at the laptop, not at the piano. */
  typing?: boolean;
}

/** The layout, in cells: the column of buttons at the right, the words under the picture, and the room round them. */
const EDGE = 4;
const COLUMN = 92;
const STEP = 16;
const LINE = 9;
/** A row of the person's own words, smaller: there may be many. */
const WORDS_LINE = 8;
/** A drag shorter than this (cells) is a press. */
const DRAG = 3;
/** The least a button of the picture is wide and high to be pressed, in cells. */
const LEAST = 5;
const KIND_ICONS: Readonly<Record<ReportKind, Bitmap>> = { notes: TOOL_ICONS.staff, sound: TOOL_ICONS.sound, look: TOOL_ICONS.eye, stuck: TOOL_ICONS.alert };
const PICTURE = 'report-picture';
/** Words typed are on the disk this long (ms) after the last letter. */
const WORDS_MS = 500;
/** The bin asks again after this long, and hears no second press before (a double click). */
const ASK_MS = 4000, ASK_FROM_MS = 400;

/**
 * A bug report over the screen it is about (ft_1_16): the picture of that screen, to mark with a drag or by pressing one of its
 * buttons, what is wrong at one press, and the person's words. It is on the disk before this opens and again after each change, so
 * every way out keeps it, but Delete. The arrows go through the reports kept.
 */
export class ReportScene extends PixelScene {
  protected override framed = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  private report: PlayReport | null = null;
  private picture: HTMLCanvasElement | HTMLImageElement | null = null;
  /** The reports kept, the newest first; null until they are read. */
  private kept: readonly string[] | null = null;
  private state: 'saving' | 'saved' | 'failed' | 'sent' | 'none' = 'none';
  /** When the bin was pressed the first time; null while it was not. */
  private asked: number | null = null;
  private leaveField: (() => void) | null = null;
  private drag: { x: number; y: number; toX: number; toY: number } | null = null;
  private pictureAt = { x: 0, y: 0, w: 0, h: 0 };
  private wordsAt = { x: 0, y: 0, w: 0, h: 0 };
  private frames: Phaser.GameObjects.Graphics | null = null;
  private pointed: ReportBox | null = null;
  private typing = false;
  /** Another report is on its way from the disk: until it is here nothing changes, neither the old one nor the new. */
  private reading = false;
  private wordsLater: (() => void) | null = null;
  /** Counts the reports shown, so a picture or a save that comes late never lands on another one. */
  private turn = 0;

  constructor() {
    super('report');
  }

  init(data?: ReportData): void {
    const made = data?.made;
    this.report = made?.report ?? null;
    this.picture = made?.picture ?? null;
    this.kept = null;
    this.state = made ? 'saving' : 'none';
    this.reading = false;
    this.typing = made !== undefined && data?.typing === true;
    this.asked = null;
    this.leaveField = null;
    this.wordsLater = null;
    this.drag = null;
    this.pointed = null;
    this.turn++;
    if (made) this.told(made.saved);
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => {
      if (this.textures.exists(PICTURE)) this.textures.remove(PICTURE);
      settleOverlay('report', CANCELLED, this);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.startDrag(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveDrag(p));
    this.input.on('pointerup', () => this.endDrag());
    super.create();
    this.keepWords();
    void this.readKept();
    if (this.typing) this.write();
  }

  private async readKept(): Promise<void> {
    const { turn } = this, kept = await contextOf(this).reports?.desk.list() ?? null;
    if (!this.scene.isActive() || turn !== this.turn) return;
    this.kept = kept;
    if (this.report === null && kept?.[0] !== undefined) return this.show(kept[0]);
    this.redraw();
  }

  /** Shows the report `id` from the disk. */
  private async show(id: string): Promise<void> {
    this.settle();
    this.reading = true;
    const turn = ++this.turn, { desk } = contextOf(this).reports!;
    const report = await desk.read(id);
    const picture = new Image();
    picture.src = desk.pictureUrl(id);
    const drawn = await picture.decode().then(() => true).catch(() => false);
    if (!this.scene.isActive() || turn !== this.turn) return;
    this.reading = false;
    this.report = report;
    this.picture = drawn ? picture : null;
    this.state = report ? 'saved' : 'none';
    this.asked = null;
    this.redraw();
  }

  protected override back(): void {
    this.settle();
    closeOverlay(this, 'report', 'closed');
  }

  private settle(): void {
    this.leaveField?.();
  }

  /** Changes the report and writes it at once; `marked`: the marks on its picture are others now. */
  private change(changes: Partial<PlayReport>, marked = false): void {
    if (!this.report || this.reading) return;
    const asked = this.asked !== null;
    this.asked = null;
    const report = this.report = { ...this.report, ...changes };
    const files: ReportFiles = { page: reportPage(report), ...(marked && this.picture ? { marked: markPicture(this.picture, report.marks, report.picked.map((p) => p.box)) } : {}) };
    this.told(contextOf(this).reports!.desk.save(report, files));
    if (asked) this.redraw();
  }

  /** Follows a save: the line under the picture says what came of it, and after the report is closed the lost-save sign does. */
  private told(saving: Promise<boolean>): void {
    const { turn } = this;
    void this.watchSave('report', saving, 'report.notSaved').then((saved) => {
      if (!this.scene.isActive() || turn !== this.turn || (saved && this.state === 'sent')) return;
      const state = saved ? 'saved' : 'failed';
      if (state === this.state) return;
      this.state = state;
      // never in the middle of a press: its button would be gone before the finger is up
      if (this.input.activePointer.isDown) this.input.once('pointerup', () => this.redraw());
      else this.redraw();
    });
  }

  protected draw(): void {
    const { width, height, scale } = this.px, { report } = this;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], 1).setOrigin(0));
    const top = EDGE - this.mainTopRows, foot = height - EDGE, column = width - EDGE - COLUMN, room = column - 2 * EDGE;
    this.drawColumn(column, top, foot);
    const canvas = this.scale, h = Math.round((room * canvas.height) / canvas.width);
    this.pictureAt = { x: EDGE, y: top, w: room, h };
    if (!report) {
      if (this.kept !== null || this.state !== 'none') this.label(EDGE, top, t('report.none'), C.gold);
      return;
    }
    this.drawPicture();
    const line = top + h + 3;
    const said = { saving: t('report.saving'), saved: t('report.saved'), failed: t('report.failed'), sent: t('report.sent'), none: '' }[this.state];
    // how to mark stands there until something is marked, unless what came of the report needs both lines
    const hint = report.marks.length + report.picked.length === 0 && (this.state === 'saving' || this.state === 'saved') ? [t('report.hint')] : [];
    const measure = (v: string) => this.textWidth(v);
    [...(this.asked !== null ? [t('report.deleteAsk')] : [...hint, said])].flatMap((v) => noteLines(v, room, measure).lines).slice(0, 2)
      .forEach((words, i) => this.label(EDGE, line + i * LINE, words, this.state === 'failed' ? C.redLight : C.dim).setScale(SMALLEST_SCALE));
    const wordsTop = line + 2 * LINE + 2;
    this.wordsAt = { x: EDGE, y: wordsTop, w: room, h: foot - wordsTop };
    this.drawWords();
    this.drawThings();
  }

  /** The buttons at the right, first: they have the first of the piano's notes. */
  private drawColumn(x: number, top: number, foot: number): void {
    const { report, kept } = this;
    const button = (row: number, label: string, options: { icon?: Bitmap; tooltip?: string; half?: 0 | 1; main?: boolean; disabled?: boolean; y?: number }, onClick: () => void): PixelButton => {
      const w = options.half === undefined ? COLUMN : COLUMN / 2 - 1, left = x + (options.half === 1 ? COLUMN / 2 + 1 : 0);
      return this.button({
        x: left + w / 2, y: (options.y ?? top + row * STEP) + (STEP - 2) / 2, width: w, height: STEP - 2, label, onClick,
        ...(options.icon ? { icon: options.icon } : {}), ...(options.half !== undefined && options.icon ? { iconOnly: true } : {}),
        ...(options.tooltip ? { tooltip: options.tooltip } : {}), ...(options.main ? { main: true } : {}), ...(options.disabled ? { disabled: true } : {}),
      });
    };
    button(0, t('report.keep'), { icon: TOOL_ICONS.tick, main: true, y: foot - STEP + 2 }, () => this.back());
    const at = report && kept ? kept.indexOf(report.id) : -1;
    const turnTo = (index: number) => { const id = kept?.[index]; if (id !== undefined) void this.show(id); };
    if (report) {
      REPORT_KINDS.forEach((kind, i) => button(i + 1.25, t(`report.kind.${kind}`), { icon: KIND_ICONS[kind] }, () => {
        const kinds = report.kinds.includes(kind) ? this.report!.kinds.filter((k) => k !== kind) : [...this.report!.kinds, kind];
        this.change({ kinds });
        this.goOnTyping();
      }).setActive(report.kinds.includes(kind)));
      const marks = report.marks.length + report.picked.length;
      button(5.5, t('report.undo'), { icon: TOOL_ICONS.undo, half: 0, disabled: marks === 0 }, () => this.undoMark());
      button(5.5, t(this.asked !== null ? 'report.deleteSure' : 'report.delete'), { icon: TOOL_ICONS.trash, half: 1 }, () => void this.delete()).setActive(this.asked !== null);
      button(6.75, t('report.github'), { icon: TOOL_ICONS.external, tooltip: t('report.send') }, () => this.send());
    }
    if (!kept || kept.length < 2) return;
    button(0, '<', { half: 0, tooltip: t('report.older'), disabled: at >= kept.length - 1 }, () => turnTo(at + 1));
    button(0, '>', { half: 1, tooltip: t('report.newer'), disabled: at <= 0 }, () => turnTo(at - 1));
  }

  private drawPicture(): void {
    const { x, y, w, h } = this.pictureAt, { picture } = this;
    this.root.add(new PixelImage(this, x - 1, y - 1, panelBitmap(Math.round(w) + 2, Math.round(h) + 2, 'panel')));
    if (picture) {
      if (this.textures.exists(PICTURE)) this.textures.remove(PICTURE);
      const texture = this.textures.createCanvas(PICTURE, picture.width, picture.height)!;
      texture.getContext().drawImage(picture, 0, 0);
      texture.refresh();
      // smaller than it was: smoothed, so its letters stay whole
      texture.setFilter(0);
      this.root.add(this.add.image(x, y, PICTURE).setOrigin(0).setDisplaySize(w, h));
    }
    this.frames = this.add.graphics();
    this.root.add(this.frames);
    this.drawFrames();
  }

  /** The marks, the buttons picked, the one pointed at, and the frame being dragged. */
  private drawFrames(): void {
    const g = this.frames?.clear(), { report } = this, at = this.pictureAt;
    if (!g || !report) return;
    const frame = (b: ReportBox, colour: number, width: number) => g.lineStyle(width, PALETTE[colour]!).strokeRect(at.x + b.x * at.w, at.y + b.y * at.h, b.w * at.w, b.h * at.h);
    for (const { box } of report.picked) { frame(box, C.ink, 2); frame(box, C.gold, 1); }
    for (const box of [...report.marks, ...(this.dragBox() ? [this.dragBox()!] : [])]) { frame(box, C.ink, 2); frame(box, C.redLight, 1); }
    if (this.pointed) frame(this.pointed, C.cream, 0.7);
  }

  /** The buttons of the screen on its picture: pointed at they light up, a press picks one or lets it go. */
  private drawThings(): void {
    const { report, pictureAt: at } = this;
    // the large ones first, so that a small one on a large one is the one pressed
    for (const thing of [...report!.things].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)) {
      const { box } = thing, width = Math.max(LEAST, Math.round(box.w * at.w)), height = Math.max(LEAST, Math.round(box.h * at.h));
      this.button({
        x: Math.round(at.x + (box.x + box.w / 2) * at.w), y: Math.round(at.y + (box.y + box.h / 2) * at.h), width, height, label: thing.name, picture: createBitmap(width, height),
        onHover: (over) => { this.pointed = over ? box : null; this.drawFrames(); },
        onClick: () => {
          if (this.dragged()) return;
          const { picked } = this.report!, had = picked.some((p) => sameBox(p.box, box));
          this.change({ picked: had ? picked.filter((p) => !sameBox(p.box, box)) : [...picked, thing] }, true);
          this.goOnTyping();
        },
      });
    }
  }

  private drawWords(): void {
    const box = this.wordsAt, text = this.report!.text;
    this.root.add(this.add.rectangle(box.x, box.y, box.w, box.h, PALETTE[C.cream]).setOrigin(0));
    this.button({ x: box.x + box.w / 2, y: box.y + box.h / 2, width: box.w, height: box.h, look: 'ink', inkBox: true, iconOnly: true, label: t('report.words'), tooltip: '', onClick: () => this.write() });
    const lines = (text || t('report.words')).split('\n').flatMap((part) => { const found = wrapToWidth(part, (box.w - 8) / SMALLEST_BUTTON_SCALE, (v: string) => this.textWidth(v)); return found.length > 0 ? found : ['']; });
    const fit = Math.max(1, Math.floor((box.h - 2) / WORDS_LINE));
    lines.slice(0, fit).forEach((words, i) => { if (words) this.label(box.x + 4, box.y + 3 + i * WORDS_LINE, i === fit - 1 && lines.length > fit ? `${words.slice(0, -1)}…` : words, text ? C.ink : C.buffDeep, { shadow: false }).setScale(SMALLEST_BUTTON_SCALE); });
  }

  /** Draws the change; at the laptop the field has the keys again, so the person types on after a press or a mark. */
  private goOnTyping(): void {
    this.redraw();
    if (this.typing || this.leaveField) this.write();
  }

  /** A closed page keeps the words typed last, and a letter typed with no field open begins them. */
  private keepWords(): void {
    const leave = () => this.wordsLater?.();
    window.addEventListener('pagehide', leave);
    this.events.once('shutdown', () => window.removeEventListener('pagehide', leave));
    this.onWindowKey((e) => {
      if (this.leaveField || !this.report || e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
      // the letter itself goes into the field, which has the keys before the browser writes it
      e.stopImmediatePropagation();
      this.typing = true;
      this.write();
    });
  }

  /** A field over the words. What is typed is never lost: Esc and Ctrl+Enter go on with the game, and every way out keeps it. */
  private write(): void {
    if (this.leaveField) return this.field()?.focus({ preventScroll: true });
    if (!this.report || this.reading) return;
    let typed = this.report.text, timer: ReturnType<typeof setTimeout> | undefined;
    const store = () => { if (typed !== this.report?.text) this.change({ text: typed }); };
    this.wordsLater = store;
    const keep = () => {
      clearTimeout(timer);
      this.leaveField = null;
      this.wordsLater = null;
      store();
      if (this.scene.isActive()) this.redraw();
    };
    this.leaveField = openTextField({ scene: this, root: this.root, scale: this.px.scale, ...this.wordsAt }, {
      value: typed, label: t('report.words'), maxLength: MAX_REPORT_TEXT, row: WORDS_LINE, keepOnLeave: true,
      onDone: (value) => { typed = value; keep(); }, onCancel: () => { keep(); this.back(); },
    });
    const field = this.field();
    field?.addEventListener('input', () => { typed = field.value.trim(); clearTimeout(timer); timer = setTimeout(store, WORDS_MS); });
    field?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      this.back();
    });
  }

  /** The field of the words: one of the screen beneath may be on the page too, hidden. */
  private field(): HTMLTextAreaElement | null {
    return document.querySelector<HTMLTextAreaElement>('textarea#text-field:not([hidden])');
  }

  private startDrag(p: Phaser.Input.Pointer): void {
    const { x, y } = this.artPoint(p), at = this.pictureAt;
    if (!this.report || x < at.x || y < at.y || x > at.x + at.w || y > at.y + at.h) return;
    this.drag = { x, y, toX: x, toY: y };
  }

  private moveDrag(p: Phaser.Input.Pointer): void {
    if (!this.drag) return;
    const { x, y } = this.artPoint(p), at = this.pictureAt;
    this.drag.toX = Math.max(at.x, Math.min(at.x + at.w, x));
    this.drag.toY = Math.max(at.y, Math.min(at.y + at.h, y));
    if (this.dragged()) this.pointed = null;
    this.drawFrames();
  }

  private dragged(): boolean {
    return this.drag !== null && Math.max(Math.abs(this.drag.toX - this.drag.x), Math.abs(this.drag.toY - this.drag.y)) >= DRAG;
  }

  private dragBox(): ReportBox | null {
    const { drag, pictureAt: at } = this;
    if (!drag || !this.dragged()) return null;
    return { x: (Math.min(drag.x, drag.toX) - at.x) / at.w, y: (Math.min(drag.y, drag.toY) - at.y) / at.h, w: Math.abs(drag.toX - drag.x) / at.w, h: Math.abs(drag.toY - drag.y) / at.h };
  }

  private endDrag(): void {
    const box = this.dragBox();
    this.drag = null;
    if (!box || !this.report) return;
    this.change({ marks: [...this.report.marks, box] }, true);
    this.goOnTyping();
  }

  /** The last frame drawn goes first, then the buttons picked. */
  private undoMark(): void {
    const { marks, picked } = this.report!;
    this.change(marks.length > 0 ? { marks: marks.slice(0, -1) } : { picked: picked.slice(0, -1) }, true);
    this.goOnTyping();
  }

  /** The first press asks, the second deletes: it cannot be undone. */
  private async delete(): Promise<void> {
    if (this.reading) return;
    this.settle();
    if (this.asked === null) {
      const asked = this.asked = performance.now();
      this.time.delayedCall(ASK_MS, () => {
        if (this.asked !== asked) return;
        this.asked = null;
        this.redraw();
      });
      return this.redraw();
    }
    if (performance.now() - this.asked < ASK_FROM_MS) return;
    const { desk } = contextOf(this).reports!, id = this.report!.id, { turn } = this;
    const at = this.kept?.indexOf(id) ?? -1;
    if (!(await this.watchSave('report', desk.remove(id), 'report.notSaved'))) return;
    if (!this.scene.isActive() || turn !== this.turn) return;
    // one just made: back to the screen it was about; one of those kept: the next of them
    if (!this.browsing) return this.back();
    this.kept = this.kept?.filter((k) => k !== id) ?? null;
    const next = this.kept?.[Math.max(0, Math.min(at, this.kept.length - 1))];
    this.report = null;
    this.state = 'none';
    if (next === undefined) this.redraw();
    else await this.show(next);
  }

  private get browsing(): boolean {
    return (this.sys.settings.data as ReportData | undefined)?.made === undefined;
  }

  /** GitHub's new-issue page filled in, in a browser window: the person reads all of it there, and submits it or not. */
  private send(): void {
    if (this.reading) return;
    this.settle();
    // written out here so the bundler drops the repository's address from a release build (ft_1_16.AC4)
    if (import.meta.env.VITE_PIANOR_RELEASE === '1') return;
    window.open(reportIssueUrl(this.report!, contextOf(this).reports!.names()), '_blank', 'noopener');
    this.state = 'sent';
    this.change({ sent: true });
    this.redraw();
  }
}

const sameBox = (a: ReportBox, b: ReportBox): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
