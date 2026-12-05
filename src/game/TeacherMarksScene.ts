import { REGISTER, type RegisterLayout } from '../core/layout/register';
import type { TeacherMark } from '../core/knowledge/assessment';
import type { Knowledge } from '../core/knowledge/knowledge';
import { TEACHER_QUALITIES, topicReport, type TeacherQuality, type TopicReport } from '../core/knowledge/report';
import { topicNameKey } from '../core/lessons/catalog';
import { isStringKey, t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { readRoadInput, roadsOf } from './road/roadData';
import { startScene } from './scenes';
import { planTopics } from './teacher/markTopics';
import { C } from './ui/pixel/palette';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';

/** Whose marks: the player chosen on the teacher's list. */
export interface TeacherMarksData {
  player: string;
}

type Mark = 1 | 2 | 3 | 4;
const MARKS: readonly Mark[] = [1, 2, 3, 4];
/** A mark button and the room between two (an inked box each, as on the plans page). */
const STEP = { w: 22, gap: 2 } as const;
/** Topic rows on the left page: two ruled lines each (the name and rung, then the results). */
const TOPIC_ROWS = 2;

/**
 * The teacher's report and marks per topic (ft_1_43 rule 6 inside the game, core_14.AC7): the left page lists the topics of
 * the player's plans, each with its rung, its last three first-try shares with a trend sign and the answer time; a press
 * picks one. The right page gives a mark 1 to 4 for touch, posture and expression, each shown beside the mark kept before
 * (d286) until Keep on the toolbar writes them as the player's evidence (`ProfileService.addTeacherMarks`). Written in the
 * teacher's register (d145) in the application layer's sharp text (d338).
 */
export class TeacherMarksScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private topics: string[] = [];
  private knowledge: Knowledge | null = null;
  private chosen: string | null = null;
  private page = 0;
  /** Marks set but not kept, per topic, so picking another topic loses none (d286). */
  private drafts: Record<string, Partial<Record<TeacherQuality, Mark>>> = {};
  private status = '';
  private saving = false;
  /** Back was pressed once with marks not kept: a second press leaves without keeping them (d286). */
  private leaving = false;

  constructor() {
    super('teacherMarks');
  }

  init(data: TeacherMarksData): void {
    this.player = data.player;
    this.topics = [];
    this.knowledge = null;
    this.chosen = null;
    this.page = 0;
    this.drafts = {};
    this.status = '';
    this.saving = false;
    this.leaving = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    void this.read();
  }

  private async read(): Promise<void> {
    const player = this.player;
    const context = contextOf(this);
    const input = await readRoadInput(context, player);
    if (!this.scene.isActive() || this.player !== player) return;
    this.topics = planTopics(roadsOf(input));
    this.knowledge = input.knowledge;
    this.chosen ??= this.topics[0] ?? null;
    this.redraw();
  }

  protected override back(): void {
    if (this.topics.some((topic) => this.unkept(topic)) && !this.leaving) { this.leaving = true; this.status = t('teacher.cast.leave'); this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  /** The report of each topic shown, for the tests. */
  get reports(): readonly TopicReport[] {
    const knowledge = this.knowledge;
    return knowledge ? this.topics.map((topic) => topicReport(knowledge, topic)) : [];
  }

  /** The topic picked and the marks set but not kept, for the tests. */
  get marking(): { topic: string | null; draft: Partial<Record<TeacherQuality, Mark>> } {
    return { topic: this.chosen, draft: this.draft };
  }

  /** The marks set on the topic picked. */
  private get draft(): Partial<Record<TeacherQuality, Mark>> {
    return this.chosen === null ? {} : (this.drafts[this.chosen] ?? {});
  }

  private unkept(topic: string): boolean {
    return Object.keys(this.drafts[topic] ?? {}).length > 0;
  }

  private playerName(): string {
    return contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    this.drawTopics(book);
    if (this.chosen !== null) this.drawMarks(book, this.chosen);
  }

  private drawTopics(book: RegisterLayout): void {
    const { left } = book;
    const first = this.registerTitle(left, book.top, t('teacher.marks')) + 4;
    this.label(left.x, first, this.playerName(), C.umberDark, { maxWidth: left.w });
    const knowledge = this.knowledge;
    if (knowledge === null) return;
    if (this.topics.length === 0) {
      this.note(left, first + REGISTER.row, t('teacher.marks.none'), C.umber);
      return;
    }
    // as many topics as the page holds, a page at a time
    const top = first + REGISTER.row;
    const fits = Math.max(1, Math.floor((book.bottom - top - REGISTER.row) / (TOPIC_ROWS * REGISTER.row)));
    const pages = Math.ceil(this.topics.length / fits);
    this.page = Math.min(this.page, pages - 1);
    this.topics.slice(this.page * fits, (this.page + 1) * fits).forEach((topic, i) => {
      const y = top + i * TOPIC_ROWS * REGISTER.row;
      const r = topicReport(knowledge, topic);
      // a dot marks a topic with marks set but not kept yet
      const label = `${this.chosen === topic ? '✓ ' : ''}${topicName(topic)}${this.unkept(topic) ? ' •' : ''}  ${t(`mastery.${r.rung}`)}`;
      this.button({ x: left.x + left.w / 2, y: y + 4, width: left.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: left.w - 6, onClick: () => this.pick(topic) })
        .setActive(this.chosen === topic);
      this.label(left.x + 4, y + REGISTER.row, resultsLine(r), C.ink, { maxWidth: left.w - 4 });
    });
    if (pages > 1) {
      const y = book.bottom - REGISTER.row;
      const turn = (by: number, label: string, x: number) =>
        this.button({ x, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick: () => { this.page = (this.page + by + pages) % pages; this.redraw(); } });
      turn(-1, '‹', left.x + STEP.w / 2);
      this.label(left.x + STEP.w + 4, y, `${this.page + 1}/${pages}`, C.umberDark);
      turn(1, '›', left.x + left.w - STEP.w / 2);
    }
  }

  private pick(topic: string): void {
    this.chosen = topic;
    this.leaving = false;
    this.status = '';
    this.redraw();
  }

  private drawMarks(book: RegisterLayout, topic: string): void {
    const { right } = book;
    const knowledge = this.knowledge;
    if (knowledge === null) return;
    const kept = topicReport(knowledge, topic).marks;
    let y = book.top + 2;
    this.label(right.x, y, topicName(topic), C.umberDark, { maxWidth: right.w });
    y += REGISTER.row;
    for (const quality of TEACHER_QUALITIES) {
      // the mark kept before, and the one set, so the change is seen before Keep (d286)
      const before = kept[quality];
      const set = this.draft[quality];
      const value = set === undefined ? (before === undefined ? '-' : String(before)) : `${before ?? '-'} → ${set}`;
      this.valueLine(right, y, t(`teacher.marks.quality.${quality}`), C.umberDark, value, set === undefined ? C.ink : C.redDark);
      y += REGISTER.row;
      MARKS.forEach((mark, j) => {
        const cx = right.x + j * (STEP.w + STEP.gap) + STEP.w / 2;
        this.button({ x: cx, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: `${set === mark ? '✓' : ''}${mark}`, tooltip: t(`teacher.marks.mark.${mark}`), onClick: () => this.set(quality, mark) })
          .setActive(set === mark);
      });
      y += REGISTER.row;
    }
    if (this.status) this.note(right, y + 2, this.status, this.status === t('admin.failed') || this.leaving ? C.redDark : C.umberDark);
  }

  /** A mark set; the same mark pressed again takes it off. */
  private set(quality: TeacherQuality, mark: Mark): void {
    const topic = this.chosen;
    if (topic === null) return;
    const draft = { ...this.draft };
    if (draft[quality] === mark) delete draft[quality];
    else draft[quality] = mark;
    this.drafts = { ...this.drafts, [topic]: draft };
    this.leaving = false;
    this.status = '';
    this.redraw();
  }

  protected override toolbarItems(): ToolbarItem[] {
    const any = this.topics.some((topic) => this.unkept(topic));
    return any ? [{ label: t('teacher.marks.keep'), disabled: this.saving, onClick: () => void this.keep() }] : [];
  }

  private async keep(): Promise<void> {
    const player = this.player;
    const at = new Date().toISOString();
    // Keep keeps the marks of every topic set, each topic its own mark
    const marks: TeacherMark[] = this.topics.flatMap((topic) =>
      TEACHER_QUALITIES.flatMap((ref) => {
        const mark = this.drafts[topic]?.[ref];
        return mark === undefined ? [] : [{ at, topics: [topic], ref, mark }];
      }));
    if (marks.length === 0) return;
    this.saving = true;
    this.redraw();
    const { profiles } = contextOf(this);
    const ok = await profiles.addTeacherMarks(marks, player);
    if (!this.scene.isActive() || this.player !== player) return;
    this.saving = false;
    if (ok) {
      this.knowledge = await profiles.knowledgeOf(player);
      this.drafts = {};
    }
    this.status = ok ? t('teacher.marks.kept', { name: this.playerName() }) : t('admin.failed');
    this.redraw();
  }
}

function topicName(topic: string): string {
  const key = topicNameKey(topic);
  return isStringKey(key) ? t(key) : topic;
}

/** The last three first-try shares, newest first, the trend sign and the answer time; numbers and signs only (d312). */
function resultsLine(r: TopicReport): string {
  const shares = r.last.map((x) => `${Math.round(x.share * 100)}%`).join(' ');
  const trend = r.trend === null ? '' : ` ${t(`teacher.marks.trend.${r.trend}`)}`;
  const time = r.latencyMs === null ? '' : `  ${t('teacher.marks.seconds', { s: (r.latencyMs / 1000).toFixed(1) })}`;
  return shares === '' ? '-' : `${shares}${trend}${time}`;
}
