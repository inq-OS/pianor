import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { mulberry32 } from '../random';
import type { BandState } from '../island/worldState';
import { MEETING_RULES, meetingPlan, meetingSeats, meetingTune, nextMeetingTune, type MeetingBook, type MeetingPart, type MeetingTune } from './meeting';
import type { Job } from './tune';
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

  it('ft_1_82.AC21 the tune goes to whoever leaves the others work, whatever the room says', () => {
    const singer: Member = { character: 'singer', jobs: ['tune'], job: 'tune' };
    expect(meetingSeats([singer, fisherman], { tune: 'fisherman' })).toEqual({ tune: 'singer', second: 'fisherman' });
  });

  it('ft_1_82.AC21 as many play as can, whatever order they came in', () => {
    const any: Member = { character: 'any', jobs: ['second', 'chords'] }, only: Member = { character: 'only', jobs: ['second'] };
    expect(meetingSeats([fisherman, any, only])).toEqual({ tune: 'fisherman', chords: 'any', second: 'only' });
    // but nobody is taken off the job the student gave it for that
    expect(meetingSeats([fisherman, any, only], { second: 'any' })).toEqual({ tune: 'fisherman', second: 'any' });
  });

  it('ft_1_82.AC21 the tunes take turns', () => {
    const heard: string[] = [], rng = mulberry32(3);
    for (let i = 0; i < 9; i++) heard.push(nextMeetingTune(['a', 'b', 'c'], heard, rng)!);
    for (const i of [0, 3, 6]) expect(new Set(heard.slice(i, i + 3)).size).toBe(3);
    expect(nextMeetingTune([], heard, rng)).toBeNull();
  });
});

describe('what the musicians who meet play (ft_1_82 rule 17)', () => {
  const book = {
    musicians: new Map([['fisherman', { jobs: fisherman.jobs, tune: 'haul' }], ['accordionist', { jobs: accordionist.jobs, tune: 'waltz' }], ['bassist', { jobs: bassist.jobs, tune: 'jig' }]]),
    tunes: ['haul', 'waltz', 'jig', 'carol'], learned: () => false,
  };
  const won = (job: Job) => ({ joinedOn: '2000-01-02', job }), both = { fisherman: won('tune'), accordionist: won('chords') };
  const all = ['fisherman', 'accordionist', 'bassist', 'oak'];
  /** Every tune they come to play, one after another. */
  const tunesOf = (band: BandState, more: Partial<MeetingBook> = {}) => {
    const heard: string[] = [];
    for (let i = 0; i < 8; i++) heard.push(meetingPlan({ band }, all, { ...book, ...more }, heard, mulberry32(i))!.tune);
    return new Set(heard);
  };

  it('ft_1_82.AC21 only those the student has won play, and only where two of them stand', () => {
    const plan = (musicians: BandState['musicians'], present = all) => meetingPlan({ band: { musicians } }, present, book, [], mulberry32(1));
    expect(plan(both)?.seats).toEqual({ tune: 'fisherman', chords: 'accordionist' });
    // the accordionist asks, but was not won yet
    expect(plan({ fisherman: won('tune'), accordionist: { rounds: 3, provenOn: '2000-01-02' } })).toBeNull();
    expect(plan(both, ['fisherman', 'bassist', 'oak'])).toBeNull();
    expect(meetingPlan({}, all, book, [], mulberry32(1))).toBeNull();
  });

  it('ft_1_82.AC21 they play what they were won with, the tune set in the room, and those the student has learned a part of', () => {
    expect(tunesOf({ musicians: both })).toEqual(new Set(['haul', 'waltz']));
    expect(tunesOf({ musicians: both, room: { tune: 'jig', seats: {} } })).toEqual(new Set(['haul', 'waltz', 'jig']));
    expect(tunesOf({ musicians: both }, { learned: (part) => part === 'carol-second-full' })).toEqual(new Set(['haul', 'waltz', 'carol']));
  });

  it('ft_1_82.AC21 the rounds set in the room go with the musician, also on another job, and never with the student\'s', () => {
    const room = { tune: 'haul', seats: { tune: 'student', second: 'fisherman', chords: 'accordionist' }, rests: { tune: [2], second: [0], chords: [1] } };
    expect(meetingPlan({ band: { musicians: both, room } }, all, book, [], mulberry32(1))).toMatchObject({ seats: { tune: 'fisherman', chords: 'accordionist' }, rests: { fisherman: [0], accordionist: [1] } });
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

  const names = ({ stretches }: MeetingTune) => stretches.map((s) => s.plays.map((p) => p.character).join());

  it('ft_1_82.AC21 the rounds the student set in the room are kept, but for one in which nobody would play', () => {
    expect(names(meetingTune('x', [{ ...tune, rests: [0, 1] }, { ...chords, rests: [1] }]))).toEqual(['accordionist', 'accordionist', 'fisherman,accordionist', 'fisherman,accordionist']);
  });

  it('ft_1_82.AC21 rounds in which only one of them would ever play, or nobody, are no meeting: they play as if none were set', () => {
    const plain = names(meetingTune('x', [tune, chords]));
    expect(names(meetingTune('x', [{ ...tune, rests: [0, 1, 2] }, { ...chords, rests: [0, 1, 2] }]))).toEqual(plain);
    expect(names(meetingTune('x', [tune, { ...chords, rests: [0, 1, 2] }]))).toEqual(plain);
    // nor a tune without the tune
    const second: MeetingPart = { ...tune, job: 'second', character: 'scholar', instrument: 'clarinet' };
    expect(names(meetingTune('x', [{ ...tune, rests: [0, 1, 2] }, chords, second]))[0]).toBe('fisherman');
  });

  it('ft_1_82.AC29 by the fire the same notes are played quicker', () => {
    const usual = meetingTune('x', [tune, chords]), quick = meetingTune('x', [tune, chords], { level: 0.7, quick: 1.25 });
    const lasts = ({ stretches }: MeetingTune) => stretches.reduce((sum, s) => sum + s.seconds, 0) / stretches.length;
    expect(lasts(usual) / lasts(quick)).toBeCloseTo(1.25, 5);
    const midis = ({ stretches }: MeetingTune) => stretches[0]!.plays[0]!.notes.map((n) => n.midi);
    expect(midis(quick)).toEqual(midis(usual));
  });

  it('ft_1_82.AC21 a long tune goes round twice, or all three rounds the student set, and they play softer than in the room', () => {
    const slow = (part: MeetingPart): MeetingPart => ({ ...part, chart: { ...part.chart, tempoMap: [{ tick: 0, bpm: 24 }] } });
    expect(meetingTune('x', [slow(tune), slow(chords)]).stretches).toHaveLength(4);
    expect(names(meetingTune('x', [slow(tune), { ...slow(chords), rests: [0, 1] }])).at(-1)).toBe('fisherman,accordionist');
    expect(Math.max(...meetingTune('x', [tune, chords]).stretches.flatMap((s) => s.plays.flatMap((p) => p.notes.map((n) => n.level))))).toBeLessThanOrEqual(MEETING_RULES.level);
  });
});
