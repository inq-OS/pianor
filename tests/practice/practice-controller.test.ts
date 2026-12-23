// Covers ft_0_09.AC3.
import { describe, expect, it } from 'vitest';
import littleSteps from '../fixtures/charts/little-steps.v2.json';
import { chartSchema } from '../../src/core/chart';
import type { NoteEvent, NoteJudged, PieceResult, PlayState } from '../../src/core/judge';
import { PracticeController } from '../../src/game/practice/PracticeController';
import { composePerformance } from '../../src/io/mock/performance';
import { ScriptedKeyboard } from '../../src/io/mock/ScriptedKeyboard';

const chart = chartSchema.parse(littleSteps);

function setup(mistakes: Parameters<typeof composePerformance>[1] = {}) {
  const keyboard = new ScriptedKeyboard(composePerformance(chart, mistakes));
  const judged: NoteJudged[] = [];
  const states: PlayState[] = [];
  const completed: PieceResult[] = [];
  const controller = new PracticeController(chart, keyboard, {
    onChange: (s) => states.push(s),
    onJudged: (e) => judged.push(e),
    onCompleted: (r) => completed.push(r),
  });
  return { keyboard, controller, judged, states, completed };
}

/** A controller fed key by key, as a real keyboard's events come. */
function setupLive() {
  let press!: (event: NoteEvent) => void;
  const controller = new PracticeController(chart, {
    id: 'test', getStatus: () => ({ state: 'disconnected', name: null }), onStatus: () => () => undefined, dispose: () => undefined,
    onNote: (listener) => {
      press = listener;
      return () => undefined;
    },
  }, { onChange: () => undefined, onJudged: () => undefined, onCompleted: () => undefined });
  return { controller, press };
}

describe('PracticeController', () => {
  it('core_03.AC4 keeps the keys pressed after the last note for the next lap in Wait mode, but not the last key sent twice', () => {
    const { keyboard, controller } = setup();
    const last = chart.notes.at(-1)!.midi;
    keyboard.flush();
    expect(controller.keysAfterEnd).toEqual([]);
    const key = (midi: number, timeMs: number, kind: 'on' | 'off' = 'on') => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'midi' });
    const hear = setupLive();
    chart.notes.forEach((n, i) => [key(n.midi, 1000 * i), key(n.midi, 1000 * i + 500, 'off')].forEach(hear.press));
    const endMs = 1000 * (chart.notes.length - 1);
    [key(last, endMs + 515), key(last, endMs + 530, 'off')].forEach(hear.press);
    expect(hear.controller.keysAfterEnd).toHaveLength(2); // half a second later it is a new press
    const bounced = setupLive();
    chart.notes.forEach((n, i) => bounced.press(key(n.midi, 1000 * i)));
    bounced.press(key(last, endMs + 15));
    expect(bounced.controller.keysAfterEnd).toEqual([]);
    const next = key(chart.notes[0]!.midi, endMs + 400);
    bounced.press(next);
    expect(bounced.controller.keysAfterEnd).toEqual([next]);
  });

  it('plays a whole piece from a keyboard: every note judged, progress updated, completed once', () => {
    const { keyboard, controller, judged, states, completed } = setup();
    keyboard.flush();
    expect(judged).toHaveLength(11);
    expect(judged.every((j) => j.verdict === 'correct')).toBe(true);
    expect(completed).toHaveLength(1);
    expect(completed[0]).toMatchObject({ chartId: 'little-steps', accuracy: 1 });
    expect(controller.getState().done).toBe(true);
    expect(states.at(-1)!.noteProgress.every((p) => p === 'correct')).toBe(true);
  });

  it('reports wrong notes with their reason, and the cursor stays', () => {
    const { keyboard, controller, judged, completed } = setup({ mistakes: [{ stepIndex: 1, kind: 'wrong-octave' }] });
    for (let i = 0; i < 3; i++) keyboard.step(); // C on, C off, wrong octave on
    expect(judged.at(-1)).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' });
    expect(controller.getState().awaiting).toEqual([1]);
    expect(completed).toEqual([]);
  });

  it('tells the view about every event, including note-offs (held keys)', () => {
    const { keyboard, states } = setup();
    keyboard.step();
    expect(states.at(-1)!.heldKeys).toEqual([60]);
    keyboard.step();
    expect(states.at(-1)!.heldKeys).toEqual([]);
  });

  it('passes hints to the judge and records them in the result', () => {
    const keyboard = new ScriptedKeyboard(composePerformance(chart));
    const completed: PieceResult[] = [];
    const controller = new PracticeController(chart, keyboard, { onChange: () => undefined, onJudged: () => undefined, onCompleted: (r) => completed.push(r) }, { noteNames: true, fingers: false });
    controller.setHints({ noteNames: true, fingers: true });
    keyboard.flush();
    expect(completed[0]!.hints).toEqual({ noteNames: 11, fingers: 11 });
  });

  it('stops reacting after dispose', () => {
    const { keyboard, controller, judged } = setup();
    keyboard.step();
    controller.dispose();
    keyboard.flush();
    expect(judged).toHaveLength(1);
  });
});
