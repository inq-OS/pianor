// Covers ft_1_83.AC4: the rounds of a band's tune follow each other without a gap, and no note is lost where they meet.
import { describe, expect, it } from 'vitest';
import type { PieceResult } from '../../src/core/judge';
import { BandRounds, lapsFrom } from '../../src/game/adventure/bandRounds';
import type { TimedNoteEvent } from '../../src/io/mock/performance';
import { ScriptedKeyboard } from '../../src/io/mock/ScriptedKeyboard';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const parts = listBandTunes(BAND_DIR).flatMap((tune) => checkBandTune(BAND_DIR, tune, levels).pieces.filter((p) => /-(tune|second)$/.test(p.meta.id)).map((p) => [p.meta.id, p.chart] as const));
/** A frame, and how far the keys may run behind the clock. */
const FRAME_MS = 16, KEYS_BEHIND_MS = 76;

/** Both rounds played `earlyMs` before the beat, each key held until `overMs` after the next one is down. */
function play(chart: (typeof parts)[number][1], percent: number, earlyMs: number, overMs: number): PieceResult[] {
  const laps = lapsFrom(chart, percent, 2, 0), results: PieceResult[] = [];
  // a note tied on to is held, not struck
  const struck = chart.notes.filter((n) => !chart.notes.some((b) => b.tieNext && b.midi === n.midi && b.tick + b.dur === n.tick));
  const presses = laps.flatMap((lap) => struck.map(({ tick, midi }) => ({ at: lap.timeOfTick(tick)! - earlyMs, midi })));
  const key = (kind: 'on' | 'off', midi: number, atMs: number): TimedNoteEvent => ({ kind, midi, velocity: kind === 'on' ? 70 : 0, atMs });
  const events = presses.flatMap(({ at, midi }, i) => {
    const next = presses[i + 1];
    // a key struck again has to come up first
    return [key('on', midi, at), key('off', midi, next ? next.at + (next.midi === midi ? -20 : overMs) : at + 300)];
  }).sort((a, b) => a.atMs - b.atMs);
  const keyboard = new ScriptedKeyboard(events);
  const rounds = new BandRounds(chart, keyboard, laps, 'band', { changed: () => undefined, events: () => undefined, over: (round, result) => { results[round] = result; } });
  let sent = 0;
  for (let now = 0; now < laps[1]!.endMs! + 2000; now += FRAME_MS) {
    while (sent < events.length && events[sent]!.atMs <= now) { keyboard.step(); sent += 1; }
    rounds.advance(now - KEYS_BEHIND_MS);
  }
  rounds.stop();
  return results;
}

describe('the rounds of the band (ft_1_83)', () => {
  it('the second round begins on the beat the first one ends on, with no count between', () => {
    const [first, second] = lapsFrom(parts[0]![1], 75, 2, 1000);
    expect(first!.songStartMs!).toBeGreaterThan(1000);
    expect(second!.songStartMs!).toBeCloseTo(first!.endMs!, 3);
    expect(second!.countIn(second!.songStartMs! - 1)).toBeNull();
  });

  it.each(parts)('ft_1_83.AC4 %s played joined, the last key of a round held into the next, loses no note', (_, chart) => {
    for (const percent of [50, 100]) {
      for (const early of [0, 40]) {
        const results = play(chart, percent, early, 40);
        expect(results.map((r) => `${r.firstTryCorrect}/${r.notes}`), `${percent}% ${early} ms early`).toEqual([`${results[0]!.notes}/${results[0]!.notes}`, `${results[0]!.notes}/${results[0]!.notes}`]);
      }
    }
  });
});
