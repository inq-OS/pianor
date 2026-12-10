import { lessonChart } from '../core/lessons/chart';
import { passShare } from '../core/knowledge/assessment';
import { layoutForSettings } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import type { StaffLayout } from '../core/layout/staffTypes';
import { TestRun, type TestDot } from '../core/plans/testRun';
import type { TestResult } from '../core/knowledge/assessment';
import { MARK } from '../core/text/marks';
import { t, type StringKey } from '../core/text/strings';
import { LESSONS, TEST_GENERATORS, TEST_SPECS } from './lessonContent';
import type { TestReturn } from './road/openNode';
import { startScene } from './scenes';
import { contextOf } from './context';
import { C } from './ui/pixel/palette';
import type { Bitmap } from './ui/pixel/bitmap';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';

export interface TestSceneData {
  /** The test spec's id (`content/curricula/tests.json`). */
  spec: string;
  /** Where Back goes: the road (default) or the room. */
  back?: TestReturn;
}

/** The item's mark line and the dots at the top (art pixels from the main area's top). */
/** Tests asked since the game opened: each one's keys are new to the auto-player (ft_1_57). */
let testsAsked = 0;
const LINE_Y = 6;
const STAFF_TOP = 22;
const WRONG_FLASH_MS = 700;
const QUESTION_FILL = 0xe3ecf7;
const WRONG_FILL = 0xf4c7c3;
const DOT: Record<TestDot, { mark: string; colour: number }> = {
  right: { mark: MARK.right, colour: C.green },
  miss: { mark: MARK.wrong, colour: C.red },
  open: { mark: '•', colour: C.dim },
};

/**
 * A test (core_16 rules 1 and 4, slice 3; the screen of core_14.AC7's test record): the spec's items one after another, each
 * the note shown on the staff and a "?" where the answer goes, answered on the keys. A wrong key flashes and the item waits
 * until it is played right (it is then no first try); no countdown (AX-1.2). The dots count the items. Once the last is
 * answered the sitting is kept (`ProfileService.addTestResult`: the best share never lowered, a failed test takes nothing
 * away) and the screen shows the first tries over the items and, when it reaches the pass share, a tick on the gate; Again
 * takes it once more. Symbols and numbers only (d312). The rules are `core/plans/testRun.ts`; this scene draws them.
 *
 * `AX-3 provisional:` plain, on the sky, for the painter to dress; no light on the keys (a test checks what is known).
 */
export class TestScene extends PixelScene {
  protected override sharpText = true;
  protected override keyboardNavigation = false;

  private opened: TestSceneData = { spec: '' };
  private run: TestRun | null = null;
  /** The power user's hand (ft_1_57): it plays the test's answers. */
  protected override autoPlayHere = true;
  /** This test's mark on the auto-player's ids: a test asked again is a new run. */
  private runMark = 0;
  private result: TestResult | null = null;
  private staff: StaffView | null = null;
  private unsubscribe: (() => void) | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  private wrongUntil = 0;

  constructor() {
    super('test');
  }

  init(data: TestSceneData): void {
    this.opened = data;
    this.result = null;
    this.wrongUntil = 0;
    this.run = this.newRun();
  }

  private newRun(): TestRun | null {
    const spec = TEST_SPECS.find((s) => s.id === this.opened.spec);
    if (!spec) return null;
    this.runMark = ++testsAsked;
    return new TestRun(spec, TEST_GENERATORS, `test-${spec.id}-${Date.now()}`, () => performance.now());
  }

  override create(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.back());
    this.events.once('shutdown', () => this.stop());
    const pay = this.linePay();
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      const run = this.run;
      if (!this.scene.isActive() || !run || this.result) return;
      const before = run.current();
      const press = run.press(event);
      if (press.verdict === 'ignored') return;
      if (press.verdict === 'wrong') {
        this.wrongUntil = performance.now() + WRONG_FLASH_MS;
        this.later(WRONG_FLASH_MS, () => this.redraw());
      } else if (before) {
        // a finished item pays once, as a line read (ft_0_10.AC10)
        if (press.itemDone) pay(`test:${run.asked.id}:${before.index}`, press.line);
        if (press.itemDone && run.current() === null) this.finish(run);
      }
      this.redraw();
    });
    super.create();
    if (!this.run) this.back();
  }

  /** The test as shown, for the tests. */
  get shown(): { dots: TestDot[]; result: TestResult | null; passed: boolean; need: string | null } | null {
    const run = this.run;
    return run ? { dots: run.dots(), result: this.result, passed: this.passed(), need: this.need() } : null;
  }

  /** Short of the pass: the first tries it needs over the items, shown under the result (AX-2: objective feedback). */
  private need(): string | null {
    const run = this.run, result = this.result;
    if (run === null || result === null || this.passed()) return null;
    return `≥${Math.ceil(passShare(run.asked) * result.items)}/${result.items}`;
  }

  private passed(): boolean {
    const run = this.run;
    return run !== null && this.result !== null && this.result.firstTry / this.result.items >= passShare(run.asked);
  }

  private finish(run: TestRun): void {
    this.result = run.result(new Date().toISOString());
    if (this.result) void this.watchSave(`knowledge:${contextOf(this).profiles.profile.id}`, contextOf(this).profiles.addTestResult(run.asked, this.result));
  }

  protected override back(): void {
    startScene(this, this.opened.back === 'profile' ? 'profile' : 'road', undefined);
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected draw(): void {
    this.sky();
    const run = this.run;
    if (!run) return;
    const awaited = run.awaited();
    contextOf(this).awaited?.(awaited ? { keys: [awaited.key], id: `${this.runMark}:${awaited.id}` } : null);
    this.drawDots(run.dots());
    if (this.result) {
      this.drawResult(this.result);
      return;
    }
    const now = run.current();
    if (!now) return;
    this.markLine(this.px.width / 2, LINE_Y, this.lineParts(now.topic), C.white);
    const { scale } = this.px;
    const { profiles } = contextOf(this);
    const chart = lessonChart({ ...now.item, played: now.played }, true);
    const top = this.mainTop + STAFF_TOP * scale;
    const left = 12 * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const options = { viewport: { width: this.scale.width - 2 * left, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = layoutForSettings(chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: left, y: top }, []);
    const given = now.item.shown.length;
    chart.notes.forEach((_, i) => this.staff!.setNoteState(i, i < given ? 'pending' : 'correct'));
    this.drawQuestion(layout, top, left, performance.now() < this.wrongUntil);
  }

  /** The first tries over the items, big in the middle, with a tick on the gate when it passes (d312: no words). */
  private drawResult(result: TestResult): void {
    const { width } = this.px;
    const middle = Math.floor(this.mainRows / 2);
    const count = this.label(0, middle - 10, `${result.firstTry}/${result.items}`, C.white, { big: true });
    count.centerAt(width / 2).setName('testCount');
    if (this.passed()) this.markLine(width / 2, middle + 14, [TOOL_ICONS.tick], C.green);
    else {
      // short of the pass: the count it needs, so the student sees why the gate stays shut
      const need = this.need();
      if (need !== null) this.label(0, middle + 14, need, C.white).centerAt(width / 2);
    }
  }

  /** The mark line: the check line of the lesson the item's topic comes from (½▲, 1▲), the scale icon before a scale's. */
  private lineParts(topic: string): (string | Bitmap)[] {
    const lesson = LESSONS.find((l) => l.topic === topic);
    if (!lesson) return ['?'];
    const text = t(lesson.check.line as StringKey);
    return lesson.check.items.kind === 'majorScale' ? [TOOL_ICONS.scale, text] : [text];
  }

  private drawDots(dots: readonly TestDot[]): void {
    const right = this.px.width - 24;
    dots.forEach((dot, i) => {
      const { mark, colour } = DOT[dot];
      this.label(right - (dots.length - i) * 9, LINE_Y, mark, colour).setName(`testDot${i}`);
    });
  }

  /** The "?" where the answer goes, after the notes on the staff (on the layer over the staff), as Kiur's asking draws it. */
  private drawQuestion(layout: StaffLayout, top: number, left: number, wrong: boolean): void {
    const last = layout.notes.at(-1);
    if (!last) return;
    const layer = this.overStaff();
    const k = 1 / this.px.scale;
    const S = layout.staffSpace * k;
    const lines = layout.staffLines.map((l) => (l.y + top - this.mainTop) * k);
    const y1 = Math.round(Math.min(...lines) - S), y2 = Math.round(Math.max(...lines) + S);
    const x = Math.round((last.x + left) * k + 3 * S), w = Math.round(2.4 * S);
    const g = this.add.graphics();
    layer.add(g);
    g.fillStyle(wrong ? WRONG_FILL : QUESTION_FILL, 1);
    g.fillRect(x, y1, w, y2 - y1);
    const mark = this.sceneText(0, 0, '?', { color: wrong ? C.red : C.blue });
    mark.setScale(2);
    mark.setPosition(Math.round(x + w / 2 - mark.width), Math.round((y1 + y2) / 2 - mark.height));
    layer.add(mark);
  }

  /** Again, once the test is answered: a new draw of items, nothing lost (core_16.AC5). */
  protected override toolbarItems(): ToolbarItem[] {
    if (!this.result) return [];
    return [{ label: t('test.again'), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('test.again'), onClick: () => this.again() }];
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private again(): void {
    this.result = null;
    this.run = this.newRun();
    this.redraw();
  }

  private later(ms: number, then: () => void): void {
    this.timers.push(this.time.delayedCall(ms, then));
  }

  private stop(): void {
    contextOf(this).awaited?.(null);
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.unsubscribe?.();
    this.unsubscribe = null;
  }
}
