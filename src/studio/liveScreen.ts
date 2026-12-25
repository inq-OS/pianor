/**
 * The student's window in live mode (ft_1_43 rule 7): the game's own lesson screen, opened by the teacher's window at
 * `?live=<run>`. It goes to the step the teacher presses, tells where the student's playing took it, sends small pictures of
 * itself, and shows what the pen draws. A small bar at its left edge has the pen and the steps for a teacher with this one
 * screen; Page Up and Page Down (a clicker's keys) go a step too.
 */
import './liveScreen.css';
import { LiveBoard } from '../core/studio/live';
import { t } from '../core/text/strings';
import type { LiveLesson } from '../game/LessonScene';
import { openLiveChannel } from '../io/studio/liveChannel';
import { h } from './dom';
import { LivePen } from './livePen';

/** A picture of the screen is this wide and sent at most this often (ms). */
const PICTURE_WIDTH = 960;
const PICTURE_MS = 200;

export function startLiveScreen(run: string): LiveLesson & { photograph(canvas: HTMLCanvasElement): void } {
  const board = new LiveBoard();
  let step = 0, count = 0, shape = 9 / 16, go: ((step: number) => void) | null = null;
  let taken = 0, busy = false;
  const channel = openLiveChannel(run, {
    message: (message) => {
      if (message.type === 'join') { where(); taken = 0; channel.send({ type: 'drawing', step, drawing: pen.now() }); }
      if (message.type === 'step') go?.(message.step);
      if (message.type === 'drawing') { board.take(message.step, message.drawing); if (message.step === step) pen.show(step); bar(); }
      if (message.type === 'end') window.close();
    },
  });
  const where = () => { if (count > 0) channel.send({ type: 'screen', step, count, shape }); };
  const pen = new LivePen(board, (on) => channel.send({ type: 'drawing', step: on, drawing: pen.now() }), () => bar());
  const tools = h('div', { class: 'liveBar', 'data-part': 'live-bar' });
  const hold = (on: boolean) => { pen.hold(on); bar(); };
  const turn = (by: number) => { if (step + by >= 0 && step + by < count) go?.(step + by); };
  function bar(): void {
    const button = (name: string, sign: string, press: () => void, disabled = false) => h('button', { title: name, 'aria-label': name, disabled, onclick: press }, sign);
    tools.replaceChildren(...(pen.held ? [button(t('studio.live.penDown'), '✕', () => hold(false)), ...pen.tools()]
      : [button(t('studio.live.pen'), '✎', () => hold(true)), button(t('studio.live.back'), '▲', () => turn(-1), step <= 0), button(t('studio.live.next'), '▼', () => turn(1), step >= count - 1)]));
  }
  bar();
  document.body.append(pen.glass, tools);
  document.addEventListener('keydown', (e) => {
    // Esc puts the pen down and does not leave the lesson with it
    if (e.key === 'Escape' && pen.held) hold(false);
    else if (e.key === 'PageDown' || e.key === 'PageUp') turn(e.key === 'PageDown' ? 1 : -1);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  window.addEventListener('pagehide', () => channel.send({ type: 'left' }));

  return {
    entered: (at, of) => {
      if (at === step && of === count) return;
      step = at;
      count = of;
      where();
      pen.show(step);
      bar();
    },
    onStep: (then) => { go = then; return () => { go = null; }; },
    /** Called when a frame is drawn: the glass is laid over the canvas, and a picture sent when one is due. */
    photograph: (canvas) => {
      const box = canvas.getBoundingClientRect();
      const place = { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` };
      if (pen.glass.style.width !== place.width || pen.glass.style.height !== place.height || pen.glass.style.left !== place.left || pen.glass.style.top !== place.top) {
        Object.assign(pen.glass.style, place);
        tools.style.top = `${box.top + box.height / 2}px`;
        shape = box.height / box.width;
        pen.show(step, shape);
        where();
      }
      const now = performance.now();
      if (busy || now - taken < PICTURE_MS) return;
      taken = now;
      busy = true;
      const small = document.createElement('canvas');
      small.width = PICTURE_WIDTH;
      small.height = Math.round(PICTURE_WIDTH * shape);
      small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
      small.toBlob((picture) => { busy = false; if (picture) channel.picture(picture); }, 'image/webp', 0.85);
    },
  };
}
