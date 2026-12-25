import { describe, expect, it, vi } from 'vitest';
import { MadeInSteps } from './madeInSteps';

/** A scene that counts out its own frames. */
function scene() {
  const timers = new Set<() => void>();
  const time = { addEvent: ({ callback }: { callback: () => void }) => { timers.add(callback); return { remove: () => timers.delete(callback) }; } };
  return { scene: { time } as unknown as ConstructorParameters<typeof MadeInSteps>[0], frame: () => { for (const tick of [...timers]) tick(); } };
}
/** Work of so many steps, each longer than a frame may work. */
function work(steps: number, value: string, log: string[]) {
  return (function* () {
    for (let i = 0; i < steps; i++) { log.push(value); now += 10; yield; }
    return value;
  })();
}
let now = 0;
vi.spyOn(performance, 'now').mockImplementation(() => now);

describe('music made between the frames of a talk (ft_1_85, ft_1_86, ft_1_87)', () => {
  it('works on one tune at a time, on the second once the first is done', () => {
    const { scene: s, frame } = scene(), log: string[] = [];
    const first = new MadeInSteps(s, work(2, 'a', log)), second = new MadeInSteps(s, work(2, 'b', log), first);
    for (let i = 0; i < 6; i++) frame();
    expect(log).toEqual(['a', 'a', 'b', 'b']);
    expect([first.made(), second.made()]).toEqual(['a', 'b']);
  });

  it('goes on to the second when the first is stopped, and makes the second at once when it is asked for', () => {
    const { scene: s, frame } = scene(), log: string[] = [];
    const first = new MadeInSteps(s, work(9, 'a', log)), second = new MadeInSteps(s, work(2, 'b', log), first), third = new MadeInSteps(s, work(3, 'c', log), first);
    frame();
    expect(third.made()).toBe('c');
    first.stop();
    frame();
    expect(log).toEqual(['a', 'c', 'c', 'c', 'b']);
    expect(second.made()).toBe('b');
  });
});
