/**
 * The pen of live mode (ft_1_43 rule 7): a sheet of glass over a picture of the lesson screen, or over the screen itself.
 * While the pen is up the glass lets every press through. The strokes are drawn by `penStroke.ts`; what is drawn
 * is kept by `LiveBoard`, and `changed` tells the other window of it.
 */
import { PEN_INKS, type PenInk } from '../core/lessons/source';
import type { LiveBoard, PenStroke } from '../core/studio/live';
import { t } from '../core/text/strings';
import { PEN_COLOURS, penPath } from '../game/ui/penStroke';
import { h, hex, svg } from './dom';

/** The glass is this many units wide, whatever its size on the screen. */
const WIDE = 1000;
/** While the pen moves the other window hears of it at most this often (ms). */
const TELL_MS = 60;

export class LivePen {
  /** Lies over the picture, as large as it. */
  readonly glass = svg('svg', { class: 'glass', 'data-part': 'glass', preserveAspectRatio: 'none' });
  private ink: PenInk = 'green';
  private down = false;
  private high = WIDE * 9 / 16;
  private step = 0;
  private drawing: PenStroke | null = null;
  /** The finger, pen or mouse that draws: another one, or a palm, draws nothing meanwhile. */
  private pointer: number | null = null;
  private told = 0;
  /** How many points of the stroke under way the other window was told of. */
  private toldPoints = 0;
  /** The step to show once the stroke under way is done: it is finished on the step it was begun on. */
  private next: { step: number; shape: number } | null = null;

  /** `keep` is called when the drawing over the step is to be kept in the lesson; `changed` with the drawing over the step as it stands, a stroke still being drawn with it. */
  constructor(private readonly board: LiveBoard, private readonly changed: (step: number) => void, private readonly redrawTools: () => void, private readonly keep: (step: number) => void, /** Whether Keep says its name beside its sign: where there is room. */ private readonly named = false) {
    this.glass.addEventListener('pointerdown', (e) => this.press(e));
    this.glass.addEventListener('pointermove', (e) => this.move(e));
    for (const end of ['pointerup', 'pointercancel'] as const) this.glass.addEventListener(end, (e) => { if (e.pointerId === this.pointer) this.lift(); });
    this.hold(false);
  }

  get held(): boolean {
    return this.down;
  }

  /** Whether a stroke is under way: the picture under it stays until the pen lifts. */
  get busy(): boolean {
    return this.drawing !== null;
  }

  /** The other window is gone: a stroke under way ends where that window last heard of it, so it can still be kept. */
  cut(): void {
    this.drawing?.points.splice(this.toldPoints);
    this.hold(false);
  }

  /** The pen is taken up (the glass takes the presses) or put down. */
  hold(on: boolean): void {
    this.lift();
    this.down = on;
    this.glass.classList.toggle('writes', on);
  }

  /** The drawing over `step`, on a glass of this shape (its height by its width). */
  show(step: number, shape = this.high / WIDE): void {
    this.next = this.drawing && step !== this.step ? { step, shape } : null;
    if (this.next) return;
    this.step = step;
    this.high = WIDE * shape;
    this.glass.setAttribute('viewBox', `0 0 ${WIDE} ${this.high}`);
    this.draw();
  }

  /** What the other window is shown: the drawing with the stroke under the pen. */
  now(): ReturnType<LiveBoard['on']> {
    const kept = this.board.on(this.step);
    return this.drawing ? { strokes: [...kept.strokes, this.drawing], cleared: null } : kept;
  }

  undo(): void {
    this.drawing = null;
    this.pointer = null;
    this.board.undo(this.step);
    this.kept();
  }

  /** The inks, Undo, Clear and Keep. */
  tools(): HTMLElement[] {
    const { strokes } = this.board.on(this.step), fresh = this.board.canKeep(this.step), kept = !fresh && strokes.length > 0;
    const again = fresh && this.board.wasKept(this.step), name = t(kept ? 'studio.live.keptNow' : again ? 'studio.live.keepAgain' : 'studio.live.keep');
    return [
      ...PEN_INKS.map((ink) => h('button', { class: 'ink', 'data-ink': ink, title: t(`studio.live.ink.${ink}`), 'aria-label': t(`studio.live.ink.${ink}`), 'aria-pressed': String(ink === this.ink), onclick: () => { this.ink = ink; this.redrawTools(); } }, h('i', { style: `background:${hex(PEN_COLOURS[ink])}` }))),
      h('button', { title: t('studio.live.undoStroke'), 'aria-label': t('studio.live.undoStroke'), 'data-action': 'pen-undo', disabled: !this.board.canUndo(this.step), onclick: () => this.undo() }, '↶'),
      h('button', { title: t('studio.live.clear'), 'aria-label': t('studio.live.clear'), 'data-action': 'pen-clear', disabled: strokes.length === 0, onclick: () => { this.board.clear(this.step); this.kept(); } }, '🗑'),
      h('button', { title: name, 'aria-label': name, 'data-action': 'pen-keep', disabled: !fresh, onclick: () => this.keep(this.step) }, kept ? '✓' : '📌', this.named && ` ${name}`),
    ];
  }

  private point(e: PointerEvent): [number, number] {
    const box = this.glass.getBoundingClientRect();
    return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
  }

  private press(e: PointerEvent): void {
    if (!this.down || e.button !== 0 || this.pointer !== null) return;
    e.preventDefault();
    this.glass.setPointerCapture(e.pointerId);
    this.pointer = e.pointerId;
    this.drawing = { ink: this.ink, points: [this.point(e)] };
    this.draw();
    this.tell(e);
  }

  private move(e: PointerEvent): void {
    if (!this.drawing || e.pointerId !== this.pointer) return;
    const between = e.getCoalescedEvents();
    this.drawing.points.push(...(between.length > 0 ? between : [e]).map((one) => this.point(one)));
    this.draw();
    if (e.timeStamp - this.told >= TELL_MS) this.tell(e);
  }

  private tell(e: PointerEvent): void {
    this.told = e.timeStamp;
    this.toldPoints = this.drawing?.points.length ?? 0;
    this.changed(this.step);
  }

  private lift(): void {
    const { drawing } = this;
    this.pointer = null;
    if (!drawing) return;
    this.drawing = null;
    this.board.add(this.step, drawing);
    this.kept();
  }

  private kept(): void {
    this.draw();
    this.changed(this.step);
    if (this.next) this.show(this.next.step, this.next.shape);
    this.redrawTools();
  }

  private draw(): void {
    this.glass.replaceChildren(...this.now().strokes.map((s) => svg('path', { d: penPath(s.points.map(([x, y]) => [x * WIDE, y * this.high]), WIDE), fill: hex(PEN_COLOURS[s.ink]), stroke: '#fffaf0', 'stroke-width': 1.5, 'paint-order': 'stroke', 'data-stroke': s.ink })));
  }
}
