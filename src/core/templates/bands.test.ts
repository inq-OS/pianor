// Covers core_21.AC28: the band of load of a made pair, taken from the books' found phrases of the same demand.
import { describe, expect, it } from 'vitest';
import { bandFor, FOUND_LOADS_SCHEMA_VERSION, MIN_FOUND, parseFoundLoads, type FoundLoads } from './bands';

const phrases = (demand: Record<string, number>, loads: number[]) => loads.map((load) => ({ demand, load }));
const table = (p: FoundLoads['phrases'], scorer = 'estimator'): FoundLoads => ({ schemaVersion: FOUND_LOADS_SCHEMA_VERSION, scorer, phrases: p });
const oneToTwentyOne = Array.from({ length: 21 }, (_, i) => i + 1);

describe('the band of load from found phrases (core_21 rule 22, program-difficulty 4.5)', () => {
  it("core_21.AC28 takes the band between the tenth and ninetieth percentile of the found phrases at the asked level", () => {
    const found = table([...phrases({ reading: 4, values: 2 }, oneToTwentyOne), ...phrases({ reading: 5, values: 2 }, [100])]);
    expect(bandFor(found, 'reading', 4, { reading: 4, values: 3 })).toEqual({ low: 3, high: 19, found: 21 });
  });

  it('core_21.AC28 takes only the phrases that ask nothing above the pair\'s company on the other ladders', () => {
    const found = table([...phrases({ reading: 4, values: 2 }, oneToTwentyOne), ...phrases({ reading: 4, values: 9 }, oneToTwentyOne.map((l) => l * 10))]);
    expect(bandFor(found, 'reading', 4, { reading: 4, values: 3 })).toEqual({ low: 3, high: 19, found: 21 });
    expect(bandFor(found, 'reading', 4, { reading: 4, values: 9 })!.found).toBe(42);
  });

  it('core_21.AC28 gives no band where fewer found phrases than it takes to tell, or loads read with another scorer', () => {
    const few = table(phrases({ reading: 4 }, Array.from({ length: MIN_FOUND - 1 }, () => 5)));
    expect(bandFor(few, 'reading', 4, {})).toBeUndefined();
    const found = table(phrases({ reading: 4 }, oneToTwentyOne));
    expect(bandFor(found, 'reading', 4, {}, 'fitted')).toBeUndefined();
    expect(bandFor(found, 'reading', 9, {})).toBeUndefined();
  });

  it('core_21.AC28 reads a found-loads file of its schema version and refuses another', () => {
    const found = table(phrases({ reading: 4 }, [1, 2]));
    expect(parseFoundLoads(JSON.parse(JSON.stringify(found)))).toEqual({ ok: true, found });
    expect(parseFoundLoads({ ...found, schemaVersion: FOUND_LOADS_SCHEMA_VERSION + 1 }).ok).toBe(false);
  });
});
