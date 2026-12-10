import { describe, expect, it } from 'vitest';
import { stopOnEscape } from './escapeStops';

const key = (k: string) => Object.assign(new Event('keydown', { cancelable: true }), { key: k });

describe('Esc stops the auto-player (ft_1_57 rule 5)', () => {
  it('ft_1_57.AC12 Esc while it plays stops it and goes no further; with it off, Esc goes on to the screen', () => {
    const target = new EventTarget();
    let grade: number | null = 3;
    const auto = { grade: () => grade, setGrade: (g: null) => { grade = g; } };
    const stop = stopOnEscape(target, auto);
    const seen: string[] = [];
    target.addEventListener('keydown', (e) => seen.push((e as Event & { key: string }).key));
    const first = key('Escape');
    target.dispatchEvent(first);
    expect(grade).toBeNull();
    expect(first.defaultPrevented).toBe(true);
    expect(seen).toEqual([]);
    target.dispatchEvent(key('Escape'));
    expect(seen).toEqual(['Escape']);
    grade = 2;
    target.dispatchEvent(key('a'));
    expect(grade).toBe(2);
    stop();
    target.dispatchEvent(key('Escape'));
    expect(grade).toBe(2);
  });
});
