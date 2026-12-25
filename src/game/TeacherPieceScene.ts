import { missedMost, stepTempoTarget, tempoTargetOf } from '../core/autotrain/teacher';
import type { Curriculum, CurriculumPiece } from '../core/curriculum/curriculum';
import { weekdayOf } from '../core/island/teacher';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import type { Chart } from '../core/chart';
import { isStuck, learnRows, toldSteps, type LearnRows, type ToldStep } from '../core/learn/stepRows';
import { formatBarList } from '../core/piece/barList';
import { timesMark } from '../core/text/marks';
import { clipToWidth } from '../core/text/clip';
import { fitScale, SMALLEST_BUTTON_SCALE } from '../core/text/fitText';
import { EMPTY_PRACTICE_LOG, piecePlays } from '../core/progression/practiceLog';
import { t, type StringKey } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
import { giving } from './teacher/giving';
import { startScene } from './scenes';
import { FIELDS, MAIN_FIELDS, STEPS, fieldValues, newCurriculumPiece, stepField, withPiece, withoutPiece, type Field } from './teacher/curriculumForm';
import { C } from './ui/pixel/palette';
import { stageSymbol, SYMBOL_WIDTH } from './ui/sharp/grindShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';

/** Whose curriculum, and which piece: none to pick one first (Add), or one on it to set it again. */
export interface TeacherPieceData {
  player: string;
  piece?: string;
  page?: number;
  /** The page as she left it for a look elsewhere, handed back so the look loses no change. */
  left?: TeacherPieceLeft;
}

/**
 * Her page as it stands, nothing saved: the player, the piece as she is setting it, her Tempo target once she moved it, and
 * More open or not. The learning stats (ft_1_32.AC25) and the player's map (ft_1_62.AC13) take it along and hand it back.
 */
export interface TeacherPieceLeft {
  readonly player: string;
  readonly draft: CurriculumPiece;
  readonly tempoTarget?: number;
  readonly more: boolean;
}

/** The page's data for the way back to it as she left it. */
export const backToPiece = (left: TeacherPieceLeft): TeacherPieceData => ({ player: left.player, piece: left.draft.piece, left });

/** A step button's width and the room between two (an inked box each, d130). */
const STEP = { w: 22, gap: 4 } as const;
/** The Tempo target's small and big step, percent (ft_1_35 rule 12). */
const TARGET_STEPS = [-5, -1, 1, 5] as const;
/** Learn's layers whose steps ask again and again, and how tall their signs stand on their lines. */
const LAYERS = ['notes', 'pulse'] as const;
const SIGN_H = 10;

/**
 * Setting one curriculum piece (ft_1_26.AC3): with no piece, the pieces not yet on the player's curriculum to pick
 * from; then its deadline and priority 1 to 10, and under More the base expectation and the numbers X, Y, Z and B (d139
 * point 4). Save puts it on the curriculum, Remove takes it off, Back leaves it as it was. The rules are in
 * `teacher/curriculumForm`.
 *
 * Written in her register (d145): the pieces to pick from down the left page and on down the right; a piece's
 * name at the head of the left page, its fields on ruled lines under it, and their steps in inked boxes on the right page.
 */
export class TeacherPieceScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  /** No player here (d088): the toolbar shows no name, rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  /** An administrative screen: the application layer, its words and icons sharp (d338). */
  protected override sharpText = true;
  private start: TeacherPieceData = { player: '' };
  /** The player's curriculum as saved; null while it is read, or when it cannot be. */
  private curriculum: Curriculum | null = null;
  /** The piece as she is setting it; null while she picks a piece. */
  private draft: CurriculumPiece | null = null;
  private more = false;
  /** Why the last save failed, or empty. */
  private status = '';
  private saving = false;
  /** The player's Tempo target for the piece as saved and as she sets it, the bars missed most (ft_1_35 rules 10, 12; ft_1_26.AC11) and the runs in a row at Learn's steps (ft_1_64 rule 18); null while read. */
  private tempo: { saved: number; draft: number; missed: string; rows: LearnRows; chart: Chart } | null = null;

  constructor() {
    super('teacherPiece');
  }

  init(data: TeacherPieceData): void {
    this.start = data;
    this.more = data.left?.more ?? false;
    this.curriculum = null;
    this.draft = null;
    this.status = '';
    this.saving = false;
    this.tempo = null;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    const { player, piece } = this.start;
    void contextOf(this).profiles.curriculumOf(player).then((curriculum) => {
      if (!this.scene.isActive()) return;
      if (curriculum === null) this.status = t('admin.failed');
      else {
        this.curriculum = curriculum;
        if (this.start.left !== undefined) this.draft = this.start.left.draft;
        else if (piece !== undefined) this.draft = curriculum.pieces.find((p) => p.piece === piece) ?? newCurriculumPiece(piece, dayString(new Date()));
      }
      if (this.draft !== null) this.readTempo(player, this.draft.piece);
      this.redraw();
    });
  }

  /** The player's Tempo target for the piece and the bars they miss most, from their learning and their practice log. */
  private readTempo(player: string, pieceId: string): void {
    const { profiles, pieces } = contextOf(this);
    const chart = pieces.find(pieceId)?.chart;
    if (!chart) return;
    void Promise.all([profiles.learnProgressFor(player, pieceId), profiles.practiceLogOf(player).catch(() => null)]).then(([progress, log]) => {
      if (!this.scene.isActive() || progress === null || this.draft?.piece !== pieceId) return;
      const target = tempoTargetOf(progress);
      this.tempo = { saved: target, draft: this.start.left?.tempoTarget ?? target, missed: formatBarList(missedMost(progress, piecePlays(log ?? EMPTY_PRACTICE_LOG, pieceId), chart.bars.length), chart), rows: learnRows(progress), chart };
      this.redraw();
    });
  }

  /** The Tempo target as the page shows it now, for the tests. */
  get tempoTarget(): number | null {
    return this.tempo?.draft ?? null;
  }

  protected override back(): void {
    startScene(this, 'teacher', { player: this.start.player });
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    if (this.status && (this.draft === null || this.curriculum === null)) this.label(book.left.x, book.bottom - REGISTER.row, this.status, C.redDark, { maxWidth: book.left.w });
    const curriculum = this.curriculum;
    if (curriculum === null) return;
    if (this.draft === null) this.drawPicker(book, curriculum);
    else this.drawForm(book, curriculum, this.draft);
  }

  /** The pieces this build offers that are not on the player's curriculum yet, down the left page and on down the right; a click sets the chosen one. */
  private drawPicker(book: RegisterLayout, curriculum: Curriculum): void {
    const { pieces } = contextOf(this);
    const first = this.registerTitle(book.left, book.top, t('teacher.pick')) + 2;
    const taken = new Set(curriculum.pieces.map((p) => p.piece));
    const free = pieces.list().filter((p) => !taken.has(p.chart.id));
    const fit = registerRows(first, book.bottom, REGISTER.row);
    // the right page has the heading's room too, so both pages hold the same number of lines
    const slice = pageOf(free.length, this.start.page ?? 0, { singlePageMax: 2 * fit.single, perPage: 2 * fit.paged });
    const lines = slice.paged ? fit.paged : fit.single;
    const width = (value: string) => this.textWidth(value);
    const names = pieceNames(pieces);
    free.slice(slice.first, slice.first + slice.count).forEach((piece, i) => {
      const page = i < lines ? book.left : book.right;
      const y = first + (i % lines) * REGISTER.row;
      this.button({
        x: page.x + page.w / 2, y: y + 4, width: page.w, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: names.fit(piece.chart.id, page.w - 6, width), labelWidth: page.w - 6,
        onClick: () => startScene(this, 'teacherPiece', { player: this.start.player, piece: piece.chart.id }),
      });
    });
    const rules = Array.from({ length: lines + 1 }, (_, i) => first + i * REGISTER.row - 2);
    this.ruling(book, rules, [], first - 2, first + lines * REGISTER.row - 2);
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacherPiece', { player: this.start.player, page }));
  }

  /** The piece's name at the head of the left page, then a ruled line per field, its value at the page's edge and its steps on the right page; the pages ruled on to their foot. */
  private drawForm(book: RegisterLayout, curriculum: Curriculum, draft: CurriculumPiece): void {
    const { pieces } = contextOf(this);
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, pieceNames(pieces).whole(draft.piece)) + 4;
    const values = fieldValues(draft, curriculum);
    const today = dayString(new Date());
    const fields = this.more ? FIELDS : MAIN_FIELDS;
    const width = (value: string) => this.textWidth(value);
    fields.forEach((field, i) => {
      const y = first + i * REGISTER.row;
      const value = field === 'deadline' ? `${t(`weekday.${weekdayOf(draft.deadline)}` as StringKey)} ${draft.deadline}` : String(values[field]);
      this.label(left.x + left.w - width(value), y, value, C.ink);
      this.label(left.x, y, t(`teacher.field.${field}`), C.umberDark, { maxWidth: left.w - width(value) - 6 });
      const [small, big] = STEPS[field];
      const steps = small === big ? [-small, small] : [-big, -small, small, big];
      steps.forEach((by, j) => {
        this.button({
          x: right.x + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: by > 0 ? `+${by}` : String(by), onClick: () => this.step(field, by, today),
        });
      });
    });
    // the Tempo layer's target for this player, in whole percents of the written tempo, and the bars that would not hold
    const tempo = this.tempo;
    if (tempo !== null) {
      const y = first + fields.length * REGISTER.row;
      this.valueLine(left, y, t('teacher.field.tempoTarget'), C.umberDark, `${tempo.draft}%`, C.ink);
      TARGET_STEPS.forEach((by, j) => {
        const next = stepTempoTarget(tempo.draft, by);
        this.button({
          x: right.x + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: by > 0 ? `+${by}` : String(by), disabled: next === tempo.draft, onClick: () => { this.tempo = { ...tempo, draft: next }; this.redraw(); },
        });
      });
      this.valueLine(left, y + REGISTER.row, t('teacher.field.missedMost'), C.umberDark, tempo.missed || '-', tempo.missed ? C.redDark : C.ink);
      const layers = LAYERS.filter((layer) => layer === 'notes' || tempo.rows[layer].length > 0);
      // on a small screen the numbers under More need the room, and the foot stays free for a failed save
      if (y + (3 + layers.length) * REGISTER.row <= book.bottom) {
        this.label(left.x, y + 2 * REGISTER.row, t('teacher.field.tries'), C.umberDark);
        layers.forEach((layer, i) => this.drawTries(book, y + (2 + i) * REGISTER.row, layer, tempo));
      }
    }
    // every line of both pages ruled to the foot (the art review); what went wrong on the last of them
    const last = this.ruleToFoot(book, first);
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
  }

  /**
   * A line of a Learn layer (ft_1_64 rule 18): its sign at the left page's edge, and on the right page the step that took the most
   * runs in a row that did not count, with how many, and first the one the student is at now (`toldSteps`); red while
   * the student is stuck.
   */
  private drawTries({ left, right }: RegisterLayout, y: number, layer: (typeof LAYERS)[number], { rows, chart }: { rows: LearnRows; chart: Chart }): void {
    const steps = toldSteps(rows[layer]);
    const said = ({ step: { first, last, hand }, now, runs }: ToldStep) => {
      const alone = hand ? ` ${t(hand === 'RH' ? 'homework.hand.right' : 'homework.hand.left')}` : '';
      return `${t(now ? 'teacher.tries.now' : 'teacher.tries.before', { bars: formatBarList([{ first, last }], chart) })}${alone} ${timesMark(runs)}`;
    };
    const value = steps.length === 0 ? '-' : steps.map(said).join(', ');
    const scale = fitScale(this.textWidth(value), right.w, SMALLEST_BUTTON_SCALE);
    this.scaled(right.x, y, clipToWidth(value, right.w / scale + 1e-6, (v) => this.textWidth(v)), steps.some((r) => isStuck(r.step.now)) ? C.redDark : C.ink, scale);
    const sign = { width: SIGN_H * SYMBOL_WIDTH, height: SIGN_H, parts: stageSymbol(layer, 0, 0, SIGN_H, chart.meterMap[0]!) };
    this.root.add(new SharpImage(this, left.x + left.w - sign.width, y - 1.5, sign, new Map(), this.root.scaleX).setName(`tries:${layer}`));
  }

  private step(field: Field, by: number, today: string): void {
    if (this.draft === null || this.curriculum === null) return;
    this.draft = stepField(this.draft, field, by, today, this.curriculum);
    this.redraw();
  }

  /** Save and More (or Less) while setting a piece, Remove for one already on the curriculum, and Learning: the player's learning stats of it. */
  protected override toolbarItems(): ToolbarItem[] {
    const { draft, curriculum } = this;
    if (draft === null || curriculum === null) return [];
    const left = (): TeacherPieceLeft => {
      // a target not read yet is still the one she came back with; one she has not moved is read anew
      const moved = this.tempo === null ? this.start.left?.tempoTarget : this.tempo.draft === this.tempo.saved ? undefined : this.tempo.draft;
      return { player: this.start.player, draft, more: this.more, ...(moved === undefined ? {} : { tempoTarget: moved }) };
    };
    const on = curriculum.pieces.some((p) => p.piece === draft.piece);
    return [
      { label: t('teacher.save'), onClick: () => void this.save(withPiece(curriculum, draft, new Date().toISOString())) },
      { label: t(this.more ? 'teacher.less' : 'teacher.more'), onClick: () => { this.more = !this.more; this.redraw(); } },
      ...(on ? [{ label: t('teacher.remove'), onClick: () => void this.save(withoutPiece(curriculum, draft.piece)) }] : []),
      // the player's learning records of the piece, as the student's own learning stats show them (ft_1_32.AC25)
      { label: t('teacher.learning'), onClick: () => startScene(this, 'learn-stats', { chartId: draft.piece, forTeacher: left() }) },
      // the student's map of the piece, only looked at (ft_1_62 rule 9)
      { label: t('teacher.map'), onClick: () => startScene(this, 'pieceMapRead', { from: 'teacherPiece', left: left() }) },
    ];
  }

  /** Saves the player's curriculum (its own save document, d136) and goes back; a failed save stays here and says so. */
  private async save(next: Curriculum): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const { profiles, pieces } = contextOf(this);
    const tempo = this.tempo;
    const chart = this.draft === null ? undefined : pieces.find(this.draft.piece)?.chart;
    // the Tempo target is kept in the player's learning records, beside the curriculum (ft_1_35 rule 12)
    const ok = await profiles.saveCurriculum(this.start.player, next)
      && (tempo === null || chart === undefined || tempo.draft === tempo.saved || await profiles.setTempoTargetOf(this.start.player, chart, tempo.draft));
    this.saving = false;
    if (ok) {
      // a piece given from the manager's page is on a curriculum now: the offer on the teacher's screen ends (ft_Y_19.AC5)
      if (giving.piece !== null && next.pieces.some((p) => p.piece === giving.piece)) giving.piece = null;
      this.back();
      return;
    }
    this.status = t('admin.failed');
    this.redraw();
  }
}
