import { MARK } from '../core/text/marks';
import { t } from '../core/text/strings';
import type { Against, SessionSummary, TrainerKind, Trend } from '../core/trainer/session';
import { goOnByKey } from './adventure/goOnByKey';
import { contextOf } from './context';
import { C, PALETTE } from './ui/pixel/palette';
import { ICONS } from './ui/pixel/iconArt';
import { LINE_HEIGHT } from './ui/pixel/font';
import { PixelBar, PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { symbolBitmap } from './ui/pixel/skillArt';
import { skillOfItem } from '../core/progression/skillLevels';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type { Bitmap } from './ui/pixel/bitmap';
import { CANCELLED, closeOverlay, settleOverlay } from './scenes';

export interface TrainerSummaryData {
  summary: SessionSummary;
}

/** The computer keys that read the summary and leave. */
const CLOSING_KEYS = new Set(['Enter', ' ', 'Escape', 'Backspace']);
/** How long after it appears nothing closes it (ms of wall time). AX-3 provisional: long enough for a double press to pass. */
const READY_MS = 600;
/** How dark the paused trainer under the summary gets (as at Kiur's door). */
const DIM_ALPHA = 0.8;
/** The panel the summary is written on: its width, the margin round its rows and the distance between rows, in art pixels. */
const PANEL_WIDTH = 160;
const PAD = 10;
const ROW = 14;
/** The values' column and the average's column, left edges from the panel's left. */
const VALUE_AT = 28;
const AGAINST_AT = 100;
/** The trainer's picture beside the count of its items. */
const TRAINER_ICON: Readonly<Record<TrainerKind, () => Bitmap>> = {
  note: () => TOOL_ICONS.noteNames,
  ear: () => ICONS.ear,
  shape: () => TOOL_ICONS.scale,
  chord: () => TOOL_ICONS.triad,
};

/** The mark of a trend: above the average ▲, below it ▼, level =. */
const TREND_MARK: Readonly<Record<Trend, string>> = { up: MARK.up, down: MARK.down, same: '=' };

/** A value against the player's average as the screen writes it: "▲ 81" (above the average of 81), "= 81", "▼ 81". */
export function againstMark(against: Against): string {
  return `${TREND_MARK[against.trend]} ${against.average}`;
}

/**
 * The end of a trainer session (ft_0_10 reward signals): an overlay over the paused trainer, in symbols and numbers only
 * (d312, d338): the XP earned, the skill it went into with its level and bar (ft_1_79), the items asked, the share right on the first try, the longest run, and for scales how even
 * the tempo was; each but the XP beside the average of the player's latest sessions in this trainer (▲ above it, ▼ below it, = level),
 * once the player has two earlier ones. Any key, a click or the button reads it and leaves the trainer; the overlay only
 * shows, the trainer already kept the session.
 */
export class TrainerSummaryScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override framed = false;
  protected override keyboardNavigation = true;
  /** The piano's keys are music here (ft_1_90 rule 13). */
  protected override pianoFree(): boolean {
    return false;
  }

  private summary!: SessionSummary;
  private shownAt = 0;
  /** The lines as drawn, for tests: each row's values and its average mark, in the order of the screen. */
  linesShown: string[] = [];

  constructor() {
    super('trainerSummary');
  }

  init(data: TrainerSummaryData): void {
    this.summary = data.summary;
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => settleOverlay('trainerSummary', CANCELLED, this));
    // Enter, Space, Esc, Backspace, a click and any piano key read it, but not at once: a key bashed or pressed twice as the
    // trainer is left must not skip the XP just earned. Other computer keys do nothing, so a child pressing them still sees it.
    this.shownAt = performance.now();
    const ready = () => this.ready();
    this.onWindowKey((e) => {
      if (!e.repeat && CLOSING_KEYS.has(e.key) && ready()) this.close();
    });
    // a child who plays on as the trainer is left reads it first: the keys must have been quiet
    goOnByKey(this, () => ({ atEnd: true, press: () => this.close() }));
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0 && ready()) this.close();
    });
    super.create();
  }

  /** Whether the summary has been up long enough to be closed (READY_MS). */
  private ready(): boolean {
    return performance.now() - this.shownAt >= READY_MS;
  }

  protected override back(): void {
    if (this.ready()) this.close();
  }

  private close(): void {
    closeOverlay(this, 'trainerSummary', 'closed');
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    const { record, accuracy, against } = this.summary;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0, 0));
    this.linesShown = [];

    // the rows, each a value and, beside it, the player's average: the share right the first time, the longest run in a row and,
    // for scales, how even the tempo was
    const rows: { parts: (string | Bitmap)[]; text: string; against?: Against }[] = [
      { parts: [MARK.right, `${accuracy}%`], text: `${MARK.right}${accuracy}%`, ...(against ? { against: against.accuracy } : {}) },
      { parts: [`${MARK.right}×${record.best}`], text: `${MARK.right}×${record.best}`, ...(against ? { against: against.best } : {}) },
    ];
    if (record.even !== undefined) rows.push({ parts: [MARK.tempo, `${record.even}%`], text: `${MARK.tempo}${record.even}%`, ...(against?.even ? { against: against.even } : {}) });

    const XP_ROW = 2 * LINE_HEIGHT;
    const panelHeight = PAD + XP_ROW + ROW + ROW + rows.length * ROW + PAD + 14 + PAD;
    const x0 = Math.floor((width - PANEL_WIDTH) / 2);
    const y0 = Math.max(2, Math.floor((height - panelHeight) / 2));
    this.root.add(this.add.rectangle(x0, y0, PANEL_WIDTH, panelHeight, PALETTE[C.ink]).setOrigin(0, 0));
    this.root.add(this.add.rectangle(x0, y0, PANEL_WIDTH, panelHeight).setOrigin(0, 0).setStrokeStyle(1, PALETTE[C.gold]));
    const colour = (trend: Trend) => (trend === 'up' ? C.gold : trend === 'down' ? C.white : C.lock);
    /** A line of marks with its left edge at `left`. */
    const lineAt = (left: number, y: number, parts: readonly (string | Bitmap)[], color: number = C.white) => {
      const widthOf = parts.reduce((sum, part, i) => sum + (typeof part === 'string' ? this.textWidth(part) : part.width) + (i > 0 ? 2 : 0), 0);
      this.markLine(left + widthOf / 2, y, parts, color);
    };
    let y = y0 + PAD;

    // the XP earned, big, compared with nothing: an exercise pays less the more of it is known (ft_0_10.AC11)
    this.label(x0 + VALUE_AT, y, `+${record.xp}`, C.gold, { big: true });
    this.label(x0 + VALUE_AT + this.textWidth(`+${record.xp}`) * 2 + 3, y + LINE_HEIGHT + 1, 'XP', C.gold);
    this.linesShown.push(`+${record.xp} XP`);
    y += XP_ROW + 4;

    // the skill it trained, its level and how far the next one is (ft_1_79): this always grows
    const skill = skillOfItem(record.trainer);
    const { level, intoLevel, forLevel } = contextOf(this).profiles.progress.skills[skill];
    const symbol = symbolBitmap(skill, true, 'card');
    this.root.add(new PixelImage(this, x0 + VALUE_AT, y - 1, symbol));
    const number = this.label(x0 + VALUE_AT + symbol.width + 3, y, String(level), C.gold);
    const barX = number.x + number.width + 4;
    this.root.add(new PixelBar(this, barX, y + 1, x0 + PANEL_WIDTH - PAD - barX, 5, intoLevel / forLevel));
    this.linesShown.push(`${skill} ${level}`);
    y += ROW;

    // the trainer's picture with the items asked
    lineAt(x0 + VALUE_AT, y, [TRAINER_ICON[record.trainer](), String(record.items)]);
    this.linesShown.push(String(record.items));
    y += ROW;

    for (const row of rows) {
      lineAt(x0 + VALUE_AT, y, row.parts);
      if (row.against) lineAt(x0 + AGAINST_AT, y, [againstMark(row.against)], colour(row.against.trend));
      this.linesShown.push(row.text + (row.against ? ` ${againstMark(row.against)}` : ''));
      y += ROW;
    }

    this.button({ x: x0 + PANEL_WIDTH / 2, y: y0 + panelHeight - PAD - 7, width: 18, height: 14, label: t('card.close'), icon: TOOL_ICONS.tick, iconOnly: true, onClick: () => this.close() });
  }
}
