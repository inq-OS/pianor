import { describe, expect, it } from 'vitest';
import { hutPalette, hutRuns } from './hutPicture.ts';
import { SPIRAL } from './hutRunes.ts';
import { paintHutUnder, UNDER_W } from './hutUnder.ts';
import { SHARED } from './hutScene.ts';

const all = new Set(Array.from({ length: SPIRAL + 1 }, (_, i) => i));
const changed = (a: Uint8Array, b: Uint8Array): number[] => [...a.keys()].filter((i) => a[i] !== b[i]);

describe('the view from under the docks hut', () => {
  const covered = paintHutUnder('day', all, true), clean = paintHutUnder('day', all, false);

  it('hides every ring and sign under the crust', () => {
    expect(changed(covered.pixels, paintHutUnder('day', new Set(), true).pixels)).toHaveLength(0);
  });
  it('shows the signs that are out once the crust is gone', () => {
    expect(changed(clean.pixels, paintHutUnder('day', new Set(), false).pixels).length).toBeGreaterThan(300);
  });
  it('changes nothing outside the crust when the player scrapes, and lies near the middle', () => {
    const at = changed(covered.pixels, clean.pixels), xs = at.map((i) => i % UNDER_W);
    expect(at.length).toBeGreaterThan(6000);
    expect(Math.min(...xs)).toBeGreaterThan(110);
    expect(Math.max(...xs)).toBeLessThan(530);
  });
  it('lets the clean stone through only where it was scraped', () => {
    const half = paintHutUnder('day', all, (x, z) => x > z);
    const own = new Set([...changed(covered.pixels, clean.pixels)]);
    expect(changed(covered.pixels, half.pixels).length).toBeGreaterThan(1500);
    expect(changed(half.pixels, clean.pixels).length).toBeGreaterThan(1500);
    // a crust's own edge and its hanging threads may differ by some pixels, nothing beyond them
    expect(changed(covered.pixels, half.pixels).filter((i) => !own.has(i)).length).toBeLessThan(150);
  });
  it('is painted from the shared palette at night too', () => {
    const used = new Set(paintHutUnder('night', all, false).pixels), known = new Set([...Object.values(hutRuns()).flat(), ...Object.values(SHARED.run).flat()]);
    expect(Math.max(...used)).toBeLessThan(hutPalette('night').length);
    expect([...used].filter((c) => known.has(c)).length).toBeGreaterThan(40);
  });
}, 60000);
