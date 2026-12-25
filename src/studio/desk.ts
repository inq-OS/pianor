/**
 * The lessons desk (ft_1_43 rule 3, the maintainer's pick): the teacher edits on a picture of the lesson screen as the student
 * will see it. Blocks come from the rail on the left onto the stage; a click chooses a block, whose tools sit on the right; a
 * teacher-only note never goes on the picture but in a green box beside it; the steps are small cards along the bottom. Every
 * change goes through `edit`, which keeps it (rule 8). The rules of the edits are in `src/core/studio/edit.ts`.
 */
import type { AskedKeys, Block, FingerMarkBlock, LessonSource, StepKind } from '../core/lessons/source';
import { STEP_KINDS } from '../core/lessons/source';
import type { Catalog } from '../core/lessons/catalog';
import { ledgerLinePositions, midiToSpelling, noteName, staffPosition } from '../core/chart/pitch';
import { remindsOfSigns } from '../core/lessons/chart';
import { saysTerm } from '../core/lessons/knownMarks';
import { hasMark, toggleMark } from '../core/studio/staffMarks';
import { spellingsOf, standingMarks, type LessonMark } from '../core/lessons/lesson';
import { isCadence } from '../core/lessons/parts';
import { language } from '../core/text/language';
import { defaultNoteNaming } from '../core/text/noteName';
import { markText } from '../game/markText';
import { playedSteps } from '../core/lessons/run';
import { exerciseOf, medalStepOf, type Exercise, type Task } from '../core/studio/exercises';
import { topicName } from '../core/studio/names';
import { addBlock, addStep, moveStep, pressFingerKey, removeStep, setBlock, toggleNote } from '../core/studio/edit';
import { asksOf } from '../core/studio/ways';
import { changeOption, pickLacks } from '../core/studio/pickEdit';
import { pressAnswer } from '../core/studio/ownAnswer';
import { addNote, type StaffBlock } from '../core/studio/staffEdit';
import { FINGER_COLOURS, fingerView } from '../core/layout/fingerMarks';
import { lessonKeyRange, lessonKeys } from '../core/layout/lessonKeys';
import { presetFingers } from '../core/fingering/preset';
import { t, type StringKey } from '../core/text/strings';
import { h, hex, svg } from './dom';
import { onRoot } from '../core/lessons/roots';
import { groupOf } from '../core/studio/rootsEdit';
import { newSpot } from '../core/studio/spotEdit';
import { KEYS, PAPER, PAPER_SCALE, STAGE, readPress, stagedKeys, stagedStaff, type StagedKey } from './stage';
import { drawOver, keyBoxes, spotKeys, type KeyBox } from './overPicture';
import { rootWord, rootsCard } from './rootsTools';
import { drawFlow, wayTools, type FlowProps } from './flowView';
import { INK, chosenOutline, drawMarks, drawStaff } from './staffSvg';
import { editedAnswer, stagedPicks } from './pickPicture';
import { DRAWING, RAIL, answerWords, blockName, blockTools, editStaff, writtenName, type Desk, type DeskState, type Fingers } from './tools';
import { changedTag, drawVersionBar, hiddenHere, standingTools, staleWords, versionCard, type VersionDesk } from './versions';
import { printButton } from './printSheet';
import { STEP_SYMBOL } from './view';

const fingersOf = (blocks: readonly Block[]): Fingers | undefined => blocks.find((b): b is Fingers => b.type === 'fingers' && !b.teacherOnly);
/** Every step's finger marks as chords, those of the steps before `at`, how many there are up to it, and the last of them. */
function fingersTo({ steps }: LessonSource, at: number): { chords: FingerMarkBlock[][]; chordsBefore: FingerMarkBlock[][]; focus: number; lastFingers: Fingers | undefined } {
  const placed = steps.map((s) => fingersOf(s.blocks)), upTo = placed.slice(0, at + 1).filter((f) => f !== undefined);
  const marksOf = (all: typeof placed) => all.flatMap((f) => (f ? [f.marks] : []));
  return { chords: marksOf(placed), chordsBefore: marksOf(placed.slice(0, at)), focus: upTo.length, lastFingers: upTo.at(-1) };
}
const stepName = (kind: StepKind) => t(`studio.step.${kind}` as StringKey);

/** A new block of `type` on a step whose staff holds `notes`; finger marks are filled from the auto-fingering after the chords `before` (ft_1_44 rule 2). */
function emptyBlock(type: Block['type'], blocks: readonly Block[], notes: readonly number[], before: readonly (readonly FingerMarkBlock[])[]): Block {
  switch (type) {
    case 'fingers': return { type, marks: notes.length ? presetFingers(notes, 'R', before) : [{ midi: 60, finger: 1 }] };
    case 'say': return { type, text: '…' };
    case 'note': return { type, text: '…', teacherOnly: true };
    case 'staff': return { type, notes: notes.length ? [...notes] : [60], marks: [] };
    case 'keys': return { type, notes: notes.length ? [...notes] : [60] };
    case 'sound': return { type, notes: notes.length ? [...notes] : [60], shown: false };
    case 'task': return { type };
    case 'spotlight': return newSpot(blocks);
    // never on the rail: it comes from live mode
    case 'drawing': return { type, strokes: [{ ink: 'green', on: 'page', points: [[0.5, 0.5]] }] };
  }
}

/** Where the band of teacher cards starts on the stage (under the keyboard), and the height of one card's row. */
export const CARD_BAND = 168;
const CARD_ROW = 18;
/** The most characters a card shows on the picture; the whole text is in its tools. */
const CARD_CHARS = 44;
/** The steps in a row under the picture, or the lesson's flow (rule 10). */
const viewSwitch = (state: DeskState, choose: (next: Partial<DeskState>) => void) => h('div', { class: 'choices', 'data-part': 'desk-view' }, ...([[false, '▦', 'studio.flow.steps'], [true, '⑂', 'studio.flow']] as const).map(([to, sign, key]) => h('button', { 'aria-pressed': String((state.flow ?? false) === to), 'data-action': to ? 'show-flow' : 'show-steps', onclick: () => choose({ flow: to, chosen: null }) }, `${sign} ${t(key)}`)));

/** The lesson with the step looked at on the root chosen, and which root that is; as written without one. */
function onRootSeen(written: LessonSource, { step, root }: DeskState): { lesson: LessonSource; looked: number | null } {
  const group = root == null ? null : groupOf(written, step);
  return group && root != null && root < group.roots.length ? { lesson: onRoot(written, group, root), looked: root } : { lesson: written, looked: null };
}

/** A plain keyboard with no presses of its own. */
const drawnKeys = (keys: readonly StagedKey[]) => [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)].map((k) =>
  svg('rect', { x: k.x, y: KEYS.y, width: k.w, height: k.black ? 26 : 42, fill: k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5 }));

/** The flow, when it is shown; in a version only the version's own steps lead elsewhere than the master's do. */
const flowOf = (state: DeskState, desk: Omit<FlowProps, 'refused' | 'may'>, { readOnly, view }: VersionDesk): FlowProps | null =>
  (state.flow ? { ...desk, refused: state.refused ?? null, may: (i) => !readOnly && (!view || view.steps[i]?.origin === null) } : null);

/**
 * The desk for `written`, the lesson as kept, at `state`; `edit` keeps the lesson as
 * `change` makes it from the one kept now (text just typed may be newer than what is drawn), `choose` moves to another step or block, `leave` goes back,
 * `picture` draws another step's picture for the flow (rule 10), `play` plays the lesson from a step in the lesson screen, `teach` with a student in live mode (rule 7); `versions` is the layer edited or looked at (rule 4); `exercises` are the questions a task can ask, by the catalog's areas.
 */
export function drawDesk(written: LessonSource, state: DeskState, edit: (change: (lesson: LessonSource) => LessonSource, then?: Partial<DeskState>) => void, choose: (next: Partial<DeskState>) => void, leave: () => void, name: string, play: (step: number) => void, { exercises, catalog, playing, versions, teach, picture }: { picture: (step: number) => Element | null; teach: (step: number) => void; exercises: readonly Exercise[]; catalog: Catalog; playing: Desk['playing']; versions: VersionDesk }): HTMLElement {
  const { view, readOnly } = versions;
  // the step looked at on another of its roots is a picture only: the lesson as written is what is edited
  const { lesson, looked } = onRootSeen(written, state);
  const medalAt = medalStepOf(lesson);
  const step = lesson.steps[state.step] ?? lesson.steps[0]!;
  const at = lesson.steps.indexOf(step);
  const blocks = step.blocks;
  const notesHere = blocks.find((b): b is Extract<Block, { type: 'staff' }> => b.type === 'staff')?.notes ?? [];
  // the finger marks as the student sees them at this step (ft_1_44): every step's marks a chord, those up to here drawn
  const { chords, chordsBefore, focus, lastFingers } = fingersTo(lesson, at);
  const chosen = state.chosen === null || looked !== null ? null : blocks[state.chosen] ?? null;
  // an undo may have taken the note chosen: then the last one is
  const noteNow = chosen?.type === 'staff' && state.note != null ? Math.min(state.note, chosen.notes.length - 1) : null;
  const keysChosen = chosen?.type === 'keys' || (chosen?.type === 'sound' && chosen.shown);
  // the teacher's cards have a band of their own under the keyboard, so they never cover the staff or the keys
  // and so does what the student plays, on their first row
  const taskRows = blocks.some((b) => b.type === 'task') ? 1 : 0;
  const cards = taskRows + blocks.filter((b) => b.type === 'say').length;
  // the three answers to pick from stand under those cards, as they stand under the staff and the keys for the student
  const option = state.option ?? 0, cardsFoot = CARD_BAND + CARD_ROW * Math.max(1, cards);
  const picks = stagedPicks(blocks, cardsFoot + 2, state.chosen, option, choose), height = picks?.foot ?? cardsFoot + 6;

  // the rail: a block of each kind; a staff or keys block a step holds already is chosen instead of doubled
  const rail = h('nav', { class: 'rail', 'aria-label': t('studio.blocks') }, ...[...RAIL, ...(blocks.some((b) => b.type === 'drawing') ? [DRAWING] : [])].map(({ type, symbol }) => h('button', {
    class: 'railItem', title: blockName(type), 'data-block-type': type, disabled: looked !== null,
    onclick: () => {
      const held = blocks.findIndex((b) => b.type === type);
      if (held >= 0 && type !== 'say' && type !== 'note') return choose({ chosen: held });
      edit((l) => addBlock(l, at, emptyBlock(type, blocks, notesHere, chordsBefore)), { chosen: blocks.length, fresh: type === 'staff' && notesHere.length === 0 });
      // words are typed at once, when the desk is drawn with their box
      if (type === 'say' || type === 'note') setTimeout(() => [...document.querySelectorAll<HTMLTextAreaElement>(`[data-part="${type === 'say' ? 'tools' : 'teacher-notes'}"] textarea`)].at(-1)?.focus());
    },
  }, h('span', { class: 'sym' }, symbol), blockName(type))));

  // the stage: the lesson screen as the student sees this step (the teacher's note is never on it)
  const stage = svg('svg', { viewBox: `0 0 ${STAGE.width} ${height}`, class: 'stage', role: 'img', 'aria-label': t('studio.stage') });
  stage.append(svg('rect', { x: 0, y: 0, width: STAGE.width, height: 24, fill: '#4a3020' }));
  stage.append(svg('text', { x: STAGE.width / 2, y: 16, 'text-anchor': 'middle', class: 'stageTitle' }, `${STEP_SYMBOL[step.kind]} ${stepName(step.kind)}`));
  stage.append(svg('text', { x: STAGE.width - 8, y: 16, 'text-anchor': 'end', class: 'stageSteps' }, lesson.steps.map((_, i) => String(i + 1)).join(' ')));
  stage.append(svg('rect', { x: 8, y: 30, width: STAGE.width - 16, height: height - 38, rx: 3, fill: '#f3e2b8', stroke: '#c9a46a' }));
  /** The keyboard as it is drawn, for the light on it. */
  let keysDrawn: KeyBox[] | null = null;
  let previewMark: (mark: LessonMark | null) => void = () => undefined;
  let says = taskRows;
  blocks.forEach((block, i) => {
    const isChosen = state.chosen === i;
    if (block.type === 'staff') {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      if (isChosen) g.append(chosenOutline(PAPER.x, PAPER.y - 2, PAPER.w, PAPER.h + 3));
      g.append(drawStaffBlock(block, i, isChosen ? noteNow : null), ...changedTag(view, at, i, PAPER.x, PAPER.y));
      stage.append(g);
    }
    if ((block.type === 'keys' || (block.type === 'sound' && block.shown)) && lastFingers) {
      // one keyboard with the finger marks on it (theirs or the steps' before): it takes the chosen block's presses
      if (!isChosen) return;
      const g = svg('g', { class: 'blk chosen', 'data-block': i });
      drawFingers(g, (midi) => {
        const notes = toggleNote(block.notes, midi);
        if (notes.length > 0) edit((l) => setBlock(l, at, i, { ...block, notes }), { chosen: i });
      });
      g.append(chosenOutline(KEYS.x - 3, KEYS.y - 3, KEYS.w + 6, 48));
      stage.append(g);
      return;
    }
    if (block.type === 'keys' || (block.type === 'sound' && block.shown)) {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      const keys = stagedKeys(block.notes);
      keysDrawn = keyBoxes(keys);
      for (const k of [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)]) {
        const rect = svg('rect', { x: k.x, y: KEYS.y, width: k.w, height: k.black ? 26 : 42, fill: k.lit ? '#e8b848' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5, 'data-key': k.midi, class: 'key' });
        rect.addEventListener('click', () => {
          const notes = toggleNote(block.notes, k.midi);
          if (notes.length > 0) edit((l) => setBlock(l, at, i, { ...block, notes }), { chosen: i });
        });
        g.append(rect);
      }
      g.append(...changedTag(view, at, i, KEYS.x, KEYS.y));
      if (isChosen) g.append(chosenOutline(KEYS.x - 3, KEYS.y - 3, KEYS.w + 6, 48));
      stage.append(g);
    }
    if (block.type === 'fingers' && block === fingersOf(blocks) && !keysChosen) {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      drawFingers(g, (midi, shown, slots) => edit((l) => setBlock(l, at, i, { ...block, marks: pressFingerKey(block.marks, midi, shown, slots) }), { chosen: i }));
      if (isChosen) g.append(chosenOutline(KEYS.x - 3, KEYS.y - 3, KEYS.w + 6, 48));
      stage.append(g);
    }
    if (block.type === 'say') {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      const y = CARD_BAND + CARD_ROW * says++;
      g.append(svg('rect', { x: 60, y, width: 200, height: 16, rx: 2, fill: '#fffaf0', stroke: '#683212' }));
      g.append(...changedTag(view, at, i, 60, y));
      g.append(svg('text', { x: 66, y: y + 11, class: 'card' }, `🎓 ${block.text.length > CARD_CHARS ? `${block.text.slice(0, CARD_CHARS - 1)}…` : block.text}`));
      if (isChosen) g.append(chosenOutline(58, y - 2, 204, 20));
      g.addEventListener('click', () => choose({ chosen: i }));
      stage.append(g);
    }
  });

  const answerNow = editedAnswer(chosen, option), answering = answerNow !== null;
  drawTask();
  if (picks) stage.append(...picks.cards);
  if (answerNow) drawAnswer(answerNow, state.chosen!);

  drawFingersBefore();
  if (!answering) drawLightAndPen();

  /** The finger marks of the steps before, on a step with none of its own. */
  function drawFingersBefore(): void {
    if (!lastFingers || fingersOf(blocks) || keysChosen || answering) return;
    const g = svg('g', { class: 'blk', 'data-fingers-before': 'yes' });
    // a press on a key lit here chooses the step's keys, as a press on any block's picture does
    const keysAt = blocks.findIndex((b) => b.type === 'keys' || (b.type === 'sound' && b.shown));
    drawFingers(g, keysAt < 0 ? null : () => choose({ chosen: keysAt }));
    stage.append(g);
  }

  /** What lies over the picture; a light on the keys brings a keyboard where the step shows none. */
  function drawLightAndPen(): void {
    const lone = keysDrawn ? null : spotKeys(blocks);
    if (lone) {
      stage.append(...drawnKeys(lone));
      keysDrawn = keyBoxes(lone);
    }
    stage.append(...drawOver({ lesson, at, chosen: chosen && state.chosen, keys: keysDrawn, reminders: remindsOfSigns(lesson), edit, choose }));
  }

  /**
   * The staff as the student sees it, taking presses: on a note it chooses it, on a line or space it puts a note there, in the
   * chord of the notes above or below or between two; the note a press would put shows faint under the pointer (d286).
   */
  function drawStaffBlock(block: StaffBlock, i: number, note: number | null): SVGElement {
    const marks = standingMarks(block), written = spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi));
    const shownMarks = svg('g', {});
    const drawShown = (all: readonly LessonMark[], faint: LessonMark | null = null) => shownMarks.replaceChildren(drawMarks(layout, all, (mark) => {
      const words = (step.kind === 'show' || isCadence(mark.kind)) && saysTerm(mark.kind, all, new Set());
      return { text: markText(mark, { written, marks: all, fingers: block.fingers }, words, defaultNoteNaming(language())), words };
    }, faint));
    const layout = stagedStaff(block, remindsOfSigns(lesson)), S = layout.staffSpace;
    const paper = svg('g', { transform: `translate(${PAPER.x} ${PAPER.y}) scale(${1 / PAPER_SCALE})` },
      drawStaff(layout, block.notes, note), shownMarks);
    drawShown(marks);
    // a mark's button under the pointer shows its mark, faint, before it is put on (d286)
    if (note !== null) previewMark = (mark) => { if (mark && hasMark(block, mark)) return; drawShown(mark ? toggleMark({ ...block, marks }, mark).marks : marks, mark); };
    const ghost = svg('g', { 'pointer-events': 'none', opacity: 0.5 });
    const hit = svg('rect', { x: 0, y: 0, width: PAPER.w * PAPER_SCALE, height: PAPER.h * PAPER_SCALE, fill: 'transparent', class: 'hit', 'data-hit': 'staff' });
    const press = (e: MouseEvent) => {
      const box = hit.getBoundingClientRect(), unit = (PAPER.w * PAPER_SCALE) / box.width;
      return readPress(layout, block, (e.clientX - box.left) * unit, (e.clientY - box.top) * unit);
    };
    hit.addEventListener('mousemove', (e) => {
      const on = press(e);
      // a note that cannot go there shows none
      const goes = !('note' in on) && addNote(block, on.place, on.spelling).block !== block;
      ghost.replaceChildren(...('note' in on || !goes ? [] : [
        ...ledgerLinePositions(staffPosition(on.spelling, on.staff.clef)).map((line) => svg('line', { x1: on.x - S, x2: on.x + S, y1: on.staff.bottomLineY - (line * S) / 2, y2: on.staff.bottomLineY - (line * S) / 2, stroke: INK, 'stroke-width': S * 0.1 })),
        svg('ellipse', { cx: on.x, cy: on.y, rx: S * 0.62, ry: S * 0.46, fill: INK, 'data-ghost': noteName(on.spelling) }),
        svg('text', { x: on.x + S * 1.1, y: on.y + S * 0.45, class: 'staffFinger', 'font-size': S * 1.3 }, `+ ${writtenName(on.spelling)}`),
      ]));
    });
    hit.addEventListener('mouseleave', () => ghost.replaceChildren());
    hit.addEventListener('click', (e) => {
      const on = press(e);
      if ('note' in on) return choose({ chosen: i, note: on.note });
      const made = addNote(block, on.place, on.spelling);
      if (made.block === block) return;
      edit((l) => editStaff(l, at, i, (kept) => addNote(kept, on.place, on.spelling)), { chosen: i, note: made.at });
    });
    paper.append(ghost, hit);
    return paper;
  }

  /** What the student plays here, written under the keyboard; a task that finds no notes to ask says so. */
  function drawTask(): void {
    const taskAt = blocks.findIndex((b) => b.type === 'task');
    const task = blocks[taskAt] as Task | undefined;
    if (!task) return;
    const g = svg('g', { class: 'blk', 'data-block': taskAt });
    g.append(svg('rect', { x: 60, y: CARD_BAND, width: 200, height: 16, fill: 'transparent' }), svg('text', { x: 66, y: CARD_BAND + 11, class: 'card' }, `▶ ${taskWords(task)}${medalAt === at ? ' 🏅' : ''}`), ...changedTag(view, at, taskAt, 60, CARD_BAND));
    if (state.chosen === taskAt && !(task.pick && answering)) g.append(chosenOutline(58, CARD_BAND - 2, 204, 20));
    g.addEventListener('click', () => choose({ chosen: taskAt }));
    stage.append(g);
  }

  /** The keyboard that takes the answer of the question chosen, or one of the three: the teacher's alone, never on the student's screen. */
  function drawAnswer(ask: AskedKeys, i: number): void {
    const g = svg('g', { class: 'blk chosen', 'data-part': 'answer-keys' }, svg('rect', { x: KEYS.x - 3, y: KEYS.y - 3, width: KEYS.w + 6, height: 48, fill: '#f3e2b8' }));
    const keys = stagedKeys(ask.notes);
    for (const k of [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)]) {
      const rect = svg('rect', { x: k.x, y: KEYS.y, width: k.w, height: k.black ? 26 : 42, fill: k.lit ? '#6fbf73' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5, 'data-answer-key': k.midi, class: 'key' });
      rect.addEventListener('click', () => edit((l) => {
        const kept = l.steps[at]?.blocks[i];
        if (kept?.type !== 'task') return l;
        if (kept.pick) return setBlock(l, at, i, { ...kept, pick: changeOption(kept.pick, option, (now) => pressAnswer(now, k.midi)) });
        return kept.ask ? setBlock(l, at, i, { ...kept, ask: pressAnswer(kept.ask, k.midi) }) : l;
      }, { chosen: i, option }));
      g.append(rect);
    }
    g.append(chosenOutline(KEYS.x - 3, KEYS.y - 3, KEYS.w + 6, 48));
    stage.append(g);
  }

  function taskWords(task: Task): string {
    if (task.pick) return `${t('studio.task.pick')}${pickLacks(task.pick) ? ' ⚠' : ''}`;
    if (task.ask) return `🙈 ${answerWords(task.ask)}`;
    if (!task.items) return t(playedSteps(lesson)[at]?.task ? 'studio.task.notes' : 'studio.task.nothing');
    const asked = exerciseOf(task, exercises);
    return `${asked ? topicName(asked.topic) : t('studio.task.other')} ${task.count === undefined ? '↻' : `×${task.count}`}`;
  }

  /**
   * The keyboard with the finger marks of the steps up to this one, laid out as the lesson screen lays them (`lessonKeys`):
   * a disc in the finger's colour with its number, a left hand's a rounded square, older steps fading, ties and rings; a
   * click on a key goes to `press` with the slot its mark is drawn at and the key's count of slots.
   */
  function drawFingers(g: SVGElement, press: ((midi: number, shown: number, slots: number) => void) | null): void {
    const view = fingerView(chords, focus, lastFingers?.mode ?? 'fade');
    const lit = blocks.flatMap((b) => (b.type === 'keys' || (b.type === 'sound' && b.shown) ? b.notes : []));
    const laid = lessonKeys(view, lessonKeyRange([...chords, lit.map((midi) => ({ midi, finger: 1 }))]), { x: KEYS.x, y: KEYS.y, w: KEYS.w, h: 42 });
    keysDrawn = laid.keys;
    for (const k of [...laid.keys.filter((k) => !k.black), ...laid.keys.filter((k) => k.black)]) {
      const rect = svg('rect', { x: k.x, y: k.y, width: k.w, height: k.h, fill: lit.includes(k.midi) ? '#e8b848' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5, 'data-finger-key': k.midi, class: 'key' });
      if (press) {
        rect.addEventListener('click', () => {
          const mark = view.marks.find((m) => m.midi === k.midi && m.chord === focus);
          press(k.midi, mark?.slot ?? 0, k.black ? 3 : 5);
        });
      }
      g.append(rect);
    }
    for (const tie of laid.ties) {
      g.append(svg('line', { x1: tie.x1, y1: tie.y1, x2: tie.x2, y2: tie.y2, stroke: '#1d1b2a', 'stroke-width': 1.8, opacity: tie.opacity * 0.6, 'pointer-events': 'none' }));
      g.append(svg('line', { x1: tie.x1, y1: tie.y1, x2: tie.x2, y2: tie.y2, stroke: hex(FINGER_COLOURS[tie.finger]!), 'stroke-width': 1.1, opacity: tie.opacity, 'pointer-events': 'none' }));
    }
    for (const m of [...laid.marks].sort((a, b) => a.chord - b.chord)) {
      const attrs = { fill: hex(FINGER_COLOURS[m.finger]!), stroke: '#1d1b2a', 'stroke-width': 0.5, opacity: m.opacity, 'pointer-events': 'none', 'data-mark': `${m.midi}:${m.finger}:${m.chord}` };
      g.append(m.hand === 'L' ? svg('rect', { ...attrs, x: m.x - m.r, y: m.y - m.r, width: 2 * m.r, height: 2 * m.r, rx: m.r / 3 }) : svg('circle', { ...attrs, cx: m.x, cy: m.y, r: m.r }));
      if (m.ring) g.append(svg('circle', { cx: m.x, cy: m.y, r: m.r + 1.2, fill: 'none', stroke: '#1d1b2a', 'stroke-width': 0.5, opacity: m.opacity, 'pointer-events': 'none' }));
      g.append(svg('text', { x: m.x, y: m.y + m.r * 0.45, 'text-anchor': 'middle', class: 'finger', 'font-size': m.r * 1.3, 'pointer-events': 'none' }, String(m.finger)));
      g.append(svg('text', { x: m.x + m.r * 1.1, y: m.y + m.r * 1.1, class: 'fingerStep', 'font-size': m.r * 0.8, 'pointer-events': 'none' }, String(m.chord)));
    }
  }

  // the chosen block's tools, the step's kind, and the teacher's own notes beside the stage
  const tools = chosen && state.chosen !== null ? blockTools({ lesson, at, edit, exercises, catalog, playing, chordsBefore, note: noteNow, upTo: state.upTo ?? null, option, line: state.line, choose, preview: (mark) => previewMark(mark) }, chosen, state.chosen) : [h('p', { class: 'note' }, looked === null ? t('studio.chooseBlock') : `👁 ${t('studio.roots.onlyLook')}`)];
  const notes = blocks.flatMap((b, i) => (b.type === 'note' ? [[b, i] as const] : []));
  const asks = asksOf(lesson);
  /** How many roots a step goes round. */
  const rounds = (i: number) => { const group = groupOf(written, i); return group ? ` ↻${group.roots.length}` : ''; };
  const flow = flowOf(state, { lesson, at, edit, choose, picture }, versions);
  const rootsHere = () => state.chosen === null && !flow && rootsCard({ lesson: written, at, looked, edit, choose, may: (i) => !readOnly && (!view || view.steps[i]?.origin === null) });
  /** The picture; of a step looked at on another root, with the way back to the written one. */
  const picturePart = () => (looked === null ? h('div', { class: 'stageWrap' }, stage) : h('div', { class: 'stageWrap looking' }, stage,
    h('p', { class: 'lookNote', role: 'status' }, `👁 ${t('studio.roots.looking', { root: rootWord(written, at, groupOf(written, at)!.roots[looked]!) })} `, h('button', { 'data-action': 'as-written', onclick: () => choose({ chosen: null }) }, '✎ ', t('studio.roots.written')))));
  const side = () => h('aside', { class: 'side' },
    ...(state.chosen === null ? versionCard(versions) : []),
    ...staleWords(versions, (at) => choose({ step: at, chosen: null })),
    flow && h('div', { class: 'card tools', 'data-part': 'step-ways' }, ...wayTools(flow)),
    !flow && h('div', { class: 'card tools', 'data-part': 'tools' }, ...tools.slice(0, 1), ...(state.chosen === null ? [] : standingTools(versions, at, state.chosen)), ...tools.slice(1)),
    rootsHere(),
    ...hiddenHere(versions, at),
    h('div', { class: 'card teacherOnly', 'data-part': 'teacher-notes' },
      h('h3', {}, '📝 ', t('studio.teacherOnly')),
      ...notes.map(([b, i]) => h('textarea', { 'aria-label': t('studio.teacherOnly'), placeholder: '…', 'data-block': String(i), onchange: (e) => edit((l) => setBlock(l, at, i, { ...b, text: (e.target as HTMLTextAreaElement).value.trim() || '…' }), { chosen: null }) }, b.text === '…' ? '' : b.text)),
      notes.length === 0 && h('p', { class: 'note' }, t('studio.noTeacherNote'))),
  );

  // the steps along the foot: choose one, move it, add one after it, take it out; a version's stand in the master's order
  const steps = () => h('div', { class: 'strip', 'data-part': 'steps' }, !flow && stepCards(),
    medalAt < 0 && h('span', { class: 'note', 'data-part': 'no-medal' }, `🏅 ${t('studio.noMedal')}`),
    versions.refused && h('p', { class: 'trouble', role: 'alert' }, t(`studio.version.refused.${versions.refused}`)),
    !readOnly && h('span', { class: 'stepTools' },
      !view && h('button', { title: t('studio.stepEarlier'), 'aria-label': t('studio.stepEarlier'), disabled: at === 0, onclick: () => edit((l) => moveStep(l, at, -1), { step: at - 1, chosen: null }) }, '◂ ', t('studio.earlier')),
      !view && h('button', { title: t('studio.stepLater'), 'aria-label': t('studio.stepLater'), disabled: at === lesson.steps.length - 1, onclick: () => edit((l) => moveStep(l, at, 1), { step: at + 1, chosen: null }) }, t('studio.later'), ' ▸'),
      h('select', { 'aria-label': t('studio.addStep'), onchange: (e) => {
        const kind = (e.target as HTMLSelectElement).value as StepKind;
        if (kind) edit((l) => addStep(l, at, kind), { step: at + 1, chosen: null });
      } }, h('option', { value: '' }, `＋ ${t('studio.addStep')}`), ...STEP_KINDS.map((k) => h('option', { value: k }, `${STEP_SYMBOL[k]} ${stepName(k)}`))),
      h('button', { title: t('studio.removeStep.undo'), 'aria-label': t('studio.removeStep'), disabled: lesson.steps.length <= 1, onclick: () => edit((l) => removeStep(l, at), { step: Math.max(0, at - 1), chosen: null }) }, '🗑')),
  );

  /** The steps' cards; in a version, a step it leaves out stands struck through at its place, a press brings it back. */
  function stepCards(): HTMLElement {
    const left = readOnly ? [] : [...(view?.hiddenSteps ?? [])];
    const struck = (before: number) => left.splice(0, left.filter((s) => s.at < before).length).map(({ step: s, at: origin }) =>
      h('button', { class: 'stepCard struck', 'data-hidden-step': String(origin), title: t('studio.version.back'), 'aria-label': `${t('studio.version.back')}: ${stepName(s.kind)}`, onclick: () => versions.takeMaster(origin, null) }, '↶ ', h('s', {}, `${STEP_SYMBOL[s.kind]} ${stepName(s.kind)}`)));
    const cards = lesson.steps.flatMap((s, i) => {
      const stands = view?.steps[i];
      const mark = stands?.own || stands?.blocks.some((b) => b.standing !== 'master') || (stands?.hidden.length ?? 0) > 0 ? ' ◆' : '';
      return [...(stands?.origin == null ? [] : struck(stands.origin)),
        h('button', { class: i === at ? 'stepCard on' : 'stepCard', 'data-step': String(i), onclick: () => choose({ step: i, chosen: null }) },
          h('span', { class: 'num' }, String(i + 1)), ` ${STEP_SYMBOL[s.kind]} ${stepName(s.kind)}`, h('span', { class: 'count', title: t('studio.blockCount', { n: s.blocks.length }) }, ` ▦ ${s.blocks.length}${i === medalAt ? ' 🏅' : ''}${rounds(i)}${s.way && (s.way.right !== undefined || asks[i] === 'may') ? ' ⑂' : ''}${mark}`))];
    });
    return h('div', { class: 'stepCards' }, ...cards, ...struck(Infinity));
  }

  const middle = () => (flow ? [drawFlow(flow)] : [!readOnly && rail, picturePart()]);
  return h('div', { class: `desk${readOnly ? ' seen' : ''}${flow ? ' flowing' : ''}`, 'data-part': 'desk', 'data-lesson-open': lesson.id },
    h('div', { class: 'deskHead' }, h('button', { onclick: leave }, '⇤ ', t('studio.mine')), h('h2', {}, name),
      viewSwitch(state, choose),
      drawVersionBar(versions),
      h('button', { class: 'main', 'data-action': 'play-step', title: t('studio.playStep.help', { n: at + 1 }), onclick: () => play(at) }, '▶ ', t('studio.playStep')),
      h('button', { 'data-action': 'teach', title: t('studio.live.help'), onclick: () => teach(at) }, '● ', t('studio.live.teach')),
      printButton()),
    ...middle(), !readOnly && side(), steps());
}
