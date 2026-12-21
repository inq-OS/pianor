import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { variation, type Change } from './index.ts';

const empty = { tracks: [], notes: [], rests: [], bars: [] } as unknown as Chart;

describe('variation (core_19)', () => {
  it('core_19.AC1 refuses a change it does not know, with its reason', () => {
    const change = { kind: 'mirror', arg: 1 } as unknown as Change;
    const result = variation(change, { chart: empty, bars: { from: 0, to: 0 } }, 's');
    expect(result).toMatchObject({ ok: false, reason: 'unknown-change' });
  });
});
