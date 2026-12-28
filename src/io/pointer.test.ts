import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasMouse } from './pointer';

describe('whether there is a mouse (ft_1_02d.AC60)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ft_1_02d.AC60 is what the browser says of its pointers, and yes where it cannot say', () => {
    const say = (fine: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: fine && query === '(any-pointer: fine)' }));
    say(true);
    expect(hasMouse()).toBe(true);
    say(false);
    expect(hasMouse()).toBe(false);
    vi.stubGlobal('matchMedia', undefined);
    expect(hasMouse()).toBe(true);
  });
});
