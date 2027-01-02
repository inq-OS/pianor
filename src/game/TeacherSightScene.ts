import sightJson from '../../content/trainer/sight.json';
import { keyName } from '../core/editor/key';
import type { Curriculum } from '../core/curriculum/curriculum';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { layoutForSettings } from '../core/layout/staffSettings';
import { PASSAGES_A_DAY, sightToday } from '../core/sight/assigned';
import { STYLES } from '../core/solo/chorus';
import { focusOfId } from '../core/sight/focus';
import { localDay, pulseShare, type SightLog, type SightRecord } from '../core/sight/log';
import type { Passage } from '../core/sight/passage';
import type { LearnSettings } from '../core/learn/progress';
import { barsAgain, passageAgain } from '../core/sight/replay';
import { barMarks } from '../core/sight/round';
import { parseSightRules } from '../core/sight/rules';
import { t, type StringKey } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { signedPassage } from './madeSigns';
import { passageContext } from './generatorContent';
import { pieceNames } from './pieceNames';
import { ListenAlong } from './practice/ListenAlong';
import { startScene } from './scenes';
import { sightChanged, sightDraft, stepKey, withSight, type SightDraft } from './teacher/sightForm';
import { TeacherPage } from './TeacherPage';
import { C } from './ui/pixel/palette';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import { PixelImage } from './ui/pixel/PixelObjects';
import { barStrip } from './ui/pixel/sightArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';

/** Whose First sight. */
export interface TeacherSightData {
  player: string;
}

const RULES = parseSightRules(sightJson);
/** The widest intervals a teacher may ask for, in steps of the scale, as the trainer offers them. */
const WIDEST = [1, 2, 3, 4, 7] as const;
/** The focuses said by a word alone, two to a line. */
const PLAIN = [['piece', 'any'], ['rhythm', 'staves']] as const;
/** How far a line under Focus stands in (layout cells). */
const INDENT = 8;
/** The numbers' columns of a passage read, their right edges from the right page's right edge (layout cells). */
const PULSE_COLUMN = 34;
/** The staff of a passage looked at again, from the page's top. */
const STAFF_TOP = 24;

/**
 * The teacher's First sight page for a player (ft_1_49 rule 13): the passages a day and their focus, which open the trainer
 * and lock nothing; Passages read opens their list, the latest first. A press on one shows the very passage on the staff
 * with its numbers and what was right in each bar, and Listen plays it. Laid out as the other settings pages of the register:
 * every press changes the draft and shows it, Save keeps it and stays here (d286, d293).
 */
export class TeacherSightScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private saved: Curriculum | null = null;
  /** The player's learning settings: whether the passages read carry their signs (core_21 rule 44). */
  private settings: Pick<LearnSettings, 'madeSigns'> = {};
  private sightRead: { log: SightLog; learned: string | null } = { log: { passages: [] }, learned: null };
  private draft: SightDraft = sightDraft(undefined);
  private page = 0;
  /** The list of the passages read, over the choices. */
  private listed = false;
  /** The passage looked at again; its music is null when it can no longer be made. */
  private shown: { record: SightRecord; passage: Passage | null } | null = null;
  private view: StaffView | null = null;
  private listening: ListenAlong | null = null;
  private status = '';
  private saving = false;
  private leaving = false;
  private kept = false;

  constructor() {
    super('teacherSight');
  }

  init(data: TeacherSightData): void {
    this.player = data.player;
    this.saved = null;
    this.sightRead = { log: { passages: [] }, learned: null };
    this.draft = sightDraft(undefined);
    this.page = 0;
    this.listed = false;
    this.shown = null;
    this.view = null;
    this.listening = null;
    this.status = '';
    this.saving = false;
    this.leaving = false;
    this.kept = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    this.events.once('shutdown', () => this.stopListening());
    void this.readPlayer();
  }

  private async readPlayer(): Promise<void> {
    const { profiles, pieces } = contextOf(this);
    const { player } = this;
    const [curriculum, read, settings] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.sightOf(player), profiles.learnSettingsOf(player).catch(() => null)]);
    if (!this.scene.isActive() || this.player !== player) return;
    if (curriculum === null || read === null) this.status = t('admin.failed');
    else {
      this.saved = curriculum;
      this.settings = settings ?? {};
      this.draft = sightDraft(curriculum.sight);
      this.sightRead = { ...read, learned: read.learned !== null && pieces.find(read.learned) ? read.learned : null };
    }
    this.redraw();
  }

  protected override back(): void {
    if (this.shown) { this.stopListening(); this.shown = null; this.redraw(); return; }
    if (this.listed) { this.listed = false; this.redraw(); return; }
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  private unsaved(): boolean {
    return this.saved !== null && sightChanged(this.saved.sight, this.draft);
  }

  private change(change: Partial<SightDraft>): void {
    this.draft = { ...this.draft, ...change };
    this.kept = false;
    this.status = '';
    this.leaving = false;
    this.redraw();
  }

  protected draw(): void {
    this.sky();
    this.view = null;
    if (this.shown) {
      this.drawPassage(this.shown.record, this.shown.passage);
      return;
    }
    const book = this.register();
    if (this.saved === null) {
      if (this.status) this.label(book.left.x, book.top, this.status, C.redDark, { maxWidth: book.left.w });
      return;
    }
    if (this.listed) this.drawRead(book);
    else this.drawForm(book);
  }

  /** What is asked: a ruled line a choice, its boxes on the right page; the last line opens the passages read. */
  private drawForm(book: RegisterLayout): void {
    const { left, right } = book;
    const { perDay, focus } = this.draft;
    const first = this.registerTitle(left, book.top, t('teacher.sight')) + 2;
    const off = perDay === null;
    this.ruleToFoot(book, first);
    let y = first;
    // the lines under Focus are one choice, so they stand under it
    const line = (name: string, indent: number, choices: { label: string; chosen: boolean; onClick: () => void }[], disabled = off) => {
      this.label(left.x + indent * INDENT, y, name, disabled ? C.buffDeep : C.umberDark, { maxWidth: left.w - indent * INDENT });
      this.choiceBoxes(right, right.x, y, choices, disabled);
      y += REGISTER.row;
    };
    line(t('teacher.sight.perDay'), 0, [
      { label: t('teacher.sight.off'), chosen: off, onClick: () => this.change({ perDay: null }) },
      ...PASSAGES_A_DAY.map((n) => ({ label: String(n), chosen: perDay === n, onClick: () => this.change({ perDay: n }) })),
    ], false);
    PLAIN.forEach((kinds, i) => line(i === 0 ? t('teacher.sight.focus') : focus.kind === 'piece' && !off ? this.theirPiece(left.w - INDENT) : '', i, kinds.map((kind) => ({ label: t(`teacher.sight.${kind}`), chosen: focus.kind === kind, onClick: () => this.change({ focus: { kind } }) }))));
    line(t('teacher.sight.intervals'), 1, WIDEST.map((widest) => ({ label: String(widest + 1), chosen: focus.kind === 'intervals' && focus.widest === widest, onClick: () => this.change({ focus: { kind: 'intervals', widest } }) })));
    line(t('teacher.sight.style'), 1, STYLES.map((style) => ({ label: t(`teacher.sight.${style}`), chosen: focus.kind === 'style' && focus.style === style, onClick: () => this.change({ focus: { kind: 'style', style } }) })));
    const key = focus.kind === 'key' ? focus : null;
    const step = (by: -1 | 0 | 1) => () => this.change({ focus: stepKey(focus, by) });
    line(t('teacher.sight.key'), 1, [
      { label: '♭', chosen: false, onClick: step(-1) },
      { label: keyName(key?.fifths ?? 0, 'major', contextOf(this).profiles.noteNaming), chosen: key !== null, onClick: step(0) },
      { label: '♯', chosen: false, onClick: step(1) },
    ]);
    line(t('teacher.sight.neighbours'), 2, [true, false].map((chromatic) => ({
      label: t(chromatic ? 'teacher.keys.yes' : 'teacher.keys.no'), chosen: key?.chromatic === chromatic, onClick: () => { if (key) this.change({ focus: { ...key, chromatic } }); },
    })), off || key === null);
    // the day's count is of what is saved, so it goes while the choices say something else
    const today = this.unsaved() ? null : this.today();
    this.label(left.x, y, today ? t('teacher.sight.today', today) : '', C.umberDark, { maxWidth: left.w });
    this.choiceBoxes(right, right.x, y, [{ label: t('teacher.sight.read'), chosen: false, onClick: () => { this.listed = true; this.page = 0; this.redraw(); } }]);
    if (this.status) this.label(left.x, y + REGISTER.row, this.status, C.redDark, { maxWidth: left.w });
  }

  /** The piece their passages are like now: the one being learned, else any music. */
  private theirPiece(room: number): string {
    const { learned } = this.sightRead;
    return learned === null ? t('teacher.sight.noPiece') : pieceNames(contextOf(this).pieces).fit(learned, room, (value) => this.textWidth(value));
  }

  /** Today's passages of what is asked and saved; null when nothing is. */
  private today(): { n: number; of: number } | null {
    const task = this.saved?.sight;
    if (!task) return null;
    const { done, of } = sightToday(task, this.sightRead.log, localDay(new Date()));
    return { n: done, of };
  }

  /** The passages read, the latest first: a ruled line each, a press looks at it again. */
  private drawRead(book: RegisterLayout): void {
    const { left, right } = book;
    const top = this.registerTitle(left, book.top, t('teacher.sight.read'));
    const first = top + REGISTER.row;
    this.ruleToFoot(book, first);
    const passages = [...this.sightRead.log.passages].reverse();
    if (passages.length === 0) {
      this.label(left.x, first, t('teacher.sight.none'), C.umberDark, { maxWidth: left.w });
      return;
    }
    const edge = right.x + right.w;
    const put = (x: number, y: number, value: string, color: number) => this.label(x - this.textWidth(value), y, value, color);
    this.label(right.x, top, t('teacher.sight.level'), C.umberDark);
    put(edge, top, t('teacher.sight.pulse'), C.umberDark);
    put(edge - PULSE_COLUMN, top, t('teacher.sight.right'), C.umberDark);
    const fit = registerRows(first, book.bottom, REGISTER.row);
    const slice = pageOf(passages.length, this.page, { singlePageMax: fit.single, perPage: fit.paged });
    passages.slice(slice.first, slice.first + slice.count).forEach((record, i) => {
      const y = first + i * REGISTER.row;
      this.button({
        x: left.x + left.w / 2, y: y + 4, width: left.w, height: REGISTER.row, look: 'ink', align: 'left', inkBox: true,
        label: `${dayAndMonth(record.day)}  ${this.focusName(record.focus, left.w - 12 - this.textWidth(`${dayAndMonth(record.day)}  `))}`, labelWidth: left.w - 10, onClick: () => this.look(record),
      });
      this.label(right.x, y, String(record.level), C.umberDark);
      put(edge, y, t('practice.percent', { n: Math.round(pulseShare(record) * 100) }), C.ink);
      put(edge - PULSE_COLUMN, y, t('sight.count', { n: record.rightOnTime, of: record.notes }), C.ink);
    });
    if (slice.paged) this.pager(slice, (page) => { this.page = page; this.redraw(); });
  }

  /** A focus as the log names it, in words that fit `room`. */
  private focusName(id: string, room: number): string {
    const focus = focusOfId(id);
    const { pieces, profiles } = contextOf(this);
    if (focus === null) return id;
    switch (focus.kind) {
      case 'piece': return t('teacher.sight.like', { piece: pieceNames(pieces).fit(focus.id, room - this.textWidth(t('teacher.sight.like', { piece: '' })), (value) => this.textWidth(value)) });
      case 'intervals': return t('sight.focus.intervals', { n: focus.widest + 1 });
      case 'style': return t(`sight.focus.${focus.style}`);
      case 'key': return keyName(focus.fifths, 'major', profiles.noteNaming);
      default: return t(`teacher.sight.${focus.kind}`);
    }
  }

  private look(record: SightRecord): void {
    const { pieces } = contextOf(this);
    const passage = passageAgain(record, passageContext(pieces.handWrittenCharts()), (id) => pieces.find(id)?.chart);
    this.shown = { record, passage: passage && signedPassage(passage, this.settings) };
    this.redraw();
  }

  /** The very passage on the staff, over it when it was read and its numbers, and the strip of its bars. */
  private drawPassage(record: SightRecord, passage: Passage | null): void {
    const { width, height, scale } = this.px;
    const name = `${dayAndMonth(record.day)}  ${this.focusName(record.focus, width / 2 - 40)}`;
    this.label(8, 1, name, C.gold);
    const numbers = `${t('teacher.sight.right')} ${t('sight.count', { n: record.rightOnTime, of: record.notes })}   ${t('teacher.sight.pulse')} ${t('practice.percent', { n: Math.round(pulseShare(record) * 100) })}`;
    this.label(width - 8 - this.textWidth(numbers), 1, numbers, C.white);
    const frame = t('teacher.sight.frame', { level: record.level, bars: record.frame.bars, bpm: record.frame.bpm });
    this.label(8, 11, frame, C.white);
    if (!passage) {
      this.label(8, STAFF_TOP, t('teacher.sight.gone'), C.white, { maxWidth: width - 16 });
      return;
    }
    const marks = barMarks({ bars: barsAgain(record, passage.chart) }, RULES);
    if (marks.length > 0) {
      const strip = barStrip(marks);
      this.root.add(new PixelImage(this, width - 8 - strip.width, 13, strip));
    }
    const { profiles } = contextOf(this);
    const options = { viewport: { width: this.scale.width, height: (height - STAFF_TOP - 4) * scale }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, unnamed: true, dynamicRoom: true };
    const layout = layoutForSettings(passage.chart, options, { lines: 'all', barsPerLine: 'auto' });
    this.view = this.own(new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: this.mainTop + STAFF_TOP * scale }));
    this.view.showPage(0, false);
  }

  /** The notes sounding while the passage is played are lit on the staff. */
  override update(): void {
    const sounding = this.listening?.changed();
    if (sounding) this.view?.setCursor(sounding);
  }

  private stopListening(): void {
    this.listening?.stop();
    this.listening = null;
  }

  private toggleListen(passage: Passage): void {
    if (this.listening) this.stopListening();
    else {
      const { audio } = contextOf(this);
      this.listening = new ListenAlong(audio.piano, audio.clock);
      this.listening.start(passage.chart, 100, () => { this.listening = null; this.redraw(); });
    }
    this.redraw();
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.saved === null) return [];
    const passage = this.shown?.passage;
    if (this.shown) {
      if (!passage) return [];
      const on = this.listening !== null;
      return [{ label: t(on ? 'practice.listenStop' : 'practice.listen'), icon: TOOL_ICONS[on ? 'stop' : 'sound'], onClick: () => this.toggleListen(passage) }];
    }
    if (this.listed) return [];
    return [this.saveItem({ unsaved: this.unsaved(), leaving: this.leaving, saved: this.kept }, () => void this.save())];
  }

  /** Saves the task over the player's curriculum as it is now, so nothing set meanwhile is lost; a failed save keeps the draft and says so. */
  private async save(): Promise<void> {
    if (this.saving || !this.unsaved()) return;
    this.saving = true;
    const { player, draft } = this;
    const { profiles } = contextOf(this);
    const now = await profiles.curriculumOf(player).catch(() => null);
    const next = now && withSight(now, draft);
    const ok = next !== null && await profiles.saveCurriculum(player, next);
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    this.status = ok ? '' : t('admin.failed');
    if (ok) {
      this.saved = next;
      this.leaving = false;
      this.kept = !this.unsaved();
    }
    this.redraw();
  }
}

const dayAndMonth = (day: string): string => t('stats.date', { day: Number(day.slice(8)), month: t(`month.${Number(day.slice(5, 7))}` as StringKey) });
