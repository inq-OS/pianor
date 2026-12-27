import { bareLayout, pressBare, type PlayedColumn } from '../core/layout/barePiano';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { contextOf } from './context';
import { startScene } from './scenes';
import { PixelScene } from './ui/pixel/PixelScene';
import { DEFAULT_THEME, StaffView, type StaffTheme } from './ui/staff/StaffView';

/** The paper stands this many layout cells clear of the main area's top and foot. */
const PAPER_MARGIN = 4;
/** The names in the notes' own ink: here they are half of what is read, from the piano's bench. */
const THEME: StaffTheme = { ...DEFAULT_THEME, hint: `#${DEFAULT_THEME.ink.toString(16).padStart(6, '0')}` };

/**
 * The bare piano (ft_1_07.AC11), from the keyboard on the main menu: no player, piece, judge, XP or save. The piano sounds as
 * everywhere, and every key played is written on a grand staff with its name; a full staff is cleared by the next key. What
 * stands where is `core/layout/barePiano.ts`.
 */
export class BarePianoScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = false;
  private played: readonly PlayedColumn[] = [];
  private staff: StaffView | null = null;

  constructor() {
    super('barePiano');
  }

  override create(): void {
    this.played = []; // the scene object is kept between visits
    this.input.keyboard?.on('keydown-ESC', () => this.back());
    this.events.once('shutdown', contextOf(this).keyboard.onNote((event) => {
      // nothing is written while the help lies over the staff
      if (!this.scene.isActive() || event.kind !== 'on' || event.velocity === 0) return;
      const played = pressBare(this.played, event.midi, event.timeMs);
      if (played === this.played) return;
      this.played = played;
      this.writeStaff();
    }));
    // every key is music here, so the way out is called up as on any screen that plays (ft_1_90 rule 11)
    this.playsPiano({});
    super.create();
  }

  protected override back(): void {
    startScene(this, 'profiles');
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected draw(): void {
    this.sky();
    this.writeStaff();
  }

  private writeStaff(): void {
    this.staff?.destroy();
    const { scale } = this.px, { profiles, pianoRange } = contextOf(this);
    const height = Math.max(1, (this.mainRows - 2 * PAPER_MARGIN) * scale);
    const layout = bareLayout(this.played, { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), noteNaming: profiles.noteNaming }, pianoRange?.() ?? null);
    this.staff = new StaffView(this, layout, THEME, { noteNames: true, fingers: false }, { x: 0, y: this.mainTop + PAPER_MARGIN * scale });
  }
}
