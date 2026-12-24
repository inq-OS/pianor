import { describe, expect, it } from 'vitest';
import type { Chart } from '../core/chart';
import { pieceNames } from './pieceNames';
import { pieceChoices } from './teacher/phoneLessons';

const LONG = 'A Very Long Song Name '.repeat(6).trim();
const piece = (id: string, title: string, bars: number) => ({ chart: { id, title, bars: Array.from({ length: bars }, () => ({})), notes: [], tempoMap: [], meterMap: [{ tick: 0, num: 4, den: 4 }] } as unknown as Chart });
const pieces = [piece('a', LONG, 8), piece('b', LONG, 16), piece('c', 'Hill', 8)];
const catalogue = { list: () => pieces, find: (id: string) => pieces.find((p) => p.chart.id === id) };

describe('the names of pieces in a list', () => {
  it('ft_1_80.AC12 a name cut to its room keeps what tells it from its twin, also on the phone\'s 80 letters', () => {
    const names = pieceNames(catalogue);
    expect(names.fit('b', 20, (text) => text.length)).toMatch(/^A Very.*… 16 bars$/);
    expect(names.fit('b', 7, (text) => text.length)).toBe('16 bars');
    expect(names.whole('c')).toBe('Hill');
    expect(names.whole('gone')).toBe('gone');
    const phone = pieceChoices(catalogue);
    expect(phone.every((p) => p.title.length <= 80)).toBe(true);
    expect(phone.map((p) => p.title.slice(-7).trim())).toEqual(['8 bars', '16 bars', 'Hill']);
  });
});
