// Covers ft_1_60.AC11, ft_1_60.AC13.
import { describe, expect, it } from 'vitest';
import { TempoMode } from '../judge/tempo';
import type { NoteEvent } from '../judge/types';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { ARTICULATION_PLAYBACK, portatoNotes } from './articulations';
import { playbackNotes } from './playback';
import { tickToMs } from './time';
import { markedTouches } from '../trainer/touch';

const META = JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chartOf = (body: string) => {
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${body}\n`, meta: META });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};

describe('portato in pieces (ft_1_60.AC11)', () => {
  it('a staccato dot under a slur is portato, every note under it to the slur\'s end; a dot alone stays a staccato', () => {
    const chart = chartOf('(.C .D .E .F) | .G A (B c) |]');
    expect([...portatoNotes(chart)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    expect(markedTouches(chart)).toEqual(['portato', 'portato', 'portato', 'portato', null, null, null, null]);
  });

  it('a portato note sounds the portato share of its length, longer than a staccato', () => {
    const chart = chartOf('(.C .D) .E F |]');
    const [c, d, e] = playbackNotes(chart);
    const quarterMs = tickToMs(chart.tempoMap, 480, chart.ppq);
    expect(c!.endMs - c!.startMs).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.portatoShare);
    expect(d!.endMs - d!.startMs).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.portatoShare);
    expect(e!.endMs - e!.startMs).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.staccatoShare);
    expect(ARTICULATION_PLAYBACK.portatoShare).toBeGreaterThan(ARTICULATION_PLAYBACK.staccatoShare);
  });

  it('in Tempo mode a portato note is held in full once held for the portato share, not for a staccato\'s', () => {
    const chart = chartOf('(.C2 .D2) | C4 |]');
    const press = (offMs: number) => {
      const transport = new Transport(chart, { countInBars: 0 });
      const mode = new TempoMode(chart, transport);
      transport.start(0);
      const ev = (kind: 'on' | 'off', timeMs: number): NoteEvent => ({ kind, midi: 60, velocity: 80, timeMs, source: 'test' });
      mode.handle(ev('on', 0));
      mode.handle(ev('off', offMs));
      return mode.getState().timings![0];
    };
    // a half note at 120 is 1000 ms; its portato sounds 750 ms
    expect(press(740)).toMatchObject({ hold: 100 });
    expect(press(490)!.hold).toBeLessThan(100);
  });

  it('ft_1_60.AC13 with a touch asked over the piece, playback sounds every note with it: portato, staccato, legato', () => {
    const chart = chartOf('C D .E F |]');
    const quarterMs = tickToMs(chart.tempoMap, 480, chart.ppq);
    const lengths = (touch: 'portato' | 'staccato' | 'legato') => playbackNotes(chart, { touch }).map((n) => n.endMs - n.startMs);
    for (const l of lengths('portato')) expect(l).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.portatoShare);
    for (const l of lengths('staccato')) expect(l).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.staccatoShare);
    for (const l of lengths('legato')) expect(l).toBeCloseTo(quarterMs);
  });
});
