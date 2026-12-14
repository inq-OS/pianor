import { describe, expect, it } from 'vitest';
import { effectiveConfig, extendTrial, parseTrial, revertAt, serializeTrial, startTrial, TRIAL_RULES, trialState } from './trial';

const saved = { values: { 'input.midi.lateMs': 10 }, touch: {} };
const tried = { values: { 'input.midi.lateMs': 84 }, touch: { p1: { 'ez-220': { soft: 20, loud: 72 } } } };

describe('a trial of values (ft_1_63)', () => {
  it('ft_1_63.AC11 runs 15 minutes, asks for 60 seconds, then lapses back to the saved record', () => {
    const trial = startTrial(tried, 0);
    expect(trial.until).toBe(TRIAL_RULES.minutes * 60_000);
    expect(trialState(trial, trial.until - 1)).toBe('running');
    expect(trialState(trial, trial.until)).toBe('asking');
    expect(trialState(trial, revertAt(trial))).toBe('lapsed');
    expect(effectiveConfig(saved, trial, 1)).toEqual(tried);
    expect(effectiveConfig(saved, trial, revertAt(trial))).toEqual(saved);
    expect(effectiveConfig(saved, null, 1)).toEqual(saved);
    expect(extendTrial(trial, 5_000_000).until).toBe(5_000_000 + TRIAL_RULES.minutes * 60_000);
  });

  it('reads back what it stored, and anything broken as no trial', () => {
    const trial = startTrial(tried, 1000);
    expect(parseTrial(serializeTrial(trial))).toEqual(trial);
    expect(parseTrial(null)).toBeNull();
    expect(parseTrial('{')).toBeNull();
    expect(parseTrial(JSON.stringify({ schemaVersion: 2, until: 1, config: {} }))).toBeNull();
  });
});
