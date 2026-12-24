import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { mulberry32 } from '../random';
import { MEETING_RULES, meetingSeats, meetingTune, nextMeetingTune, type MeetingPart } from './meeting';
import type { Member } from './seats';

const fisherman: Member = { character: 'fisherman', jobs: ['tune', 'second'], job: 'tune' };
const accordionist: Member = { character: 'accordionist', jobs: ['tune', 'chords', 'second'], job: 'chords' };
const bassist: Member = { character: 'bassist', jobs: ['bass'], job: 'bass' };

describe('who does which job when musicians of the band meet (ft_1_82 rule 17)', () => {
  it('ft_1_82.AC21 each has the job the student gave it, else the one it joined with; somebody always has the tune', () => {
    expect(meetingSeats([fisherman, accordionist])).toEqual({ tune: 'fisherman', chords: 'accordionist' });
    expect(meetingSeats([fisherman, accordionist], { tune: 'accordionist', second: 'fisherman', bass: 'student' })).toEqual({ tune: 'accordionist', second: 'fisherman' });
    // the student has the tune in the room and is not here: one of them takes it
    expect(meetingSeats([fisherman, accordionist], { tune: 'student', second: 'fisherman', chords: 'accordionist' })).toEqual({ tune: 'fisherman', chords: 'accordionist' });
    expect(meetingSeats([bassist, accordionist])).toEqual({ tune: 'accordionist', bass: 'bassist' });
  });

  it('ft_1_82.AC21 one alone is no band, nor are two where nobody can play the tune or both have only the same job', () => {
    expect(meetingSeats([])).toBeNull();
    expect(meetingSeats([fisherman])).toBeNull();
    expect(meetingSeats([bassist, { ...bassist, character: 'other' }])).toBeNull();
    expect(meetingSeats([{ ...fisherman, jobs: ['tune'] }, { ...fisherman, character: 'other', jobs: ['tune'] }])).toBeNull();
  });

  it('ft_1_82.AC21 the tunes take turns', () => {
    const heard: string[] = [], rng = mulberry32(3);
    for (let i = 0; i < 9; i++) heard.push(nextMeetingTune(['a', 'b', 'c'], heard, rng)!);
    for (const i of [0, 3, 6]) expect(new Set(heard.slice(i, i + 3)).size).toBe(3);
    expect(nextMeetingTune([], heard, rng)).toBeNull();
  });
});

describe('a tune of the band played in a scene (ft_1_82 rule 17)', () => {
  /** Eight bars of 4/4 at 120: a beat is half a second, a bar two. */
  const at120 = (abc: string) => ({ ...chartFromAbc(abc), tempoMap: [{ tick: 0, bpm: 120 }] });
  const tune: MeetingPart = { job: 'tune', character: 'fisherman', instrument: 'harmonica', chart: at120('C D E F | G A G E | C D E F | G4 | C D E F | G A G E | C D E F | C4 |]') };
  const chords: MeetingPart = { job: 'chords', character: 'accordionist', instrument: 'accordion', chart: at120('[CEG]4 | [CEG]4 | [CEG]4 | [CEG]4 | [CEG]4 | [CEG]4 | [CEG]4 | [CEG]4 |]') };

  it('ft_1_82.AC21 one begins and the others join in the second time round, all to one beat', () => {
    const { who, stretches } = meetingTune('x', [tune, chords]);
    expect(who).toEqual(['fisherman', 'accordionist']);
    // two stretches of four bars a round, three rounds
    expect(stretches.map((s) => s.seconds)).toEqual(Array(6).fill(8));
    expect(stretches.map((s) => s.plays.map((p) => p.character).join())).toEqual(['fisherman', 'fisherman', ...Array(4).fill('fisherman,accordionist')]);
    const [melody, under] = stretches[2]!.plays;
    expect(melody!.notes.map((n) => n.at)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].map((at) => expect.closeTo(at, 5)));
    expect([...new Set(under!.notes.map((n) => Math.round(n.at * 100) / 100))]).toEqual([0, 2, 4, 6]);
    // nothing is lost between two stretches
    expect(stretches[0]!.plays[0]!.notes.length + stretches[1]!.plays[0]!.notes.length).toBe(tune.chart.notes.length);
  });

  it('ft_1_82.AC21 the rounds the student set in the room are kept, but for one in which nobody would play', () => {
    const { stretches } = meetingTune('x', [tune, chords], { tune: [0, 1], chords: [1] });
    expect(stretches.map((s) => s.plays.map((p) => p.character).join())).toEqual(['accordionist', 'accordionist', 'fisherman,accordionist', 'fisherman,accordionist']);
  });

  it('ft_1_82.AC21 a long tune goes round twice, and they play softer than in the room', () => {
    const long = { ...tune, chart: { ...tune.chart, tempoMap: [{ tick: 0, bpm: 24 }] } };
    expect(meetingTune('x', [long, { ...chords, chart: { ...chords.chart, tempoMap: [{ tick: 0, bpm: 24 }] } }]).stretches).toHaveLength(4);
    expect(Math.max(...meetingTune('x', [tune, chords]).stretches.flatMap((s) => s.plays.flatMap((p) => p.notes.map((n) => n.level))))).toBeLessThanOrEqual(MEETING_RULES.level);
  });
});
