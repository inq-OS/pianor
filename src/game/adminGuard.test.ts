import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEACHER_RECORD } from '../core/admin/teacherRecord';
import type { KeyValueStore } from '../core/progression';
import { createPasswordLock } from '../io/admin/passwordLock';
import { guardTeacher, leaveFor, openTeacher, passTeacherGate, teacherMay } from './adminGuard';

const MINUTE = 60_000;
/** A store with nothing in it: the lock falls back on the default password. */
const empty = { get: () => Promise.resolve(null) } as unknown as KeyValueStore;

/** A pretend teacher's page on the fake clock, its lock opened with the password; `press` is a press on the page, `start` the move to another. */
async function page() {
  const lock = createPasswordLock(empty, 'k', DEFAULT_TEACHER_RECORD);
  await lock.check('pianor');
  let press = (): void => undefined, pianoPress = (): void => undefined;
  const start = vi.fn();
  const moves: [string, object | undefined][] = [];
  const scene = {
    registry: { get: () => ({ teacher: { lock } }) },
    sys: { getStatus: () => 5 },
    time: { delayedCall: (ms: number, then: () => void) => setTimeout(then, ms) },
    events: { on: (_event: string, then: () => void) => { pianoPress = then; }, once: () => undefined, off: () => undefined },
    scene: { start: (key: string, data?: object) => { start(key); moves.push([key, data]); } },
    input: { on: (_event: string, then: () => void) => { press = then; } },
  } as never;
  return { lock, scene, start, moves, press: () => press(), pianoPress: () => pianoPress() };
}

describe('the password window of a teacher\'s page (ft_1_26.AC1)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('ft_1_26.AC1 a page in use stays open: a press starts the 30 minutes again, and the gate comes 30 minutes after the last', async () => {
    const { scene, start, press } = await page();
    guardTeacher(scene);
    vi.advanceTimersByTime(25 * MINUTE);
    press();
    vi.advanceTimersByTime(29 * MINUTE);
    expect(start).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTE);
    expect(start).toHaveBeenCalledExactlyOnceWith('teacherGate');
  });

  it("ft_1_90.AC17 a press by the piano's notes starts them again as well", async () => {
    const { lock, scene, pianoPress } = await page();
    guardTeacher(scene);
    vi.advanceTimersByTime(25 * MINUTE);
    pianoPress();
    expect(lock.unlockedFor()).toBe(30 * MINUTE);
  });

  it('ft_1_26.AC1 opening a page starts the 30 minutes again, and a locked page goes to the gate at once', async () => {
    const { lock, scene, start } = await page();
    vi.advanceTimersByTime(20 * MINUTE);
    guardTeacher(scene);
    expect(lock.unlockedFor()).toBe(30 * MINUTE);
    lock.lock();
    guardTeacher(scene);
    expect(start).toHaveBeenCalledExactlyOnceWith('teacherGate');
  });
});

describe('what the teacher presses on another screen, behind her password (ft_1_55.AC17)', () => {
  const ways = { onward: { key: 'practice', data: { homework: true } }, back: { key: 'practice', data: { section: 1 } } };
  /** Each move is asked of a page of its own: a page on its way out takes no second one. */
  const locked = async () => {
    const p = await page();
    p.lock.lock();
    return p;
  };

  it('ft_1_55.AC17 with her screen open she may act at once, and her 30 minutes start again', async () => {
    const { lock, scene, start } = await page();
    const renew = vi.spyOn(lock, 'renew');
    expect(teacherMay(scene, ways)).toBe(true);
    expect(renew).toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it('ft_1_55.AC17 the password goes on to what was pressed, once; her own screen after that', async () => {
    const from = await locked();
    expect(teacherMay(from.scene, ways)).toBe(false);
    expect(from.moves[0]?.[0]).toBe('teacherGate');
    const gate = await locked();
    passTeacherGate(gate.scene);
    expect(gate.moves).toEqual([['practice', ways.onward.data]]);
    const later = await locked();
    passTeacherGate(later.scene);
    expect(later.moves[0]?.[0]).toBe('teacher');
  });

  it('ft_1_55.AC17 Back at the gate returns to the bars and forgets what was pressed; so does her own button', async () => {
    teacherMay((await locked()).scene, ways);
    const gate = await locked();
    leaveFor(gate.scene, 'teacher');
    expect(gate.moves).toEqual([['practice', ways.back.data]]);
    const next = await locked();
    passTeacherGate(next.scene);
    expect(next.moves[0]?.[0]).toBe('teacher');
    teacherMay((await locked()).scene, ways);
    openTeacher((await locked()).scene);
    const last = await locked();
    passTeacherGate(last.scene);
    expect(last.moves[0]?.[0]).toBe('teacher');
  });
});
