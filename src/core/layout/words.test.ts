import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { layoutStaff } from './staff';

describe('words under a staff alone (core_09.AC88)', () => {
  it('core_09.AC88 the cursor arrow stands clear of the left pedal\'s words under the notes', () => {
    const plain = chartFromAbc('C E G E | D2 C2 |]'), track = plain.tracks[0]!.id;
    const chart = { ...plain, directions: [{ kind: 'words' as const, track, startTick: 0, endTick: 0, text: 'una corda' }] };
    const { words = [], systems, staffSpace } = layoutStaff(chart, { viewport: { width: 1280, height: 300 }, dynamicRoom: true });
    const arrow = systems[0]!.staves[0]!.arrow;
    expect(words.map((w) => w.text)).toEqual(['una corda']);
    expect(arrow.direction).toBe('up');
    // half a letter's height of the word, then the arrow, whose point is 0.9 staff spaces over its foot
    expect(arrow.tipY - 0.9 * staffSpace).toBeGreaterThanOrEqual(words[0]!.y + 0.5 * staffSpace);
  });
});
