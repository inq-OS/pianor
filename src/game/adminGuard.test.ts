import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEACHER_RECORD } from '../core/admin/teacherRecord';
import type { KeyValueStore } from '../core/progression';
import { createPasswordLock } from '../io/admin/passwordLock';
import { guardTeacher } from './adminGuard';

const start = vi.fn();
vi.mock('./scenes', () => ({ startScene: (...a: unknown[]) => start(...a) }));

const MINUTE = 60_000;
/** A store with nothing in it: the lock falls back on the default password. */
const empty = { get: () => Promise.resolve(null) } as unknown as KeyValueStore;

/** A pretend teacher's page on the fake clock, its lock opened with the password; `press` is a press on the page. */
async function page() {
  const lock = createPasswordLock(empty, 'k', DEFAULT_TEACHER_RECORD);
  await lock.check('pianor');
  let press = (): void => undefined;
  const scene = {
    registry: { get: () => ({ teacher: { lock } }) },
    time: { delayedCall: (ms: number, then: () => void) => setTimeout(then, ms) },
    input: { on: (_event: string, then: () => void) => { press = then; } },
  } as never;
  return { lock, scene, press: () => press() };
}

describe('the password window of a teacher\'s page (ft_1_26.AC1)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    vi.useRealTimers();
    start.mockClear();
  });

  it('ft_1_26.AC1 a page in use stays open: a press starts the 30 minutes again, and the gate comes 30 minutes after the last', async () => {
    const { scene, press } = await page();
    guardTeacher(scene);
    vi.advanceTimersByTime(25 * MINUTE);
    press();
    vi.advanceTimersByTime(29 * MINUTE);
    expect(start).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTE);
    expect(start).toHaveBeenCalledExactlyOnceWith(scene, 'teacherGate');
  });

  it('ft_1_26.AC1 opening a page starts the 30 minutes again, and a locked page goes to the gate at once', async () => {
    const { lock, scene } = await page();
    vi.advanceTimersByTime(20 * MINUTE);
    guardTeacher(scene);
    expect(lock.unlockedFor()).toBe(30 * MINUTE);
    lock.lock();
    guardTeacher(scene);
    expect(start).toHaveBeenCalledExactlyOnceWith(scene, 'teacherGate');
  });
});
