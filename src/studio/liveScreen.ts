/**
 * The student's window in live mode (ft_1_43 rule 7): the game's own lesson screen, opened by the teacher's window at
 * `?live=<run>`. It goes to the step the teacher presses, tells where the student's playing took it, sends small pictures of
 * itself, and shows what the pen draws. A small tab at its left edge opens the pen and the steps for a teacher with this one
 * screen; Page Up and Page Down (a clicker's keys) go a step too.
 */
import './liveScreen.css';
import { HeldStrokes, LiveBoard, type Drawing, type HoldStrokes } from '../core/studio/live';
import { t } from '../core/text/strings';
import type { LiveLesson } from '../game/LessonScene';
import { openLiveChannel } from '../io/studio/liveChannel';
import { h } from './dom';
import { markStudioOpen } from './gate';
import { LivePen } from './livePen';

/** A picture of the screen is this wide and sent at most this often (ms). */
const PICTURE_WIDTH = 960;
const PICTURE_MS = 350;

export function startLiveScreen(run: string): LiveLesson & { photograph(canvas: HTMLCanvasElement): void } {
  const board = new LiveBoard(), notes = new HeldStrokes();
  let step = 0, count = 0, shape = 9 / 16, go: ((step: number) => void) | null = null, held: (() => HoldStrokes | null) | null = null;
  /** What holds strokes to each step as it was last in sight: one may be drawn as the lesson goes on. */
  const holds = new Map<number, HoldStrokes>();
  /** The step the teacher's window was at when this one opened or was loaded again, gone to once the lesson is on the screen. */
  let wanted: number | null = null;
  let taken = 0, busy = false, watched = false;
  let laid = { left: NaN, top: NaN, width: NaN, height: NaN };
  const small = document.createElement('canvas');
  const channel = openLiveChannel(run, {
    message: (message) => {
      if (message.type === 'step') { if (count > 0) go?.(message.step); else wanted = message.step; }
      if (message.type === 'watching') { watched = message.on; taken = 0; }
      if (message.type === 'drawing') { board.take(message.step, message.drawing); drawn(message.step, message.drawing); if (message.step === step) pen.show(step); bar(); }
      if (message.type === 'keep' && message.step === step) keep(step);
      if (message.type === 'end') window.close();
    },
  });
  const where = () => { if (count > 0) channel.send({ type: 'screen', step, count, shape }); };
  const pen = new LivePen(board, (on) => { drawn(on, pen.now()); channel.send({ type: 'drawing', step: on, drawing: pen.now() }); }, () => bar(), (on) => keep(on));
  /** What was just drawn is held to the notes in sight now, or to those its step last showed; the teacher's window hears how. */
  function drawn(on: number, drawing: Drawing): void {
    const hold = (on === step ? held?.() : null) ?? holds.get(on);
    if (!hold) return;
    notes.drawn(on, drawing, hold);
    channel.send({ type: 'held', step: on, held: notes.of(on) });
  }
  /** The drawing over the step in sight told to the teacher's window as the lesson keeps it. */
  function keep(on: number): void {
    const hold = held?.(), strokes = hold && notes.kept(on, board.on(on), hold);
    if (!strokes) return;
    board.keep(on);
    channel.send({ type: 'kept', step: on, strokes });
    bar();
  }
  const tools = h('div', { class: 'liveBar', 'data-part': 'live-bar' });
  const hold = (on: boolean) => { pen.hold(on); bar(); };
  const turn = (by: number) => { if (step + by >= 0 && step + by < count) go?.(step + by); };
  /** At rest one small tab, so a child has nothing else to press by mistake; the pen's own press puts it down again. */
  function bar(): void {
    const button = (name: string, sign: string, press: () => void, disabled = false) => h('button', { title: name, 'aria-label': name, disabled, onclick: press }, sign);
    const name = t(pen.held ? 'studio.live.penDown' : 'studio.live.pen');
    tools.replaceChildren(h('button', { title: name, 'aria-label': name, 'aria-pressed': String(pen.held), onclick: () => hold(!pen.held) }, '✎'),
      ...(pen.held ? [button(t('studio.live.back'), '◂', () => turn(-1), step <= 0), button(t('studio.live.next'), '▸', () => turn(1), step >= count - 1), ...pen.tools()] : []));
  }
  bar();
  document.body.append(pen.glass, tools);
  // the game hears touches and presses anywhere on the page: those on the glass and the bar are not for it
  for (const kind of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'mousemove']) {
    for (const part of [pen.glass, tools]) part.addEventListener(kind, (e) => e.stopPropagation(), { passive: true });
  }
  document.addEventListener('keydown', (e) => {
    // Esc puts the pen down and does not leave the lesson with it
    if (e.key === 'Escape' && pen.held) hold(false);
    else if (e.key === 'PageDown' || e.key === 'PageUp') turn(e.key === 'PageDown' ? 1 : -1);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  window.addEventListener('pagehide', () => channel.send({ type: 'left' }));
  // loaded again after a long lesson it is still the studio's own tab
  window.setInterval(() => markStudioOpen(sessionStorage, Date.now()), 60_000);
  channel.send({ type: 'hello' });

  return {
    entered: (at, of) => {
      if (at === step && of === count) return;
      step = at;
      count = of;
      taken = 0;
      const to = wanted;
      wanted = null;
      if (to !== null && to !== step) setTimeout(() => go?.(to));
      else where();
      pen.show(step);
      bar();
    },
    onStep: (then) => { go = then; return () => { go = null; }; },
    onKeep: (then) => { held = then; return () => { held = null; }; },
    /** Called when a frame is drawn: the glass is laid over the canvas, and a picture sent when one is due and the teacher's window is in sight. */
    photograph: (canvas) => {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      if (left !== laid.left || top !== laid.top || width !== laid.width || height !== laid.height) {
        laid = { left, top, width, height };
        Object.assign(pen.glass.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
        tools.style.top = `${top + height / 2}px`;
        shape = height / width;
        small.width = PICTURE_WIDTH;
        small.height = Math.round(PICTURE_WIDTH * shape);
        pen.show(step, shape);
        where();
      }
      const now = performance.now(), hold = held?.();
      if (hold) holds.set(step, hold);
      if (!watched || busy || now - taken < PICTURE_MS) return;
      taken = now;
      busy = true;
      small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
      const of = step;
      // a picture of the step before would pass for the one the teacher's window now waits for
      small.toBlob((picture) => { busy = false; if (picture && of === step) channel.picture(picture); }, 'image/webp', 0.8);
    },
  };
}
