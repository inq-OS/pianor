// Covers ft_1_83.AC4: an evening is asked, waits for its day and for the student, and played it leaves a host who would ask again.
import { describe, expect, it } from 'vitest';
import type { WorldState } from '../island/worldState';
import { worldDocument } from '../save/documents';
import { EVENING_RULES, agreeEvening, eveningStage, heldTogether, pageNeeds, pageRead, hostsWon, jobBeside, playedEvening, togetherMark } from './evening';
import { joinBand } from './persuade';

const joined = joinBand({ flags: [], items: [], met: {}, teacherVisits: [] }, 'fisherman', 'second', '2000-02-26');
const agreed = agreeEvening(joined, 'fisherman', '2000-02-27');
const round = (right: number) => ({ right, of: 20 });
const well = Array.from({ length: EVENING_RULES.rounds }, () => round(20));

describe('an evening the band plays', () => {
  it('ft_1_83.AC4 only a musician of the band asks, and the day agreed is some days on, over a month end too', () => {
    const alone: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
    expect(eveningStage(alone, 'fisherman', '2000-02-27')).toBeNull();
    expect(eveningStage(joined, 'fisherman', '2000-02-27')).toBe('asks');
    expect(agreed.band?.evenings).toEqual({ fisherman: { on: '2000-03-01' } });
    // said yes twice, the day stays
    expect(agreeEvening(agreed, 'fisherman', '2000-02-28')).toBe(agreed);
  });

  it('ft_1_83.AC4 it waits for its day, and for a student who comes later, as long as it takes', () => {
    expect(['2000-02-28', '2000-03-01', '2000-03-02', '2000-12-31'].map((day) => eveningStage(agreed, 'fisherman', day))).toEqual(['nears', 'tonight', 'kept', 'kept']);
  });

  it('ft_1_83.AC4 played to the end it leaves a host who would ask again; left, or fallen apart, it stays to be played', () => {
    expect(playedEvening(agreed, 'fisherman', '2000-02-28', well)).toBe(agreed);
    expect(playedEvening(agreed, 'fisherman', '2000-03-01', well.slice(1))).toBe(agreed);
    expect(playedEvening(agreed, 'fisherman', '2000-03-01', well.map(() => round(5)))).toBe(agreed);
    expect(hostsWon(agreed, '2000-03-05')).toEqual([]);
    const played = playedEvening(agreed, 'fisherman', '2000-03-04', well);
    expect(played.band?.evenings).toEqual({ fisherman: { on: '2000-03-01', playedOn: '2000-03-04' } });
    expect(hostsWon(played, '2000-03-04')).toEqual([]);
    expect(hostsWon(played, '2000-03-05')).toEqual(['fisherman']);
    expect(eveningStage(played, 'fisherman', '2000-03-05')).toBeNull();
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: worldDocument.schemaVersion, ...played }))).toEqual(played);
  });

  it('ft_1_83.AC4 the band holds together by the notes of all its rounds, a weak first one made good by the next', () => {
    expect(heldTogether([round(6), round(18)])).toBe(true);
    expect(heldTogether([round(6), round(17)])).toBe(false);
  });

  it('ft_1_83.AC4 the count after a tune has a tick only when it held together, else it says how many notes would have done', () => {
    expect(togetherMark([round(6), round(18)])).toBe('↻2 ✓ 24/40');
    expect(togetherMark([round(6), round(17)])).toBe('↻2 23/40 ≥24');
  });

  it('ft_1_83.AC1 a page read at sight counts from six notes of ten right on time', () => {
    expect([1, 10, 13].map(pageNeeds)).toEqual([1, 6, 8]);
    expect(pageRead({ rightOnTime: 6, notes: 10 })).toBe(true);
    expect(pageRead({ rightOnTime: 5, notes: 10 })).toBe(false);
    expect(pageRead({ rightOnTime: 0, notes: 0 })).toBe(false);
  });

  it('ft_1_83.AC2 the musician takes the tune beside the student, and another job when the tune is the student\'s', () => {
    expect(jobBeside(['tune', 'second'], 'second')).toBe('tune');
    expect(jobBeside(['tune', 'second'], 'tune')).toBe('second');
    expect(jobBeside(['bass'], 'bass')).toBeNull();
  });
});
