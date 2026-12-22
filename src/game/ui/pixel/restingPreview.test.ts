// Covers ft_1_20: a choice's preview waits until the pointer rests on it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overOrNear, PREVIEW_REST_MS, restingPreview } from './restingPreview';

const later = (ms: number, call: () => void) => {
  const timer = setTimeout(call, ms);
  return () => clearTimeout(timer);
};

describe('the preview of a bubble choice', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('does not show when the pointer only crosses the choice', () => {
    const preview = vi.fn();
    const hover = restingPreview(preview, later);
    hover(true);
    vi.advanceTimersByTime(PREVIEW_REST_MS - 1);
    hover(false);
    vi.runAllTimers();
    expect(preview).not.toHaveBeenCalled();
  });

  it('shows once the pointer rests, and goes at once when it leaves', () => {
    const preview = vi.fn();
    const hover = restingPreview(preview, later);
    hover(true);
    vi.advanceTimersByTime(PREVIEW_REST_MS);
    expect(preview.mock.calls).toEqual([[true]]);
    hover(false);
    hover(false);
    expect(preview.mock.calls).toEqual([[true], [false]]);
  });

  it('stays when the pointer slides off the choice to just beside it, or back on, and goes when it is on neither', () => {
    const preview = vi.fn();
    const { over, near } = overOrNear(restingPreview(preview, later), later);
    over(true);
    vi.advanceTimersByTime(PREVIEW_REST_MS);
    near(true); // the move beside it is heard before the choice is left
    over(false);
    vi.runAllTimers();
    near(false); // and back: beside it is left before the choice is entered
    over(true);
    vi.runAllTimers();
    expect(preview.mock.calls).toEqual([[true]]);
    over(false);
    vi.runAllTimers();
    expect(preview.mock.calls).toEqual([[true], [false]]);
  });

  it('shows when the pointer arrives beside the choice from outside, once it rests', () => {
    const preview = vi.fn();
    const { near } = overOrNear(restingPreview(preview, later), later);
    near(true);
    vi.advanceTimersByTime(PREVIEW_REST_MS);
    expect(preview.mock.calls).toEqual([[true]]);
  });
});
