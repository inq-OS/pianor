// Covers core_11.AC6: whatever is played, at any speed and with any pause, the save it makes opens again as it was.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import progressionJson from '../../content/curriculum/progression.json';
import { TempoMode, WaitMode, type JudgeEvent, type PlayMode, type WrongNoteJudged } from '../../src/core/judge';
import { stoppedBarPlay } from '../../src/core/learn/run';
import { ProfileRepository, appendBarPlays, barPlaysFromEvents, parseProgressionConfig, recordAttempt, type ProfileData } from '../../src/core/progression';
import type { DroppedEntry } from '../../src/core/save/documents';
import { Transport } from '../../src/core/transport';
import { MemoryStore } from '../../src/io/storage/MemoryStore';
import { chartWith } from '../helpers/charts';

const config = parseProgressionConfig(progressionJson);
const dayOf = (iso: string) => iso.slice(0, 10);
const HOUR = 3_600_000;

/** Two bars of both hands, with a chord and a tie over the bar line. */
const chart = chartWith([
  { tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 480, dur: 240, midi: 62 }, { tick: 720, dur: 240, midi: 64 },
  { tick: 960, dur: 960, midi: 65 }, { tick: 960, dur: 960, midi: 53, track: 'lh' }, { tick: 960, dur: 960, midi: 55, track: 'lh' },
  { tick: 1920, dur: 960, midi: 67 }, { tick: 2880, dur: 960, midi: 69 }, { tick: 2880, dur: 960, midi: 41, track: 'lh' },
]);
const notes = [...chart.notes].sort((a, b) => a.tick - b.tick);

/** One key: how long after the last one, and whether another key is struck before the right one. */
const press = fc.record({
  gapMs: fc.oneof({ weight: 6, arbitrary: fc.double({ min: 0, max: 3000, noNaN: true }) }, { weight: 1, arbitrary: fc.double({ min: 0, max: 72 * HOUR, noNaN: true }) }),
  stray: fc.option(fc.integer({ min: 36, max: 96 }), { freq: 4 }),
});
const play = fc.record({
  mode: fc.constantFrom('wait' as const, 'tempo' as const),
  // the screen's own range; a ramp in BPM and an errand's start give any fraction in it
  tempoPercent: fc.double({ min: 10, max: 200, noNaN: true }),
  presses: fc.array(press, { minLength: notes.length, maxLength: notes.length }),
});

function judged({ mode: kind, tempoPercent, presses }: { mode: 'wait' | 'tempo'; tempoPercent: number; presses: readonly { gapMs: number; stray: number | null }[] }): JudgeEvent[] {
  const transport = kind === 'tempo' ? new Transport(chart, { tempoPercent, countInBars: 0 }) : null;
  transport?.start(0);
  const mode: PlayMode = transport ? new TempoMode(chart, transport) : new WaitMode(chart);
  const events: JudgeEvent[] = [];
  let timeMs = 0;
  presses.forEach(({ gapMs, stray }, i) => {
    timeMs += gapMs;
    events.push(...(mode.advance?.(timeMs) ?? []));
    for (const midi of [...(stray === null ? [] : [stray]), notes[i]!.midi]) {
      events.push(...mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'synthetic' }), ...mode.handle({ kind: 'off', midi, velocity: 0, timeMs, source: 'synthetic' }));
    }
  });
  events.push(...(mode.advance?.(timeMs + 10 * HOUR) ?? []));
  return events;
}

/** The profile less the count of short holds of a whole play, which is not kept: each note's own hold is (`noteTimings`). */
const asKept = (profile: ProfileData): ProfileData => JSON.parse(JSON.stringify(profile, (key, value: unknown) => (key === 'holds' ? undefined : value))) as ProfileData;

describe('core_11.AC6 any play makes a save that opens again', () => {
  it('core_11.AC6 the bars and attempts of random plays, at any fraction of a tempo and with pauses of days, come back as they were (property)', async () => {
    await fc.assert(fc.asyncProperty(fc.array(play, { minLength: 1, maxLength: 3 }), async (plays) => {
      const dropped: DroppedEntry[] = [];
      const repository = new ProfileRepository(new MemoryStore(), config, { now: () => new Date(Date.UTC(1998, 10, 17, 10)), idFactory: () => 'id-1', onDropped: (_, d) => dropped.push(...d) });
      let profile: ProfileData = await repository.createProfile('Mia');
      plays.forEach((p, i) => {
        const at = new Date(Date.UTC(1998, 10, 17, 10, i));
        const info = { at: at.toISOString(), pieceId: chart.id, mode: p.mode, tempoPercent: p.tempoPercent, section: null };
        const events = judged(p);
        const bars = barPlaysFromEvents(events, chart, info);
        const wrong = events.findIndex((e) => e.type === 'NoteJudged' && e.verdict === 'wrong');
        // a learning run ends at its first wrong key and keeps the bar it stopped in
        const stopped = wrong < 0 ? null : stoppedBarPlay(chart, events.slice(0, wrong + 1), events[wrong] as WrongNoteJudged, info);
        profile = { ...profile, practice: appendBarPlays(profile.practice, stopped ? [...bars, stopped] : bars, dayOf) };
        const end = events.find((e) => e.type === 'PieceCompleted');
        if (end?.type === 'PieceCompleted') profile = recordAttempt(profile, end.result, config, at, { mode: p.mode, tempoPercent: p.tempoPercent }).profile;
      });
      expect(profile.practice.bars.length).toBeGreaterThan(0);
      await repository.save(profile);
      const loaded = await repository.load(profile.id);
      expect(dropped).toEqual([]);
      expect(loaded.ok && loaded.profile).toEqual(asKept(profile));
    }), { numRuns: 60 });
  });
});
