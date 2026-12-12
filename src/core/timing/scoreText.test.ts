import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartSchema } from '../chart';
import { MidiTimingLog } from './midiLog';
import { logCsv } from './logFile';
import { SCORE_SEPARATOR, midiLabel, scoreLines } from './scoreText';

describe('the notes a log carries of its piece', () => {
  it('ft_Y_27.AC10 names MIDI numbers and lists each bar with the keys its steps await', () => {
    expect(midiLabel(60)).toBe('C4');
    expect(midiLabel(67)).toBe('G4');
    const lines = scoreLines(chartSchema.parse(littleSteps));
    expect(lines[0]).toMatch(/^bar 1: \d+ [A-G]#?\d\(\d+\)/);
  });

  it('ft_Y_27.AC10 the CSV prints the score of a session as its own # lines, so a wrong note reads against what was awaited', () => {
    const log = new MidiTimingLog(16, () => 1);
    log.enable();
    log.begin('wait:x', { piece: 'x', score: ['bar 1: 0 G4(67)', 'bar 2: 480 E4(64)'].join(SCORE_SEPARATOR) });
    log.midi(0x90, 65, 70, 100, 128, 1010);
    const csv = logCsv([log.end()!]);
    expect(csv).toContain('# session 1 bar 1: 0 G4(67)\n# session 1 bar 2: 480 E4(64)');
    expect(csv).toContain('# session 1 context: piece=x\n');
  });
});
