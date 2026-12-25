import { PRESS_RULES } from '../core/judge/pressRules';
import { describe, expect, it } from 'vitest';
import { TUNABLES } from '../core/system/tunables';
import { sweepParameters } from './sweep';

describe('the parameter sweep over the code (ft_1_63)', () => {
  const rows = sweepParameters();

  it('ft_1_63.AC3 finds the rules\' numbers in every area by itself, each tunable among them', () => {
    const names = new Set(rows.map((r) => r.name));
    for (const name of ['DEFAULT_TEMPO_WINDOWS', 'DEFAULT_HOLD_RULES', 'PRESS_RULES', 'KEYBOARD_VELOCITY', 'MIDI_LATENCY', 'TEMPO_RULES', 'FOCUS_RULES', 'ONSET_RULES', 'SCHEDULE_LOOKAHEAD_MS']) {
      expect(names.has(name), name).toBe(true);
    }
    const editable = new Set(rows.flatMap((r) => r.tunables.map((t) => t.id)));
    expect([...editable].sort()).toEqual(TUNABLES.map((t) => t.id).sort());
    expect(rows.some((r) => r.area.startsWith('core/layout') || r.name.endsWith('SCHEMA_VERSION'))).toBe(false);
  });

  it('ft_1_63.AC6 shows each tunable with read-only parameters for context, all of them found by the sweep', () => {
    const names = new Set(rows.map((r) => r.name));
    for (const tunable of TUNABLES) {
      expect(tunable.context.length + (tunable.measured ? 1 : 0), tunable.id).toBeGreaterThan(0);
      for (const name of tunable.context) expect(names.has(name), `${tunable.id}: ${name}`).toBe(true);
    }
  });

  it('lists each parameter once, with its file and a note for most', () => {
    const keys = rows.map((r) => `${r.file}:${r.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(rows.length).toBeGreaterThan(100);
    expect(rows.filter((r) => r.note !== '').length / rows.length).toBeGreaterThan(0.6);
  });
});
