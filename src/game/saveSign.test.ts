import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveSign, allSettled, settle } from './saveSign';

describe('the lost-save sign (a save that failed is never silent)', () => {
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('shows while the latest save of a thing failed and goes when that thing saves', () => {
    const sign = new SaveSign();
    expect(sign.shown).toBeNull();
    sign.record('world:p1', false);
    expect(sign.shown).toBe('results.saveFailed');
    sign.record('world:p1', true);
    expect(sign.shown).toBeNull();
  });

  it('stays while another thing is still unsaved', () => {
    const sign = new SaveSign();
    sign.record('world:p1', false);
    sign.record('song:s1', false, 'pieces.saveFailed');
    sign.record('song:s1', true);
    expect(sign.shown).toBe('results.saveFailed');
  });

  it('tells its listeners only when what it shows changes', () => {
    const sign = new SaveSign();
    const heard = vi.fn();
    const stop = sign.onChange(heard);
    sign.record('profile:p1', true);
    expect(heard).not.toHaveBeenCalled();
    sign.record('profile:p1', false);
    sign.record('profile:p1', false);
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    sign.record('profile:p1', true);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('counts a save that threw as failed, logs it and never rejects', async () => {
    const sign = new SaveSign();
    await expect(sign.watch('song:s1', Promise.reject(new Error('quota')))).resolves.toBe(false);
    expect(sign.shown).toBe('results.saveFailed');
    expect(console.warn).toHaveBeenCalled();
  });

  it('a save that returned false shows the sign; one that returned true does not', async () => {
    const sign = new SaveSign();
    await expect(sign.watch('profile:p1', Promise.resolve(true))).resolves.toBe(true);
    expect(sign.shown).toBeNull();
    await expect(sign.watch('profile:p1', Promise.resolve(false))).resolves.toBe(false);
    expect(sign.shown).toBe('results.saveFailed');
  });
});

describe('steps that must settle (a screen never hangs on a failure)', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('settle resolves after a step that threw at once or rejected, and logs it', async () => {
    await expect(settle('pick', () => { throw new Error('now'); })).resolves.toBeUndefined();
    await expect(settle('pick', () => Promise.reject(new Error('later')))).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it('settle runs the step at once and waits for it', async () => {
    const order: string[] = [];
    const done = settle('pick', () => { order.push('ran'); return Promise.resolve(); }).then(() => order.push('settled'));
    expect(order).toEqual(['ran']);
    await done;
    expect(order).toEqual(['ran', 'settled']);
  });

  it('allSettled waits for every promise and resolves even when one rejects or is missing', async () => {
    let release: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => { release = resolve; });
    let left = false;
    const leaving = allSettled([Promise.reject(new Error('lost')), null, slow, undefined]).then(() => { left = true; });
    await Promise.resolve();
    expect(left).toBe(false);
    release();
    await leaving;
    expect(left).toBe(true);
  });

  it('an error nobody caught joins the sign as trouble, until the page is reloaded', () => {
    const sign = new SaveSign();
    sign.record('trouble', false, 'screen.troubleTip');
    expect(sign.shown).toBe('screen.troubleTip');
    sign.record('profile:a', true);
    expect(sign.shown).toBe('screen.troubleTip');
  });
});
