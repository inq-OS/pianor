import { describe, expect, it } from 'vitest';
import { CAST_DEFAULTS_KEY, EMPTY_CAST_DEFAULTS, parseCastDefaults, serializeCastDefaults, type CastDefaults } from './castDefaults';

describe("the cast's defaults on this device (ft_1_50)", () => {
  it('keeps the settings and reads them back', () => {
    const record: CastDefaults = { schemaVersion: 1, cast: { characters: { puuvaim: { on: false, weekdays: [1, 3], chance: 0.3, piece: 'twinkle', neediness: 4 } } } };
    expect(parseCastDefaults(serializeCastDefaults(record))).toEqual(record);
    expect(parseCastDefaults(serializeCastDefaults(EMPTY_CAST_DEFAULTS))).toEqual(EMPTY_CAST_DEFAULTS);
  });

  it('ft_1_50.AC8 ft_1_50.AC9 keeps hours on some weekdays only and the variance; a window that ends before it starts is no record', () => {
    const record: CastDefaults = { schemaVersion: 1, cast: { characters: { puuvaim: { hours: { 1: [[8, 12], [16, 20]] }, jitter: 30 } } } };
    expect(parseCastDefaults(serializeCastDefaults(record))).toEqual(record);
    expect(parseCastDefaults(JSON.stringify({ schemaVersion: 1, cast: { characters: { puuvaim: { hours: { 1: [[12, 8]] } } } } }))).toEqual(EMPTY_CAST_DEFAULTS);
  });

  it('ft_1_82.AC13 keeps the dials turned; one past its end is no record', () => {
    const record: CastDefaults = { schemaVersion: 1, cast: { characters: { fisherman: { nature: { pace: 0.9, wander: 0 } } } } };
    expect(parseCastDefaults(serializeCastDefaults(record))).toEqual(record);
    expect(parseCastDefaults(JSON.stringify({ schemaVersion: 1, cast: { characters: { fisherman: { nature: { pace: 2 } } } } }))).toEqual(EMPTY_CAST_DEFAULTS);
  });

  it('ft_1_50.AC6 a missing, broken or unknown record is no defaults, and the record lies outside every player', () => {
    expect(parseCastDefaults(null)).toEqual(EMPTY_CAST_DEFAULTS);
    expect(parseCastDefaults('{not json')).toEqual(EMPTY_CAST_DEFAULTS);
    expect(parseCastDefaults(JSON.stringify({ schemaVersion: 2, cast: {} }))).toEqual(EMPTY_CAST_DEFAULTS);
    expect(parseCastDefaults(JSON.stringify({ schemaVersion: 1, cast: { characters: { puuvaim: { neediness: 9 } } } }))).toEqual(EMPTY_CAST_DEFAULTS);
    // a player's save and its export are under `pianor/`
    expect(CAST_DEFAULTS_KEY.startsWith('pianor/')).toBe(false);
  });
});
