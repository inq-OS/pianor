/**
 * The tools of the block chosen on the lessons desk (ft_1_43 rule 3): what stands on the desk's right for each kind of block.
 * Each change goes through the desk's `edit`; the rules are in `src/core/studio/`.
 */
import { areaNameKey, type Catalog } from '../core/lessons/catalog';
import { PITFALL_REASONS, type PitfallReason } from '../core/lessons/parts';
import { LESSON_RULES, playedSteps } from '../core/lessons/run';
import type { AskedKeys, Block, FingerMarkBlock, LessonSource, Pick3 } from '../core/lessons/source';
import { MARKS_MODES, PICK_KINDS } from '../core/lessons/source';
import { askExercise, CHECK_COUNT, countTask, exerciseOf, MAX_COUNT, type Exercise, type Task } from '../core/studio/exercises';
import { topicName } from '../core/studio/names';
import { answerNames, askOwn, dropLast, isTogether, setTogether, strikeKeys } from '../core/studio/ownAnswer';
import { NO_WORDS, askPick, changeOption, optionAsk, pickLacks, setOption, setPickKind } from '../core/studio/pickEdit';
import { removeBlock, setBlock } from '../core/studio/edit';
import { alterNote, fingerNote, moveNote, removeNote, setClefs, setMeasure, setSignature, type Edited, type StaffBlock } from '../core/studio/staffEdit';
import { chordOf, fittingMarks, hasMark, markSpan, toggleMark, withoutSteps } from '../core/studio/staffMarks';
import { inkOf, MARK_INK, markText } from '../game/markText';
import { keyTonic } from '../core/editor/key';
import { MARK } from '../core/text/marks';
import { spellingsOf, standingMarks, type LessonMark } from '../core/lessons/lesson';
import { strikes } from '../core/lessons/rhythm';
import { language } from '../core/text/language';
import { defaultNoteNaming, noteLabel } from '../core/text/noteName';
import { FINGER_COLOURS } from '../core/layout/fingerMarks';
import { presetFingers } from '../core/fingering/preset';
import { midiToSpelling, noteName, type Spelling } from '../core/chart/pitch';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { setStaff } from '../core/studio/spotEdit';
import { h, hex, type Child } from './dom';
import { drawingTools, spotTools } from './overPicture';

/** What is chosen on the desk: the step, its block, and a staff's note. */
export interface DeskState { step: number; chosen: number | null; /** The note chosen on the chosen staff. */ note?: number | null; /** The note a mark from it goes to, where the teacher chose one. */ upTo?: number | null; /** A staff put on with no notes yet: the first key played takes the place of its first note. A question's answer is played in anew. */ fresh?: boolean; /** The answer chosen of a question to pick from. */ option?: number; /** The root the picture shows the step on, by its place among them, instead of as written. */ root?: number | null; /** The answer one after another that the chord was made of, for the way back. */ line?: AskedKeys | null; /** The flow is shown in place of the picture (rule 10). */ flow?: boolean; /** The last way asked, not made: right answers would go round its ring of steps for ever. */ refused?: { readonly from: number; readonly to: number; readonly ring: readonly number[] } | null }

/** What the tools need of the desk: the lesson, its step at `at`, the questions a task can ask and the finger marks of the steps before. */
export interface Desk {
  lesson: LessonSource;
  at: number;
  edit: (change: (lesson: LessonSource) => LessonSource, then?: Partial<DeskState>) => void;
  exercises: readonly Exercise[];
  catalog: Catalog;
  chordsBefore: readonly (readonly FingerMarkBlock[])[];
  note: number | null;
  upTo: number | null;
  /** The answer chosen of a question to pick from. */
  option: number;
  line?: AskedKeys | null | undefined;
  choose: (next: Partial<DeskState>) => void;
  /** Whether the piano writes into the chosen block, and what stands in its way. */
  playing: { on: boolean; trouble: 'none' | 'denied' | null; toggle: () => void };
  /** Shows a mark on the picture before it is put on; null, none. */
  preview: (mark: LessonMark | null) => void;
}

/** The blocks on the rail, in its order; free strokes come with ft_1_44's later slices, a kept drawing from live mode. */
export const RAIL: readonly { type: Block['type']; symbol: string }[] = [
  { type: 'say', symbol: '💬' }, { type: 'note', symbol: '📝' }, { type: 'staff', symbol: '𝄞' }, { type: 'keys', symbol: '🎹' }, { type: 'fingers', symbol: '🖐' }, { type: 'sound', symbol: '🔊' }, { type: 'task', symbol: '▶' }, { type: 'spotlight', symbol: '🔦' },
];
export const DRAWING = { type: 'drawing', symbol: '✎' } as const;
export const blockSymbol = (type: Block['type']): string => [...RAIL, DRAWING].find((r) => r.type === type)!.symbol;
export type Fingers = Extract<Block, { type: 'fingers' }>;
export const blockName = (type: Block['type']) => t(`studio.block.${type}` as StringKey);

/** Staff block `i` of step `at` changed as kept: an edit just made may be newer than what is drawn. */
export function editStaff(lesson: LessonSource, at: number, i: number, change: (block: StaffBlock) => Edited): LessonSource {
  const kept = lesson.steps[at]?.blocks[i];
  return kept?.type === 'staff' ? setStaff(lesson, at, i, change(kept).block) : lesson;
}

/** The tools of `chosen`, block `i` of the desk's step. */
export function blockTools(desk: Desk, chosen: Block, i: number): Child[] {
  const { lesson, at, edit, chordsBefore } = desk;
  const { blocks } = lesson.steps[at]!;
  const tools: Child[] = [];
  tools.push(h('h3', {}, `${blockSymbol(chosen.type)} ${blockName(chosen.type)}`));
  if (chosen.type === 'say') tools.push(h('textarea', { 'aria-label': blockName('say'), placeholder: '…', onchange: (e) => edit((l) => setBlock(l, at, i, { ...chosen, text: (e.target as HTMLTextAreaElement).value.trim() || '…' }), { chosen: i }) }, chosen.text === '…' ? '' : chosen.text));
  if (chosen.type === 'staff') tools.push(...staffTools(desk, chosen, i));
  if (chosen.type === 'keys' || chosen.type === 'sound') {
    tools.push(playButton(desk, 'keys'), h('p', { class: 'note' }, t(desk.playing.on ? 'studio.play.keys' : 'studio.keys.help')));
    tools.push(h('button', { disabled: chosen.notes.length <= 1, onclick: () => edit((l) => setBlock(l, at, i, { ...chosen, notes: chosen.notes.slice(0, -1) }), { chosen: i }) }, '⌫ ', t('studio.lastNote')));
  }
  if (chosen.type === 'fingers') {
    const block = chosen;
    const put = (marks: FingerMarkBlock[]) => edit((l) => setBlock(l, at, i, { ...block, marks }), { chosen: i });
    tools.push(h('p', { class: 'note' }, t('studio.fingers.help')));
    // each mark: its key, its finger 1 to 5, its hand, and a press that takes it off (the last one stays)
    for (const [n, mark] of block.marks.entries()) {
      const note = noteName(midiToSpelling(mark.midi));
      tools.push(h('div', { class: 'fingerRow', 'data-finger-row': String(mark.midi) },
        h('span', { class: 'fingerDot', style: `background:${hex(FINGER_COLOURS[mark.finger]!)}` }, String(mark.finger)), ` ${note} `,
        h('select', { 'aria-label': t('studio.fingers.finger', { note }), onchange: (e) => put(block.marks.map((m, j) => (j === n ? { ...m, finger: Number((e.target as HTMLSelectElement).value) } : m))) },
          ...[1, 2, 3, 4, 5].map((f) => h('option', { value: String(f), selected: f === mark.finger }, String(f)))),
        h('button', { title: t(`studio.fingers.hand.${mark.hand ?? 'R'}`), 'aria-label': t(`studio.fingers.hand.${mark.hand ?? 'R'}`), onclick: () => put(block.marks.map((m, j) => (j === n ? { ...m, hand: (m.hand ?? 'R') === 'R' ? 'L' as const : 'R' as const } : m))) }, mark.hand === 'L' ? `◧ ${t('studio.fingers.hand.L')}` : `● ${t('studio.fingers.hand.R')}`),
        h('button', { title: t('studio.fingers.remove', { note }), 'aria-label': t('studio.fingers.remove', { note }), disabled: block.marks.length <= 1, onclick: () => put(block.marks.filter((_, j) => j !== n)) }, '✕')));
    }
    if (block.marks.length >= 5) tools.push(h('p', { class: 'note' }, t('studio.fingers.full')));
    const other = (block.marks[0]?.hand ?? 'R') === 'R' ? 'L' as const : 'R' as const;
    tools.push(h('button', { 'data-action': 'fingers-hand', onclick: () => put(block.marks.map((m) => ({ ...m, hand: other }))) }, t(`studio.fingers.all.${other}`)));
    // how the marks before this step show: fading (the default), staying, or gone
    tools.push(h('label', {}, `${t('studio.fingers.mode')} `, h('select', { 'aria-label': t('studio.fingers.mode'), onchange: (e) => edit((l) => setBlock(l, at, i, { ...block, mode: (e.target as HTMLSelectElement).value as Fingers['mode'] & string }), { chosen: i }) },
      ...MARKS_MODES.map((mode) => h('option', { value: mode, selected: (block.mode ?? 'fade') === mode }, t(`studio.fingers.mode.${mode}`))))));
    // the preset (rule 2): the fingers the auto-fingering gives the staff's notes, after the chords before
    const staffNotes = blocks.find((b): b is Extract<Block, { type: 'staff' }> => b.type === 'staff')?.notes ?? [];
    tools.push(h('button', { 'data-action': 'fingers-preset', disabled: staffNotes.length === 0, title: staffNotes.length === 0 ? t('studio.fingers.preset.none') : t('studio.fingers.preset'), onclick: () => put(presetFingers(staffNotes, block.marks[0]?.hand ?? 'R', chordsBefore)) }, '🖐 ', t('studio.fingers.preset')));
    if (staffNotes.length === 0) tools.push(h('p', { class: 'note' }, t('studio.fingers.preset.none')));
  }
  if (chosen.type === 'task') tools.push(...taskTools(desk, chosen, i));
  if (chosen.type === 'spotlight') tools.push(...spotTools(desk, chosen, i));
  if (chosen.type === 'drawing') tools.push(...drawingTools(desk, chosen, i));
  if (chosen.type === 'sound') tools.push(h('button', { 'aria-pressed': chosen.shown ? 'true' : 'false', onclick: () => edit((l) => setBlock(l, at, i, { ...chosen, shown: !chosen.shown }), { chosen: i }) }, chosen.shown ? '👁 ' : '🙈 ', t(chosen.shown ? 'studio.sound.shown' : 'studio.sound.hidden')));
  tools.push(h('button', { class: 'danger', title: t('studio.undoBrings'), onclick: () => edit((l) => removeBlock(l, at, i), { chosen: null }) }, '🗑 ', t('studio.removeBlock')));
  return tools;
}

/** The switch that lets the piano write into the chosen block, and what keeps it from being heard. */
function playButton({ playing }: Desk, into: 'staff' | 'keys' | 'answer'): HTMLElement {
  return h('div', { class: 'playIn', 'data-part': 'play-in' },
    h('button', { 'data-action': 'play-in', 'aria-pressed': String(playing.on), title: t(`studio.play.${into}`), onclick: playing.toggle }, ...(into === 'answer' && playing.on ? ['■ ', t('studio.play.done')] : [playing.on ? '● ' : '○ ', t(into === 'answer' ? 'studio.play.in' : 'studio.play')])),
    playing.on && playing.trouble !== null && h('p', { class: 'note', role: 'alert' }, t(`studio.play.${playing.trouble}`)));
}

/** A note's name as the teacher reads it: F♯4. */
export const writtenName = (spelling: Spelling): string => `${noteLabel(spelling, defaultNoteNaming(language())).replaceAll('#', '♯').replace(/(?<=.)b/g, '♭')}${spelling.octave}`;
/** Every key signature, from seven flats to seven sharps, in the order a circle of fifths has them. */
const SIGNATURES = Array.from({ length: 15 }, (_, i) => i - 7);
/** How a note's key is written beside its button's name. */
const KEY_NAMES: Readonly<Record<string, string>> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', PageUp: 'Page Up', PageDown: 'Page Down' };
const signsOf = (fifths: number) => (fifths === 0 ? '♮' : `${Math.abs(fifths)}${fifths > 0 ? '♯' : '♭'}`);

/** The staff's signature and how long its notes last, then the note chosen on it: its sign, its place, its finger; each of its buttons answers to a key too (`data-key`). */
function staffTools(desk: Desk, block: StaffBlock, i: number): Child[] {
  const { at, edit, choose, note, upTo } = desk;
  const naming = defaultNoteNaming(language());
  const put = (change: (block: StaffBlock) => Edited) => edit((l) => editStaff(l, at, i, change), { chosen: i, note: change(block).at });
  const own = (change: (block: StaffBlock) => StaffBlock) => edit((l) => editStaff(l, at, i, (kept) => ({ block: change(kept), at: 0 })), { chosen: i, note, upTo });
  const picked = (e: Event) => (e.target as HTMLSelectElement).value;
  const spelling = note === null ? undefined : (spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi)))[note];
  const tools: Child[] = [
    playButton(desk, 'staff'),
    (note === null || desk.playing.on) && h('p', { class: 'note' }, t(desk.playing.on ? 'studio.play.staff' : 'studio.staff.help')),
    h('div', { class: 'pair' }, h('label', {}, `${t('studio.staff.signature')} `, h('select', { 'aria-label': t('studio.staff.signature'), onchange: (e) => { const fifths = Number(picked(e)); own((kept) => setSignature(kept, fifths).block); } },
      ...SIGNATURES.map((fifths) => { const [major, minor] = (['major', 'minor'] as const).map((mode) => keyTonic(fifths, mode, naming, language()).replace('#', '♯')); return h('option', { value: String(fifths), selected: fifths === (block.fifths ?? 0) }, `${signsOf(fifths)}  ${major} · ${minor}`); }))),
    h('label', {}, `${t('studio.staff.lengths')} `, h('select', { 'aria-label': t('studio.staff.lengths'), onchange: (e) => {
      const measure = picked(e) as NonNullable<StaffBlock['measure']> | '';
      own((kept) => setMeasure(kept, measure === '' ? null : measure));
    } }, ...(['', 'three', 'whole'] as const).map((measure) => h('option', { value: measure, selected: measure === (block.measure ?? '') }, t(`studio.staff.lengths.${measure || 'four'}`)))))),
    // a rhythm's bars are drawn one by one on a staff of their own
    block.rhythm === undefined && h('label', {}, `${t('studio.staff.clefs')} `, h('select', { 'aria-label': t('studio.staff.clefs'), onchange: (e) => { const clefs = picked(e) as NonNullable<StaffBlock['clefs']> | ''; own((kept) => setClefs(kept, clefs === '' ? null : clefs)); } },
      ...(['', 'treble', 'bass', 'both'] as const).map((clefs) => h('option', { value: clefs, selected: clefs === (block.clefs ?? '') }, t(`studio.staff.clefs.${clefs || 'auto'}`))))),
    block.rhythm !== undefined && h('p', { class: 'note', 'data-part': 'staff-rhythm' }, t(strikes(block.rhythm, block.notes) ? 'studio.staff.rhythm' : 'studio.staff.rhythmOff', { rhythm: block.rhythm })),
  ];
  if (note === null || !spelling) return tools;
  const button = (key: string, symbol: string, name: StringKey, act: () => void, more: { pressed?: boolean; disabled?: boolean } = {}) =>
    h('button', { 'data-key': key, title: `${t(name)} (${KEY_NAMES[key] ?? key})`, 'aria-label': t(name), disabled: more.disabled, ...(more.pressed === undefined ? {} : { 'aria-pressed': String(more.pressed) }), onclick: act }, symbol);
  const { alter } = spelling, sign = (to: number) => () => put((kept) => alterNote(kept, note, to));
  return [...tools, h('div', { class: 'noteTools', 'data-part': 'note' },
    h('div', { class: 'choices' },
      button('ArrowLeft', '◂', 'studio.note.before', () => choose({ chosen: i, note: note - 1 }), { disabled: note === 0 }),
      h('strong', { 'data-note-name': noteName(spelling) }, writtenName(spelling)),
      button('ArrowRight', '▸', 'studio.note.after', () => choose({ chosen: i, note: note + 1 }), { disabled: note === block.notes.length - 1 }),
      button('Delete', '⌫', 'studio.note.remove', () => put((kept) => removeNote(kept, note)), { disabled: block.notes.length <= 1 })),
    h('div', { class: 'choices' },
      button('b', '♭', 'studio.note.flat', sign(-1), { pressed: alter === -1 }), button('n', '♮', 'studio.note.natural', sign(0), { pressed: alter === 0 }), button('#', '♯', 'studio.note.sharp', sign(1), { pressed: alter === 1 })),
    h('div', { class: 'choices' },
      button('ArrowUp', '▲', 'studio.note.up', () => put((kept) => moveNote(kept, note, 1))), button('ArrowDown', '▼', 'studio.note.down', () => put((kept) => moveNote(kept, note, -1))),
      button('PageUp', '▲8', 'studio.note.octaveUp', () => put((kept) => moveNote(kept, note, 7))), button('PageDown', '▼8', 'studio.note.octaveDown', () => put((kept) => moveNote(kept, note, -7)))),
    !!block.fingers && h('label', {}, `${t('studio.note.finger')} `, h('select', { 'aria-label': t('studio.note.finger'), onchange: (e) => { const finger = Number(picked(e)); put((kept) => fingerNote(kept, note, finger)); } },
      ...[1, 2, 3, 4, 5].map((f) => h('option', { value: String(f), selected: f === block.fingers![note] }, String(f))))),
  ), markTools(desk, block, note, own, i), h('p', { class: 'note' }, t('studio.note.keys'))];
}

/** The marks that are true from the chosen note to another (ft_1_44 rule 7), each put on or taken off by a press; the next note, or the note's chord, until the teacher picks. */
function markTools({ choose, upTo, preview }: Desk, block: StaffBlock, note: number, own: (change: (block: StaffBlock) => StaffBlock) => void, i: number): HTMLElement {
  const written = spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi));
  const span = markSpan(block, note, upTo), chord = chordOf(block, note), name = writtenName(written[note]!);
  const numbered = (n: number) => `${n + 1}. ${writtenName(written[n]!)}`;
  // an interval's name without its count of half steps, which its picture has
  const says = (mark: LessonMark) => withoutSteps(markText(mark, { written, marks: [], fingers: block.fingers }, true, defaultNoteNaming(language())));
  // the marks already there from this note to any other come first: one is taken off without looking for its end
  const marks = [...standingMarks(block).filter((mark) => (mark.from === note || mark.from === span.from) && !(mark.from === span.from && mark.to === span.to)), ...fittingMarks(block, span)];
  return h('div', { class: 'noteTools', 'data-part': 'marks' },
    h('label', {}, t('studio.marks.upTo', { note: name }), h('select', { 'aria-label': t('studio.marks.upTo', { note: name }), onchange: (e) => { const { value } = e.target as HTMLSelectElement; choose({ chosen: i, note, upTo: value === '' ? null : Number(value) }); } },
      chord && h('option', { value: '', selected: upTo === null }, t('studio.marks.chord')),
      ...written.flatMap((_, n) => (n < note ? [] : [h('option', { value: String(n), selected: !(chord && upTo === null) && n === span.to }, n === note ? t('studio.marks.alone') : numbered(n))])))),
    h('div', { class: 'choices markChoices' }, ...marks.map((mark) => h('button', { 'data-mark-kind': mark.kind, 'aria-pressed': String(hasMark(block, mark)), style: `color:${hex(MARK_INK[inkOf(mark.kind)])}`, onmouseenter: () => preview(mark), onmouseleave: () => preview(null), onclick: () => own((kept) => toggleMark(kept, mark)) },
      `${says(mark)}${mark.to === span.to || (mark.to === mark.from && mark.from === note) ? '' : ` ${mark.to === mark.from ? '·' : MARK.to} ${numbered(mark.to)}`}`))),
    marks.length === 0 && h('p', { class: 'note' }, t('studio.marks.none')));
}

/** The answer of the teacher's own question, its strikes in order: C4+E♭4+G4, or C4 D4 E4. */
export function answerWords(ask: AskedKeys): string {
  const names = answerNames(ask).map(writtenName);
  let at = 0;
  return strikeKeys(ask).map((keys) => names.slice(at, (at += keys.length)).join('+')).join(' ');
}

/** The teacher's own question: its answer, played in or pressed on the picture's keyboard, together or one after another, and whether any octave will do. */
function answerTools(desk: Desk, block: Task, ask: AskedKeys, i: number): Child[] {
  const { at, edit, line } = desk;
  const put = (change: (ask: AskedKeys) => AskedKeys, then: Partial<DeskState> = {}) => edit((l) => {
    const kept = l.steps[at]?.blocks[i];
    return kept?.type === 'task' && kept.ask ? setBlock(l, at, i, { ...kept, ask: change(kept.ask) }) : l;
  }, { chosen: i, ...then });
  const chord = isTogether(ask);
  return [
    h('p', { 'data-part': 'answer' }, `${t('studio.answer')}: `, h('strong', {}, answerWords(ask))),
    h('div', { class: 'choices' },
      h('button', { 'aria-pressed': String(chord), 'data-action': 'together', onclick: () => put((kept) => setTogether(kept, true), chord ? {} : { line: ask }) }, t('studio.answer.together')),
      h('button', { 'aria-pressed': String(!chord), 'data-action': 'one-by-one', onclick: () => put((kept) => setTogether(kept, false, line ?? null)) }, t('studio.answer.oneByOne'))),
    playButton(desk, 'answer'),
    h('p', { class: 'note' }, t(desk.playing.on ? 'studio.play.answer' : 'studio.answer.help')),
    h('button', { disabled: ask.notes.length <= 1, onclick: () => put(dropLast) }, '⌫ ', t(chord ? 'studio.answer.highest' : 'studio.lastNote')),
    h('button', { 'aria-pressed': String(ask.anyOctave === true), 'data-action': 'any-octave', onclick: () => put(({ anyOctave, ...kept }) => (anyOctave ? kept : { ...kept, anyOctave: true })) }, ask.anyOctave ? '☑ ' : '☐ ', t('studio.answer.anyOctave')),
    desk.lesson.steps[at]!.blocks.some((b) => b.type === 'staff' || b.type === 'keys' || b.type === 'fingers' || (b.type === 'sound' && b.shown)) && h('p', { class: 'note', 'data-part': 'answer-seen' }, '👁 ', t('studio.answer.seen')),
  ];
}

/** A question to pick one of three: what its answers are, which is right, and each one's words, or the notes of the one chosen. */
function pickTools(desk: Desk, pick: Pick3, i: number): Child[] {
  const { at, edit, choose, option, line } = desk;
  const put = (change: (pick: Pick3) => Pick3, then: Partial<DeskState> = {}) => edit((l) => {
    const kept = l.steps[at]?.blocks[i];
    return kept?.type === 'task' && kept.pick ? setBlock(l, at, i, { ...kept, pick: change(kept.pick) }) : l;
  }, { chosen: i, option, ...then });
  const ask = optionAsk(pick, option), lacks = pickLacks(pick), chord = ask !== null && isTogether(ask);
  return [
    h('div', { class: 'choices', 'data-part': 'pick-kind' }, ...PICK_KINDS.map((of) => h('button', { 'aria-pressed': String(of === pick.of), 'data-pick-kind': of, onclick: () => put((kept) => setPickKind(kept, of), { option: 0, fresh: true }) }, t(`studio.pick.${of}`)))),
    ...pick.options.map((held, n) => h('div', { class: 'pickRow', 'data-option': String(n) },
      h('button', { class: 'right', 'aria-pressed': String(n === pick.right), 'aria-label': t('studio.pick.right', { n: n + 1 }), title: t('studio.pick.right', { n: n + 1 }), onclick: () => put((kept) => ({ ...kept, right: n })) }, '✓'),
      held.text !== undefined
        ? h('input', { type: 'text', value: held.text === NO_WORDS ? '' : held.text, placeholder: NO_WORDS, 'aria-label': t('studio.pick.answer', { n: n + 1 }), onchange: (e) => { const text = (e.target as HTMLInputElement).value.trim() || NO_WORDS; put((kept) => (kept.of === 'words' ? setOption(kept, n, { text }) : kept), { option: n }); } })
        : h('button', { class: 'notes', 'aria-pressed': String(n === option), 'aria-label': `${t('studio.pick.answer', { n: n + 1 })}: ${answerWords(optionAsk(pick, n)!)}`, onclick: () => choose({ chosen: i, option: n, fresh: true }) }, answerWords(optionAsk(pick, n)!)))),
    lacks !== null && h('p', { class: 'note', role: 'status', 'data-part': 'pick-lacks' }, `⚠ ${t(`studio.pick.lacks.${lacks}`)}`),
    ...(ask === null ? [] : [
      pick.of === 'staff' && h('div', { class: 'choices' },
        h('button', { 'aria-pressed': String(chord), 'data-action': 'together', onclick: () => put((kept) => changeOption(kept, option, (now) => setTogether(now, true)), chord ? {} : { line: ask }) }, t('studio.answer.together')),
        h('button', { 'aria-pressed': String(!chord), 'data-action': 'one-by-one', onclick: () => put((kept) => changeOption(kept, option, (now) => setTogether(now, false, line ?? null))) }, t('studio.answer.oneByOne'))),
      playButton(desk, 'answer'),
      h('p', { class: 'note' }, t(desk.playing.on ? 'studio.play.answer' : 'studio.pick.press', { n: option + 1 })),
      h('button', { disabled: ask.notes.length <= 1, onclick: () => put((kept) => changeOption(kept, option, dropLast)) }, '⌫ ', t(chord ? 'studio.answer.highest' : 'studio.lastNote')),
    ]),
    h('p', { class: 'note' }, t(pick.of === 'words' ? 'studio.pick.help' : 'studio.pick.help.notes')),
  ];
}

/** What the task asks (the step's notes, or the questions of a topic), how many, and in a pitfall the mistake it is about. */
function taskTools(desk: Desk, block: Task, i: number): Child[] {
  const { lesson, at, edit, exercises, catalog } = desk;
  const step = lesson.steps[at]!;
  const now = exerciseOf(block, exercises);
  const words = (key: string) => (isStringKey(key) ? t(key) : key);
  const run = block.items?.kind === 'rhythm' ? LESSON_RULES.rhythmRun : LESSON_RULES.tryRun;
  /** The count set on the task as kept: a number just typed may be newer than the one drawn. */
  const count = (n: (task: Task) => number | null) => edit((l) => {
    const kept = l.steps[at]?.blocks[i];
    return kept?.type === 'task' ? setBlock(l, at, i, countTask(kept, n(kept))) : l;
  }, { chosen: i });
  return [
    h('label', {}, t('studio.task.asks'), h('select', { 'aria-label': t('studio.task.asks'), onchange: (e) => {
      const picked = (e.target as HTMLSelectElement).value;
      if (picked === 'own') return edit((l) => askOwn(l, at, i), { chosen: i, fresh: true });
      if (picked === 'pick') return edit((l) => askPick(l, at, i), { chosen: i, option: 0 });
      const ask = (l: LessonSource) => askExercise(l, at, picked === '' ? null : exercises[Number(picked)]!, exercises, words);
      // the mark over the questions may come or go before it: the task stays chosen
      edit(ask, { chosen: ask(lesson).steps[at]!.blocks.findIndex((b) => b.type === 'task') });
    } },
    h('option', { value: '', selected: !block.items && !block.ask && !block.pick }, t('studio.task.notes')),
    h('option', { value: 'own', selected: block.ask !== undefined }, t('studio.task.own')),
    h('option', { value: 'pick', selected: block.pick !== undefined }, t('studio.task.pick')),
    !!block.items && !now && h('option', { value: '', selected: true, disabled: true }, t('studio.task.other')),
    ...catalog.areas.flatMap((area) => {
      const held = exercises.flatMap((x, n) => (x.topic.startsWith(area.id) ? [h('option', { value: String(n), selected: x === now }, topicName(x.topic))] : []));
      return held.length === 0 ? [] : [h('optgroup', { label: t(areaNameKey(area.id) as StringKey) }, ...held)];
    }))),
    !!block.items && step.blocks.some((b) => b.type === 'say') && h('p', { class: 'note' }, t('studio.task.words')),
    ...(block.ask ? answerTools(desk, block, block.ask, i) : []),
    ...(block.pick ? pickTools(desk, block.pick, i) : []),
    playedSteps(lesson)[at]?.task ? null : h('p', { class: 'note' }, t('studio.task.nothing.help')),
    block.items ? h('div', { class: 'choices' },
      h('button', { 'aria-pressed': block.count === undefined ? 'true' : 'false', 'data-action': 'until-run', onclick: () => count(() => null) }, `↻ ${t('studio.task.untilRun', { n: run })}`),
      h('button', { 'aria-pressed': block.count === undefined ? 'false' : 'true', 'data-action': 'counted', onclick: () => count((kept) => kept.count ?? CHECK_COUNT) }, `🏅 ${t('studio.task.counted')}`),
      block.count !== undefined && h('input', { type: 'number', min: '1', max: String(MAX_COUNT), value: String(block.count), 'aria-label': t('studio.task.count'), onchange: (e) => { const typed = Number((e.target as HTMLInputElement).value); count(() => typed); } })) : null,
    step.kind === 'pitfall' && !block.items && !block.ask && !block.pick ? h('label', {}, t('studio.task.mistake'), h('select', { 'aria-label': t('studio.task.mistake'), onchange: (e) => {
      const reason = (e.target as HTMLSelectElement).value as PitfallReason | '';
      const next: Task = { ...block };
      if (reason === '') delete next.reason; else next.reason = reason;
      edit((l) => setBlock(l, at, i, next), { chosen: i });
    } }, h('option', { value: '', selected: block.reason === undefined }, '-'), ...PITFALL_REASONS.map((r) => h('option', { value: r, selected: r === block.reason }, t(`studio.mistake.${r}` as StringKey))))) : null,
  ];
}
