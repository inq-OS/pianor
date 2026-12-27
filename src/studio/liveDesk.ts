/**
 * The teacher's window in live mode (ft_1_43 rule 7): a live picture of the student's lesson screen with the pen over it, the
 * lesson's steps to press, and the teacher's own notes of this step and the next, which the student's window never gets.
 */
import type { KeptStroke, LessonSource, StepKind } from '../core/lessons/source';
import { HeldStrokes, LiveBoard, keptIn, notesFor } from '../core/studio/live';
import { phoneNotes } from '../core/studio/livePhone';
import { t, type StringKey } from '../core/text/strings';
import { openLiveChannel } from '../io/studio/liveChannel';
import { h } from './dom';
import { LivePen } from './livePen';
import type { LivePhone } from './livePhone';
import { STEP_SYMBOL } from './view';

export interface LiveDesk {
  readonly element: HTMLElement;
  /** A step forward (1) or back (-1). */
  turn(by: number): void;
  /** The pen's last stroke taken back, or a cleared drawing brought back. */
  undo(): void;
  /** Ends the lesson, and the student's window closes; `then` comes after it. Drawings that would be lost are asked about first. */
  end(then?: () => void): void;
}

/**
 * Teaches `lesson` (with the teacher's own notes in it) from step `start`; `openScreen` opens the student's window at a step
 * of run `run`, null when the browser did not let it; `keep` writes the drawing of a step into the lesson; `leave` goes back to the desk;
 * `phone` makes what gets the notes of the step, and tells when a phone is there to show them.
 */
export function startLiveDesk({ lesson, name, run, start, openScreen, keep, leave, phone }: { lesson: LessonSource; name: string; run: string; start: number; openScreen: (step: number) => Window | null; keep: (step: number, strokes: readonly KeptStroke[]) => void; leave: () => void; phone: (found: () => void) => Pick<LivePhone, 'show' | 'end'> }): LiveDesk {
  let onPhone = false;
  const toPhone = phone(() => { onPhone = true; draw(); });
  const board = new LiveBoard(), held = new HeldStrokes(), count = lesson.steps.length;
  /** What each step held before this lesson: a drawing kept again takes the place of the one kept in it. */
  const before = lesson.steps.map((_, i) => keptIn(lesson, i));
  let step = start, shape = 9 / 16;
  /** The student's window: being opened, there, closed, or not let open by the browser. */
  let screen: 'opening' | 'there' | 'closed' | 'blocked' = 'opening';
  let shown: string | null = null, opened: Window | null = null;
  /** The newest picture, come while the pen still draws on the step before. */
  let waiting: Blob | null = null;
  /** The step the picture in sight is of; the pen waits for the picture of a new one. */
  let seen = -1;
  const channel = openLiveChannel(run, {
    message: (message) => {
      if (message.type === 'left') screen = 'closed';
      else if (message.type === 'hello') {
        screen = 'opening';
        seen = -1;
        for (const on of board.steps()) channel.send({ type: 'drawing', step: on, drawing: board.on(on) });
        watching();
        channel.send({ type: 'step', step: Math.min(step, count - 1) });
      }
      else if (message.type === 'screen') { if (message.step !== step) waiting = null; screen = 'there'; step = message.step; shape = message.shape; pen.show(step, shape); }
      else if (message.type === 'kept') keepStep(message.step, message.strokes);
      else if (message.type === 'held') return held.take(message.step, message.held);
      else if (message.type === 'drawing') { board.take(message.step, message.drawing); if (message.step === step) pen.show(step); }
      else return;
      draw();
    },
    picture: (blob) => { if (pen.busy) waiting = blob; else { showPicture(blob); readyPen(); } },
  });
  function showPicture(blob: Blob): void {
    const old = shown;
    waiting = null;
    seen = step;
    shown = URL.createObjectURL(blob);
    picture.src = shown;
    picture.dataset['picture'] = 'yes';
    if (old) URL.revokeObjectURL(old);
  }
  /** The frame holds only a picture, so a press on it can mean nothing but the pen; the pen is down only over the picture of the step it draws on. */
  function readyPen(): void {
    if (screen !== 'there') pen.cut();
    else if (!pen.busy && pen.held !== (seen === step)) pen.hold(seen === step);
  }
  // the student's window knows where its notes and keys stand, so it says how the drawing is held to them
  const pen = new LivePen(board, (on) => channel.send({ type: 'drawing', step: on, drawing: pen.now() }), () => draw(), (on) => { if (screen === 'there') channel.send({ type: 'keep', step: on }); }, true);
  pen.show(step, shape);

  const picture = h('img', { alt: t('studio.live.screen') });
  const frame = h('div', { class: 'liveFrame', 'data-part': 'live-frame' }, picture, pen.glass);
  const state = h('p', { class: 'liveState', role: 'status' }), tools = h('div', { class: 'penTools' }), steps = h('div', { class: 'strip' }), notes = h('aside', { class: 'side' });
  const element = h('div', { class: 'live', 'data-part': 'live' },
    h('div', { class: 'deskHead' }, h('button', { 'data-action': 'end-live', onclick: () => end() }, '■ ', t('studio.live.end')), h('h2', {}, name), state),
    h('div', { class: 'liveMain' }, frame, steps, tools), notes);

  const go = (to: number) => { if (screen === 'there' && to >= 0 && to < count) channel.send({ type: 'step', step: to }); };
  const turn = (by: number) => go(step + by);
  const watching = () => channel.send({ type: 'watching', on: !document.hidden });
  const show = () => { opened = openScreen(Math.min(step, count - 1)); screen = opened ? 'opening' : 'blocked'; draw(); };
  // a window closed while it still loads says nothing itself
  const look = window.setInterval(() => { if (opened?.closed && (screen === 'opening' || screen === 'there')) { screen = 'closed'; draw(); } }, 1000);
  // this window reloaded or closed ends the lesson: the student's could not be found again
  const gone = () => { channel.send({ type: 'end' }); void toPhone.end(); };
  document.addEventListener('visibilitychange', watching);
  window.addEventListener('pagehide', gone);
  function end(then?: () => void): void {
    if (board.unkept(count).length > 0) ask(then); else close(then);
  }
  /** Names the steps whose drawing would be lost, before the lesson ends (d286). */
  function ask(then?: () => void): void {
    const box = h('dialog', { class: 'card liveAsk', 'data-part': 'live-ask', 'aria-labelledby': 'liveAskName', onclose: () => box.remove() });
    const back = (sort = '') => h('button', { class: sort, 'data-action': 'ask-back', onclick: () => box.close() }, t('studio.live.ask.back'));
    const fill = (refused: boolean) => box.replaceChildren(
      h('h2', { id: 'liveAskName' }, t(!refused ? 'studio.live.ask' : screen === 'there' ? 'studio.live.ask.refused' : 'studio.live.ask.reopen')),
      h('div', { class: 'askSteps' }, ...board.unkept(count).map((i) => h('button', { 'data-ask-step': String(i), title: t('studio.live.ask.look'), disabled: screen !== 'there', onclick: () => { box.close(); go(i); } }, '✎ ', stepName(i), ' ▸'))),
      h('div', { class: 'askEnds' },
        !refused && h('button', { class: 'primary', 'data-action': 'ask-keep', autofocus: true, onclick: () => { keepAll(); if (board.unkept(count).length === 0) return close(then); fill(true); box.querySelector<HTMLElement>('[data-action="ask-back"]')?.focus(); } }, '📌 ', t('studio.live.ask.keep')),
        h('button', { 'data-action': 'ask-drop', onclick: () => close(then) }, '■ ', t('studio.live.ask.drop')),
        back(refused ? 'primary' : '')));
    fill(false);
    element.append(box);
    box.showModal();
  }
  /** Every drawing not kept yet goes into its step; the student's window told how each stroke is held as it was drawn. */
  function keepAll(): void {
    for (const on of board.unkept(count)) {
      const strokes = held.kept(on, board.on(on), () => null);
      if (strokes) keepStep(on, strokes);
    }
  }
  function keepStep(on: number, strokes: readonly KeptStroke[]): void {
    board.keep(on);
    keep(on, [...(before[on] ?? []), ...strokes]);
  }
  function close(then?: () => void): void {
    clearInterval(look);
    document.removeEventListener('visibilitychange', watching);
    window.removeEventListener('pagehide', gone);
    gone();
    opened?.close();
    channel.close();
    if (shown) URL.revokeObjectURL(shown);
    leave();
    then?.();
  }

  const stepName = (i: number) => { const kind: StepKind = lesson.steps[i]!.kind; return `${i + 1} ${STEP_SYMBOL[kind]} ${t(`studio.step.${kind}` as StringKey)}`; };
  const noteCard = (title: string, at: number, loud: boolean) => {
    const texts = notesFor(lesson, at);
    return h('div', { class: loud ? 'card teacherOnly now' : 'card teacherOnly', 'data-part': loud ? 'notes-now' : 'notes-next' }, h('h3', {}, title),
      ...texts.map((text) => h('p', {}, text)), texts.length === 0 && h('p', { class: 'note' }, t('studio.live.noNotes')));
  };
  /** The step the phone was last told of. */
  let told = -1;
  const tell = () => { if (told === step) return; const now = told = step; toPhone.show((at) => phoneNotes(lesson, name, now, stepName, at)); };
  function draw(): void {
    if (waiting && !pen.busy) showPicture(waiting);
    readyPen();
    tell();
    element.dataset['liveStep'] = String(step);
    frame.dataset['screen'] = screen;
    frame.style.aspectRatio = String(1 / shape);
    state.replaceChildren(screen === 'there' ? h('span', { class: 'on' }, '● ', t('studio.live.on')) : screen === 'opening' ? `… ${t('studio.live.opening')}`
      : h('span', {}, `${t(screen === 'blocked' ? 'studio.live.blocked' : 'studio.live.closed')} `, h('button', { class: 'primary', 'data-action': 'open-screen', onclick: show }, t('studio.live.open'))));
    tools.replaceChildren(h('span', { class: 'note' }, '✎ ', t('studio.live.penHelp')), ...pen.tools());
    steps.replaceChildren(
      h('button', { 'data-action': 'live-back', disabled: screen !== 'there' || step <= 0, onclick: () => turn(-1) }, '◂ ', t('studio.live.back')),
      h('div', { class: 'stepCards' }, ...lesson.steps.map((_, i) => h('button', { class: i === step ? 'stepCard on' : 'stepCard', 'data-live-to': String(i), disabled: screen !== 'there', onclick: () => go(i) }, stepName(i)))),
      h('button', { class: 'primary', 'data-action': 'live-next', disabled: screen !== 'there' || step >= count - 1, onclick: () => turn(1) }, t('studio.live.next'), ' ▸'));
    notes.replaceChildren(
      ...(step < count ? [noteCard(`📝 ${stepName(step)}`, step, true)] : [h('div', { class: 'card' }, h('h3', {}, `✓ ${t('studio.live.done')}`))]),
      ...(step + 1 < count ? [noteCard(`${t('studio.live.then')}: ${stepName(step + 1)}`, step + 1, false)] : []),
      h('p', { class: 'note' }, t('studio.live.screens')), ...(onPhone ? [h('p', { class: 'note' }, `📱 ${t('studio.live.phone')}`)] : []));
    const card = steps.querySelector<HTMLElement>('.stepCard.on');
    card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  show();
  // the page's own keys are not for the lesson under the question
  const asking = () => element.querySelector('dialog[open]') !== null;
  return { element, turn: (by) => { if (!asking()) turn(by); }, undo: () => { if (!asking()) pen.undo(); }, end };
}
