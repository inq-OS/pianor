import type Phaser from 'phaser';
import type { DebugLog } from '../../core/debug/debugLog';
import { screenFacts } from '../../core/report/bugReportLink';
import { REPORT_SCHEMA_VERSION, reportId, reportPage, type PlayReport } from '../../core/report/playReport';
import { language } from '../../core/text/language';
import type { TimeStop } from '../../io/TimeStop';
import type { ReportDesk } from '../../io/report/reportDesk';
import { contextOf } from '../context';
import { CARRY_KEY } from '../ui/piano/PianoNavigator';
import { PixelScene } from '../ui/pixel/PixelScene';
import { hasLeft, openOverlay } from '../scenes';
import { namesDrawn, takePicture, thingsDrawn } from './capture';

/** A report opened by a note played on the piano this long ago (ms) begins without the text field: the hands are on the keys. */
const BY_PIANO_MS = 500;

export interface ReportsOptions {
  readonly desk: ReportDesk;
  readonly log: DebugLog;
  /** The sound and song time stand still while a report is open. */
  readonly time: TimeStop;
  /** The version of the game. */
  readonly build: string;
}

/**
 * Bug reports from any screen (ft_1_16): one press takes the picture, the facts and the log, keeps them on the disk at once, and
 * opens the report over the screen, which stands still under it and goes on where it was.
 */
export class Reports {
  private busy = false;

  constructor(private readonly game: Phaser.Game, private readonly options: ReportsOptions) {}

  get desk(): ReportDesk {
    return this.options.desk;
  }

  /** The names the pictures cover and the issues leave out: every player on this computer. */
  names(): string[] {
    return contextOf(this.game).profiles.profiles.map((p) => p.name);
  }

  /** F8: a report on the screen on top now. */
  openTop(): void {
    const top = this.game.scene.getScenes(true).at(-1);
    if (top) void this.open(top);
  }

  /** The reports kept, the newest first, with none made. */
  async browse(from: Phaser.Scene): Promise<void> {
    if (!this.busy) await this.over(from, () => openOverlay(from, 'report'));
  }

  /** A report on `from` as it is now. */
  async open(from: Phaser.Scene): Promise<void> {
    if (this.busy || from.scene.key === 'report' || hasLeft(from)) return;
    this.busy = true;
    const byPiano = performance.now() - ((this.game.registry.get(CARRY_KEY) as number | undefined) ?? -Infinity) < BY_PIANO_MS;
    try {
      const report = this.facts(from);
      if (from instanceof PixelScene) from.hideReportButton(true);
      // the screens drawn, a paused one under an overlay too; their words are read in the step the picture is taken
      const drawn = () => this.game.scene.scenes.filter((s) => s.sys.isVisible() && s.sys.getStatus() >= RUNNING && s.sys.getStatus() <= PAUSED);
      const picture = await takePicture(this.game, () => namesDrawn(drawn(), [...this.names(), ...(from instanceof PixelScene ? from.reportCovers() : [])]));
      if (from instanceof PixelScene) from.hideReportButton(false);
      const saved = this.desk.save(report, { page: reportPage(report), log: `${this.options.log.text()}\n`, ...(picture ? { picture: picture.toDataURL('image/png') } : {}) });
      if (hasLeft(from) || !from.sys.isActive()) return;
      await this.over(from, () => openOverlay(from, 'report', { made: { report, picture, saved }, typing: !byPiano }));
    } finally {
      this.busy = false;
    }
  }

  /** `open` over `from`, with everything standing still until it closes. */
  private async over(from: Phaser.Scene, open: () => Promise<unknown>): Promise<void> {
    const { keyboard, audio } = contextOf(this.game);
    const goOn = from instanceof PixelScene ? from.holdPlayHere() : () => undefined;
    // the keys are the report's; a keyboard that sounds the game's notes itself is told to stop them
    keyboard.shut?.(true);
    audio.piano.allNotesOff();
    const band = audio.band.onKeyboard;
    for (const player of band ? [band.piano, band.bass, band.lead] : []) player.allNotesOff();
    void this.options.time.stop();
    // the screen waits for song time to run again: its clock would jump otherwise
    await open();
    from.scene.pause();
    await this.options.time.goOn();
    keyboard.shut?.(false);
    if (hasLeft(from)) return;
    from.scene.resume();
    goOn();
  }

  private facts(from: Phaser.Scene): PlayReport {
    const context = contextOf(this.game), now = new Date(), screen = from.scene.key;
    const error = [...this.options.log.entries()].reverse().find((e) => e.kind === 'error' || e.kind === 'rejection')?.text.split('\n')[0]?.slice(0, 200);
    const bar = from instanceof PixelScene ? from.reportBar() : undefined;
    const canvas = { width: this.game.scale.width, height: this.game.scale.height };
    return {
      schemaVersion: REPORT_SCHEMA_VERSION, id: reportId(now, screen), at: now.toISOString(), screen,
      under: this.game.scene.scenes.filter((s) => s !== from && s.sys.isPaused()).map((s) => s.scene.key),
      ...screenFacts(from.sys.settings.data, screen), ...(bar === undefined ? {} : { bar }),
      build: this.options.build, page: context.flags.pageBase, devServer: context.flags.devTools, language: language(), browser: navigator.userAgent,
      window: { width: window.innerWidth, height: window.innerHeight }, keyboard: context.midi?.getStatus().name ?? 'none',
      ...(error ? { error } : {}), kinds: [], text: '', marks: [], picked: [],
      things: from instanceof PixelScene ? thingsDrawn(from.reportButtons(), canvas) : [], sent: false,
    };
  }
}

/** `Phaser.Scenes.RUNNING` and `PAUSED`. */
const RUNNING = 5;
const PAUSED = 6;
