// Covers core_05.AC1, core_05.AC3, core_05.AC5.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { pieceInfo } from './info';
import { parseStyleList } from './styles';

const chart = chartWith([{ tick: 0, dur: PPQ, midi: 61 }]);

describe('pieceInfo', () => {
  it('puts the grade and stars, the tempo and the features of a piece together', () => {
    expect(pieceInfo({ chart, difficulty: 6 })).toEqual({
      bpm: chart.tempoMap[0]!.bpm, complexity: { grade: 'beginner', stars: 1.5 }, styles: [], features: ['blackKeys', 'fastest.quarter'],
    });
  });

  it('has no stars for a piece the linter has not scored', () => {
    expect(pieceInfo({ chart })).toMatchObject({ complexity: null });
  });

  it('carries the piece BPM, whatever the play mode', () => {
    expect(pieceInfo({ chart }).bpm).toBe(chart.tempoMap[0]!.bpm);
  });

  it('core_09.AC74 counts the BPM in the beat of the meter: 90 quarters a minute in 6/8 are 60 dotted quarters', () => {
    expect(pieceInfo({ chart: { ...chart, tempoMap: [{ tick: 0, bpm: 90 }], meterMap: [{ tick: 0, num: 6, den: 8 }] } }).bpm).toBe(60);
  });

  it('names the styles the closed list knows, and none without a list', () => {
    const list = parseStyleList({ schemaVersion: 1, styles: [{ id: 'folk', nameKey: 'style.folk' }] });
    expect(pieceInfo({ chart, styles: ['folk', 'jazz'] }, list)).toMatchObject({ styles: ['style.folk'] });
    expect(pieceInfo({ chart, styles: ['folk'] }).styles).toEqual([]);
  });

});
