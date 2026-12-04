import { REGISTER } from '../core/layout/register';
import type { SkillChart } from '../core/progression/skillChart';
import { SKILL_NUMBER_ROOM, SKILL_SYMBOL } from '../core/layout/skillChart';
import { isStringKey, t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { TeacherPage } from './TeacherPage';
import { skillChartView } from './ui/pixel/skillArt';

/** Whose chart. */
export interface TeacherSkillsData {
  player: string;
}

/** The rim's radius is the most that fits the left page between its symbols and numbers, and at most this (art pixels). */
const MOST_RADIUS = 34;
const RIM_ROOM = 2 * (3 + SKILL_SYMBOL + SKILL_NUMBER_ROOM);
/** The room a symbol takes above the rim (the gap and the symbol). */
const RIM_ABOVE = 3 + SKILL_SYMBOL;

/**
 * The skill chart of one player on the teacher's screen (ft_1_47): the radar on the left page, and on the right page a ruled
 * line an axis with its symbol, name and the current and best values, the best being what the solid shape shows (never
 * lower) and the current what the dotted ring shows, read from the knowledge document (core_14); an axis it has not measured is read from what the save counts today, and the page
 * marks with "~" each axis still estimated (rule 6). An adult's page, so it has words (the player's card does not, d312). Read only: nothing here
 * changes a save.
 */
export class TeacherSkillsScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  /** The chart, null while read or when the save cannot be. */
  private chart: SkillChart | null = null;
  private failed = false;

  constructor() {
    super('teacherSkills');
  }

  init(data: TeacherSkillsData): void {
    this.player = data.player;
    this.chart = null;
    this.failed = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    const player = this.player;
    void contextOf(this).profiles.skillChartOf(player).then((chart) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (chart === null) this.failed = true;
      else this.chart = chart;
      this.redraw();
    });
  }

  protected override back(): void {
    startScene(this, 'teacher', { player: this.player });
  }

  /** The chart as the page shows it, for the tests. */
  get shown(): SkillChart | null {
    return this.chart;
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    const { left, right } = book;
    const name = contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
    const below = this.registerTitle(left, book.top, t('teacher.skills')) + 4;
    if (this.failed) this.label(left.x, below, t('admin.failed'), C.redDark, { maxWidth: left.w });
    const chart = this.chart;
    if (chart === null) return;
    this.label(left.x, below, name, C.umberDark, { maxWidth: left.w });
    // what the numbers are, at the head of the right page where the title leaves room
    this.note(right, book.top + 2, t('teacher.skills.estimated'), C.umberDark);
    // the radar on the paper in ink, centred on the left page under the name, as large as the page's width and height allow
    const y = below + REGISTER.row;
    const radius = Math.max(12, Math.min(MOST_RADIUS, Math.floor((left.w - RIM_ROOM) / 2), Math.floor((book.bottom - y) / 2) - RIM_ABOVE));
    const view = skillChartView(chart, radius, 'paper');
    const x = left.x + Math.floor((left.w - view.layout.w) / 2);
    this.root.add(new PixelImage(this, x, y, view.bitmap));
    for (const n of view.numbers) {
      const text = this.label(0, y + n.box.y + 2, n.text, n.best === null ? C.umber : C.ink);
      text.x = n.side === 'right' ? x + n.box.x + n.box.w + 2 : x + n.box.x - 2 - text.width;
    }
    // the right page: a line an axis, its symbol then its name, the current and the best value at the page's edge
    const head = t('teacher.skills.head');
    this.label(right.x + right.w - this.textWidth(head), below, head, C.umberDark);
    chart.axes.forEach((axis, i) => {
      const lineY = below + REGISTER.row * (i + 1) + 2;
      const icon = view.symbols[i]!;
      this.root.add(new PixelImage(this, right.x, lineY + Math.floor((REGISTER.row - 2 - icon.height) / 2), icon));
      const key = `skill.${axis.axis}`;
      this.label(right.x + SKILL_SYMBOL + 5, lineY + 2, isStringKey(key) ? t(key) : axis.axis, C.ink);
      // "~" before an axis still estimated from today's counters (rule 6), as the note at the head says
      const value = axis.best === null ? '-' : `${axis.estimated === false ? '' : '~'}${axis.now} / ${axis.best}`;
      this.label(right.x + right.w - this.textWidth(value), lineY + 2, value, axis.best === null ? C.umber : C.ink);
    });
    this.ruleToFoot(book, below);
  }
}
