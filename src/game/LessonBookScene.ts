import { areaNameKey, topicNameKey } from '../core/lessons/catalog';
import { suggestedLesson } from '../core/lessons/path';
import type { Medal } from '../core/learn/progress';
import { lessonBookLayout } from '../core/layout/lessonBook';
import { rectCentre } from '../core/layout/rect';
import { MARK } from '../core/text/marks';
import { t, type StringKey } from '../core/text/strings';
import { LESSON_BOOK_PLAN, LESSON_CATALOG, LESSONS } from './lessonContent';
import { startScene } from './scenes';
import { watchKeyBash } from './practice/bashDoor';
import { contextOf } from './context';
import { createBitmap } from './ui/pixel/bitmap';
import { CAP_HEIGHT } from './ui/pixel/font';
import { clefSpaceFor, drawMedalClef } from './practice/prizeGlyphs';
import { INKS } from './ui/lettering/lettering';
import { C } from './ui/pixel/palette';
import type { PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';

/** How long "not written yet" stays beside a placeholder that was pressed (ms of wall time). */
const NOT_YET_MS = 1500;
/**
 * The book's title in the display lettering (d321), in layout cells: its small letters' height, the least it is written at
 * before it is cut, and its baseline under the heading's top, so its capitals and their marks stay on the page.
 * AX-3 provisional: the sizes.
 */
const HEADING = { xHeight: 4.5, least: 3.5, baseline: 8.5 } as const;
/** The smallest a line of the book is written in the sharp text before it is cut: the longest topic names still fit a column whole. */
const ROW_SHRINK = 0.6;
/** A lesson's medal before its name: the clef's rows, and the room it takes. */
const MEDAL = { h: 9, w: 6 } as const;

export interface LessonBookData {
  /** The area to open the book at (its index in the catalog); the suggested lesson's area when left out. */
  area?: number;
}

/**
 * The lesson book (ft_1_39 rule 1, d303), opened from the stand: every topic of the learning catalog, one area a spread. A topic with a written lesson opens it; the rest are ghosted placeholders that say "not written yet"
 * when pressed. The suggested next lesson (rule 13) is written in red ink with ▶ before it. Nothing is locked (rule 2).
 * Left and Right turn the spread, Enter opens the suggested lesson, Esc leaves; a tab per area at the foot.
 */
export class LessonBookScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override pianoNavigation = true;
  protected override pianoByLine = true;
  /** The area the book is open at (its index in the catalog), one a spread. */
  private area = 0;
  /** The placeholder pressed last, saying "not written yet" for a moment. */
  private notYet: string | null = null;
  private notYetTimer: Phaser.Time.TimerEvent | null = null;
  /** Each lesson's medal by lesson id, read from the knowledge document (ft_1_39 slice 2); empty until it is read. */
  private medals: Readonly<Record<string, Medal>> = {};
  /** The titles of the open page that have a lesson, for the help. */
  private written: PixelButton[] = [];
  /** The book was opened at an area, or the student turned the page: the suggestion no longer moves it. */
  private areaFixed = false;

  constructor() {
    super('lessonBook');
  }

  init(data: LessonBookData | undefined): void {
    this.areaFixed = data?.area !== undefined;
    this.area = Math.max(0, data?.area ?? this.suggestedArea());
    this.notYet = null;
  }

  override create(): void {
    this.onWindowKey((event) => this.key(event));
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    super.create();
    // the medals kept come back from the knowledge document: the suggestion moves past the lessons that have one
    void contextOf(this).profiles.knowledge().then((knowledge) => {
      this.medals = knowledge.medals;
      if (!this.areaFixed) this.area = Math.max(0, this.suggestedArea());
      if (this.scene.isActive()) this.redraw();
    });
  }

  /** The area of the suggested lesson (its index in the catalog), or -1 when every lesson has a medal. */
  private suggestedArea(): number {
    const suggested = suggestedLesson(LESSON_BOOK_PLAN, LESSONS, this.medals);
    return LESSON_CATALOG.areas.findIndex((a) => a.id === suggested?.topic[0]);
  }

  protected override back(): void {
    this.leave();
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), lesson: this.written.map((b) => b.screenRect()) };
  }

  protected draw(): void {
    this.sky();
    const areas = LESSON_CATALOG.areas;
    const area = areas[this.area]!;
    const layout = lessonBookLayout(this.px.width, this.mainRows, area.topics.length, areas.length);
    this.register();
    const suggested = suggestedLesson(LESSON_BOOK_PLAN, LESSONS, this.medals);
    // the heading starts right of the door when the door sits in the book's corner
    const headingX = Math.max(layout.heading.x, this.titleX(layout.heading.x));
    const headings = [`${area.id} ${t(areaNameKey(area.id) as StringKey)}`, t(areaNameKey(area.id) as StringKey)];
    const headingRoom = layout.heading.x + layout.heading.w - headingX;
    // the book's title in the display lettering's front set, in the book's black ink (d321, d338); the sharp text when it lacks a letter
    const lettered = this.lettering(headingX, layout.heading.y + HEADING.baseline, headings, { set: 'front', ink: INKS.book, xHeight: HEADING.xHeight, least: HEADING.least, room: headingRoom });
    if (!lettered) this.bookLine(headingX, layout.heading.y, headings, headingRoom, C.umberDark);
    this.written = [];
    area.topics.forEach((topic, k) => {
      const lesson = LESSONS.find((l) => l.topic === topic.id);
      const name = t(topicNameKey(topic.id) as StringKey);
      const row = layout.rows[k]!;
      // a written lesson in ink, the suggested one in red ink; a placeholder ghosted
      const colour = lesson === undefined ? C.umberLight : lesson === suggested ? C.gold : C.white;
      // a lesson with a medal wears it before its name: the clef in gold, silver or bronze, as at the lesson's end (AX-3 provisional)
      const medal = lesson ? this.medals[lesson.id] : undefined;
      const sign = lesson === suggested ? this.label(row.x, row.y, MARK.late, colour) : null;
      const inset = medal ? MEDAL.w + 2 : sign ? sign.width + 3 : 0;
      const clef = medal ? drawMedalClef(this, medal, { x: row.x + MEDAL.w / 2, y: row.y + CAP_HEIGHT / 2 }, clefSpaceFor(MEDAL.h)).setName(`medal:${medal}`) : null;
      if (clef) this.root.add(clef);
      // a topic with no lesson yet says so in its own place for a moment
      const text = this.bookLine(row.x + inset, row.y, [this.notYet === topic.id ? t('lessons.notYet') : name], row.w - inset, colour);
      const shown = inset + Math.ceil(text.width * text.scaleX);
      const box = { x: row.x - 1, y: row.y - 1, w: Math.min(row.w, shown + 2), h: text.height + 2 };
      const button = this.button({
        ...rectCentre(box), width: box.w, height: box.h, label: name, keepCase: true, ownLabel: true, picture: createBitmap(box.w, box.h),
        onClick: () => (lesson ? this.open(lesson.id) : this.sayNotYet(topic.id)),
      });
      if (lesson) this.written.push(button);
      button.attach(text, ...(clef ? [clef] : []), ...(sign ? [sign] : []));
    });
    // a tab per area at the foot; the open one in red ink
    areas.forEach((tabArea, i) => {
      const tab = layout.tabs[i]!;
      const letter = this.label(0, tab.y + Math.floor((tab.h - CAP_HEIGHT) / 2), tabArea.id, i === this.area ? C.gold : C.white);
      letter.centerAt(tab.x + tab.w / 2);
      const button = this.button({
        ...rectCentre(tab), width: tab.w, height: tab.h, label: t(areaNameKey(tabArea.id) as StringKey), keepCase: true, picture: createBitmap(tab.w, tab.h),
        onClick: () => this.turnTo(i),
      });
      button.attach(letter);
    });
    // the page-turn arrows, for the mouse and the touch screen
    const last = areas.length - 1;
    for (const [rect, glyph, to, name] of [[layout.previous, '<', this.area - 1, 'lessons.previousPage'], [layout.next, '>', this.area + 1, 'lessons.nextPage']] as const) {
      if (to < 0 || to > last) continue;
      const arrow = this.label(0, rect.y + Math.floor((rect.h - CAP_HEIGHT) / 2), glyph, C.white);
      arrow.centerAt(rect.x + rect.w / 2);
      this.button({ ...rectCentre(rect), width: rect.w, height: rect.h, label: t(name), keepCase: true, picture: createBitmap(rect.w, rect.h), onClick: () => this.turnTo(to) }).attach(arrow);
    }
    this.inkWriting = false;
  }

  /**
   * A line of the book `room` wide: the first of `candidates` that fits. In the sharp text (d338), which is wider than the
   * pixel font, a line a little too long is written smaller, down to `ROW_SHRINK`, before a shorter one is taken or the last
   * is cut. AX-3 provisional: the smallest size.
   */
  private bookLine(x: number, y: number, candidates: readonly string[], room: number, colour: number): SceneText {
    if (!this.sharp) return this.label(x, y, this.fitLabel(candidates, room), colour);
    const chosen = candidates.find((c) => this.textWidth(c) * ROW_SHRINK <= room) ?? candidates[candidates.length - 1] ?? '';
    const scale = Math.max(ROW_SHRINK, Math.min(1, room / this.textWidth(chosen)));
    const text = this.label(x, y + Math.round(((1 - scale) * CAP_HEIGHT) / 2), this.fitLabel([chosen], Math.floor(room / scale)), colour);
    if (scale < 1) text.setScale(scale);
    return text;
  }

  private key(event: KeyboardEvent): void {
    const last = LESSON_CATALOG.areas.length - 1;
    if (event.key === 'ArrowLeft') this.turnTo(Math.max(0, this.area - 1));
    else if (event.key === 'ArrowRight') this.turnTo(Math.min(last, this.area + 1));
    else if (event.key === 'Enter') {
      const suggested = suggestedLesson(LESSON_BOOK_PLAN, LESSONS, this.medals);
      if (suggested) this.open(suggested.id);
    } else if (event.key === 'Escape') this.leave();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  private turnTo(area: number): void {
    if (area === this.area) return;
    this.area = area;
    this.areaFixed = true;
    this.notYet = null;
    this.redraw();
  }

  private sayNotYet(topic: string): void {
    this.notYet = topic;
    this.notYetTimer?.remove();
    this.notYetTimer = this.time.delayedCall(NOT_YET_MS, () => {
      this.notYet = null;
      this.redraw();
    });
    this.redraw();
  }

  private open(id: string): void {
    startScene(this, 'lesson', { id });
  }

  private leave(): void {
    startScene(this, 'profile');
  }
}
