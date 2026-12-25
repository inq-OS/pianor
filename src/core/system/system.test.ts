import { afterEach, describe, expect, it } from 'vitest';
import { ARTICULATION_PLAYBACK } from '../chart/articulations';
import { DEFAULT_TEMPO_WINDOWS, followRate, timingOf } from '../judge/timing';
import { PACE_MARKS } from '../layout/beat';
import { TOUCH_RULES, touchOf } from '../trainer/touch';
import { MIDI_LATENCY } from '../transport/latency';
import { keyboardLoudness, KEYBOARD_VELOCITY } from '../velocity/velocity';
import { areaOf, formatValue, noteOf, parametersOf } from './parameters';
import { configChanges, EMPTY_SYSTEM_CONFIG, exportSystemConfig, importSystemConfig, parseSystemConfig, playerRange, serializeSystemConfig, systemConfigReadable, SYSTEM_CONFIG_SCHEMA_VERSION, withPlayerRange, withValue } from './systemConfig';
import { applyTunables, brokenOrders, currentValue, defaultValue, TUNABLES, tunableById } from './tunables';

afterEach(() => {
  applyTunables({});
});

describe('tunables (ft_1_63)', () => {
  it('ft_1_63.AC1 writes stored values in at start, reports the ones it refuses, and keeps the rest at the code value', () => {
    const result = applyTunables({ 'tempo.windows.perfectMs': 80, 'input.midi.lateMs': 84, 'tempo.windows.goodMs': 9999, 'gone.away': 3, 'learn.plan.wholeRuns': Number.NaN });
    expect(result.applied).toEqual(['tempo.windows.perfectMs', 'input.midi.lateMs']);
    expect(result.refused).toEqual([
      { id: 'tempo.windows.goodMs', reason: 'out-of-range' },
      { id: 'gone.away', reason: 'unknown' },
      { id: 'learn.plan.wholeRuns', reason: 'not-a-number' },
    ]);
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(80);
    expect(DEFAULT_TEMPO_WINDOWS.goodMs).toBe(150);
    expect(MIDI_LATENCY.lateMs).toBe(84);
    // a second start with nothing stored brings every value back
    applyTunables({});
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(60);
    expect(MIDI_LATENCY.lateMs).toBe(0);
  });

  it('ft_1_63.AC1 refuses touch bands that would overlap, as a whole', () => {
    expect(brokenOrders({ 'touch.bands.portatoFrom': 0.6 })).toEqual([]);
    expect(brokenOrders({ 'touch.bands.portatoFrom': 0.9 })).toHaveLength(1);
    const result = applyTunables({ 'touch.bands.portatoFrom': 0.9, 'touch.bands.slipMs': 100 });
    expect(result.applied).toEqual(['touch.bands.slipMs']);
    expect(result.refused).toEqual([{ id: 'touch.bands.portatoFrom', reason: 'out-of-order' }]);
    expect(TOUCH_RULES.portatoFrom).toBe(0.55);
    expect(TOUCH_RULES.slipMs).toBe(100);
  });

  it('ft_1_63.AC1 keeps a keyboard\'s softest press below its hardest', () => {
    expect(applyTunables({ 'input.velocity.ez-220.soft': 120 }).refused).toEqual([{ id: 'input.velocity.ez-220.soft', reason: 'out-of-order' }]);
    expect(applyTunables({ 'input.velocity.ez-220.soft': 20, 'input.velocity.ez-220.loud': 100 }).refused).toEqual([]);
  });

  it('ft_1_63.AC1 keeps the game\'s portato longer than its staccato, and the played marks read where playback sounds them', () => {
    expect(applyTunables({ 'playback.marks.portatoShare': 0.5, 'playback.marks.staccatoShare': 0.6 }).refused.map((r) => r.reason)).toEqual(['out-of-order', 'out-of-order']);
    expect(ARTICULATION_PLAYBACK.portatoShare).toBe(0.75);
    applyTunables({ 'playback.marks.portatoShare': 0.85, 'playback.marks.accentVelocity': 30 });
    expect(ARTICULATION_PLAYBACK).toEqual({ staccatissimoShare: 0.2, staccatoShare: 0.5, portatoShare: 0.85, accentVelocity: 30, marcatoVelocity: 34 });
  });

  it('ft_1_63.AC4 a changed value counts where the rule reads it', () => {
    expect(timingOf(70).score).toBeLessThan(100);
    expect(followRate(1, 2)).toBeCloseTo(1.15);
    expect(keyboardLoudness(63, 'ez-220')).toBe(0.5);
    applyTunables({ 'tempo.windows.perfectMs': 80, 'tempo.follow.band': 0.3, 'input.velocity.ez-220.soft': 20, 'input.velocity.ez-220.loud': 72, 'learn.tempo.tolerance': 0.3 });
    expect(timingOf(70).score).toBe(100);
    expect(followRate(1, 2)).toBeCloseTo(1.25);
    expect(keyboardLoudness(46, 'ez-220')).toBe(0.5);
    expect(PACE_MARKS.far).toBe(0.3);
    expect(touchOf(0.6, 100)).toBe('portato');
    applyTunables({ 'touch.bands.tenutoFrom': 0.58 });
    expect(touchOf(0.6, 100)).toBe('tenuto');
  });

  it('every tunable\'s default lies inside its bounds and its id is unique', () => {
    const ids = new Set<string>();
    for (const tunable of TUNABLES) {
      expect(ids.has(tunable.id), tunable.id).toBe(false);
      ids.add(tunable.id);
      expect(defaultValue(tunable), tunable.id).toBeGreaterThanOrEqual(tunable.min);
      expect(defaultValue(tunable), tunable.id).toBeLessThanOrEqual(tunable.max);
      expect(Object.isFrozen(tunable.holder), tunable.id).toBe(false);
      expect(currentValue(tunable)).toBe(defaultValue(tunable));
    }
    expect(tunableById('input.velocity.ez-220.loud')?.source).toBe("KEYBOARD_VELOCITY['ez-220'].loud");
    expect(KEYBOARD_VELOCITY['ez-220']).toEqual({ soft: 7, loud: 119 });
  });
});

describe('the System config record (ft_1_63)', () => {
  it('ft_1_63.AC2 reads back what it wrote, with its schema version', () => {
    let config = withValue(EMPTY_SYSTEM_CONFIG, 'input.midi.lateMs', 84);
    config = withPlayerRange(config, 'p1', 'ez-220', { soft: 20, loud: 72 });
    const raw = serializeSystemConfig(config);
    expect(JSON.parse(raw)).toMatchObject({ schemaVersion: SYSTEM_CONFIG_SCHEMA_VERSION });
    expect(parseSystemConfig(raw)).toEqual(config);
    expect(playerRange(config, 'p1', 'ez-220')).toEqual({ soft: 20, loud: 72 });
    expect(playerRange(config, 'p1', 'ydp-166')).toBeNull();
    expect(playerRange(config, null, 'ez-220')).toBeNull();
    expect(withValue(config, 'input.midi.lateMs', null).values).toEqual({});
    expect(withPlayerRange(config, 'p1', 'ez-220', null).touch).toEqual({});
  });

  it('ft_1_63.AC2 reads a broken or unknown record as empty, and drops only the bad entries of a good one', () => {
    expect(parseSystemConfig(null)).toEqual(EMPTY_SYSTEM_CONFIG);
    expect(parseSystemConfig('{')).toEqual(EMPTY_SYSTEM_CONFIG);
    expect(parseSystemConfig(JSON.stringify({ schemaVersion: 99, values: { a: 1 } }))).toEqual(EMPTY_SYSTEM_CONFIG);
    const raw = JSON.stringify({
      schemaVersion: 1,
      values: { 'input.midi.lateMs': 84, bad: 'x' },
      touch: { p1: { 'ez-220': { soft: 20, loud: 72 }, piano: { soft: 1, loud: 2 } }, p2: { 'ez-220': { soft: 80, loud: 40 } }, p3: 'x' },
    });
    expect(parseSystemConfig(raw)).toEqual({ values: { 'input.midi.lateMs': 84 }, touch: { p1: { 'ez-220': { soft: 20, loud: 72 } } } });
  });
});

describe('the System config file (ft_1_63)', () => {
  it('ft_1_63.AC8 exports the record as a file and imports it back; refuses another file or version', () => {
    const config = withPlayerRange(withValue(EMPTY_SYSTEM_CONFIG, 'input.midi.lateMs', 84), 'p1', 'ez-220', { soft: 20, loud: 72 });
    const file = exportSystemConfig(config);
    expect(file).toContain('"format": "pianor-system-config"');
    expect(importSystemConfig(file)).toEqual({ ok: true, config });
    expect(importSystemConfig('{').ok).toBe(false);
    expect(importSystemConfig(JSON.stringify({ format: 'pianor-profile', schemaVersion: 1 })).ok).toBe(false);
    expect(importSystemConfig(JSON.stringify({ format: 'pianor-system-config', schemaVersion: 2 })).ok).toBe(false);
  });

  it('ft_1_63.AC8 lists what taking another record changes, before it is taken', () => {
    const from = withPlayerRange(withValue(withValue(EMPTY_SYSTEM_CONFIG, 'input.midi.lateMs', 84), 'tempo.hold.slackMs', 100), 'p1', 'ez-220', { soft: 20, loud: 72 });
    const to = withPlayerRange(withValue(withValue(EMPTY_SYSTEM_CONFIG, 'input.midi.lateMs', 90), 'learn.plan.wholeRuns', 4), 'p1', 'ez-220', { soft: 25, loud: 72 });
    expect(configChanges(from, to)).toEqual([
      { what: 'input.midi.lateMs', from: '84', to: '90' },
      { what: 'learn.plan.wholeRuns', from: 'code', to: '4' },
      { what: 'tempo.hold.slackMs', from: '100', to: 'code' },
      { what: 'touch p1 ez-220', from: '20 to 72', to: '25 to 72' },
    ]);
    expect(configChanges(from, from)).toEqual([]);
  });
});

describe('the parameter sweep (ft_1_63)', () => {
  const source = [
    '/** How long a key may bounce. Shorter is one press. More text here. */',
    'export const BOUNCE_MS = 25;',
    '/** The windows. */',
    'export const WINDOWS = { perfectMs: 60, goodMs: 150 };',
    'export const STORE_SCHEMA_VERSION = 2;',
    'export const NAMES = { a: "x" };',
    'export { OTHER_MS } from "./other";',
  ].join('\n');

  it('lists a module\'s own numeric constants with their doc comment, and nothing else', () => {
    const rows = parametersOf('/src/core/judge/x.ts', { BOUNCE_MS: 25, WINDOWS: { perfectMs: 60, goodMs: 150 }, STORE_SCHEMA_VERSION: 2, NAMES: { a: 'x' }, OTHER_MS: 9, helper: () => 1 }, source);
    expect(rows.map((r) => [r.name, r.area, r.value, r.note])).toEqual([
      ['BOUNCE_MS', 'core/judge', '25', 'How long a key may bounce. Shorter is one press.'],
      ['WINDOWS', 'core/judge', '{ perfectMs: 60, goodMs: 150 }', 'The windows.'],
    ]);
  });

  it('ties a rules object to its tunables', () => {
    const rows = parametersOf('/src/core/judge/timing.ts', { DEFAULT_TEMPO_WINDOWS }, 'export const DEFAULT_TEMPO_WINDOWS = {};');
    expect(rows[0]!.tunables.map((t) => t.key)).toEqual(['perfectMs', 'goodMs', 'goodBeats', 'windowMs']);
    const nested = parametersOf('/src/core/velocity/velocity.ts', { KEYBOARD_VELOCITY }, 'export const KEYBOARD_VELOCITY = {};');
    expect(nested[0]!.tunables).toHaveLength(6);
  });

  it('writes long arrays by their ends, and finds areas and notes', () => {
    expect(formatValue(Array.from({ length: 20 }, (_, i) => i))).toBe('[0, 1, 2, 3, ... 20 items ..., 19]');
    expect(formatValue({ 'ez-220': { soft: 7 } })).toBe("{ 'ez-220': { soft: 7 } }");
    expect(areaOf('src/io/midi/parse.ts')).toBe('io/midi');
    expect(areaOf('src/io/keyboard.ts')).toBe('io');
    expect(noteOf('const a = 1;\nexport const X = 1;', 'X')).toBe('');
  });
});

describe('systemConfigReadable', () => {
  it('ft_1_63: names a broken or other-version record, not an empty store', () => {
    expect(systemConfigReadable(null)).toBe(true);
    expect(systemConfigReadable(serializeSystemConfig(EMPTY_SYSTEM_CONFIG))).toBe(true);
    expect(systemConfigReadable('{oops')).toBe(false);
    expect(systemConfigReadable('{"schemaVersion":99}')).toBe(false);
  });
});
