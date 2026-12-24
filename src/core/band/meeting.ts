/**
 * What the musicians a student has won play when two or more of them stand together in a scene (ft_1_82 rule 17): one of the
 * band's tunes, to its beat. Who does which job, which tune, and the tune cut into stretches, so that who walks off is missed at
 * the next one. Pure; the parts and how each plays them are the band's own (`playing.ts`).
 */
import { tickToMs, MS_PER_SECOND, type Chart } from '../chart';
import type { CharacterId } from '../contracts';
import type { Rng } from '../sound/music';
import type { VoiceInstrument, VoiceNote } from '../sound/sceneVoices';
import { moveOf, playedPart, type Touch } from './playing.ts';
import { restsIn, ROUNDS, type Rests } from './rounds.ts';
import { jobAt, type Member, type Seats } from './seats.ts';
import { JOBS, type Job } from './tune.ts';

/** `AX-3 provisional:` so many make a band, the bars of a stretch, the seconds after which no further round is begun, and how loud they play beside their parts in the student's room: it is still the quiet music. */
export const MEETING_RULES = { least: 2, stretchBars: 4, longest: 75, level: 0.7 } as const;

/**
 * The job of each of `members`, those of the band who stand here: the one the student gave it in the room (`kept`), else the one it
 * joined with, else the next one free. Somebody always has the tune; who finds no job listens. Null where no two of them have one.
 */
export function meetingSeats(members: readonly Member[], kept: Seats = {}): Seats | null {
  const inRoom = (m: Member) => jobAt(kept, m.character), can = (job: Job) => members.filter((m) => m.jobs.includes(job));
  const leads = can('tune'), leader = leads.find((m) => inRoom(m) === 'tune') ?? leads.find((m) => m.job === 'tune') ?? leads[0];
  if (!leader) return null;
  const seats: Partial<Record<Job, CharacterId>> = { tune: leader.character };
  const others = members.filter((m) => m !== leader), sit = (m: Member, job: Job | null | undefined) => {
    if (job != null && seats[job] === undefined && m.jobs.includes(job) && jobAt(seats, m.character) === null) seats[job] = m.character;
  };
  for (const m of others) sit(m, inRoom(m));
  for (const m of others) sit(m, m.job);
  for (const m of others) for (const job of JOBS) sit(m, job);
  return Object.keys(seats).length >= MEETING_RULES.least ? seats : null;
}

/** The next of `tunes`, one not heard or heard longest ago; null when there is none. `heard` are the ids played already, oldest first. */
export function nextMeetingTune(tunes: readonly string[], heard: readonly string[], rng: Rng): string | null {
  const ages = tunes.map((id) => heard.lastIndexOf(id)), oldest = Math.min(...ages), left = tunes.filter((_, i) => ages[i] === oldest);
  return left[Math.floor(rng() * left.length)] ?? null;
}

/** What one of them plays: its job's part, on its instrument, by its nature. */
export interface MeetingPart {
  readonly job: Job;
  readonly character: CharacterId;
  readonly instrument: VoiceInstrument;
  readonly chart: Chart;
  readonly touch?: Touch | undefined;
}

/** What a tune the band played is known by among the tunes heard in a scene, before its id. */
export const BAND_TUNE = 'band:';

/** Some bars of the tune: how long they last, and what each plays in them, in seconds from their beginning. */
export interface Stretch {
  readonly seconds: number;
  readonly plays: readonly { readonly character: CharacterId; readonly instrument: VoiceInstrument; readonly notes: readonly VoiceNote[] }[];
}

export interface MeetingTune {
  readonly id: string;
  /** Everybody who has a part in it. */
  readonly who: readonly CharacterId[];
  readonly stretches: readonly Stretch[];
}

/** Without rounds of the student's own one begins the tune, and the others join in the second time round. */
const joinIn = (job: Job, round: number): boolean => job === 'tune' || round > 0;

/** The tune `id` as its musicians play it, going round as the student set it in the room (`rests`), or else each joining the one who begins. */
export function meetingTune(id: string, parts: readonly MeetingPart[], rests: Rests = {}): MeetingTune {
  const { bars, tempoMap, ppq } = parts[0]!.chart, set = parts.some(({ job }) => (rests[job]?.length ?? 0) > 0);
  const seconds = (tick: number) => tickToMs(tempoMap, tick, ppq) / MS_PER_SECOND;
  const { stretchBars, longest, level } = MEETING_RULES;
  // a bar left over at the end belongs to the stretch before it
  const cuts = [...bars.filter((_, i) => i % stretchBars === 0 && (i === 0 || bars.length - i > 1)).map((b) => seconds(b.startTick)), seconds(bars.at(-1)!.endTick)], round = cuts.at(-1)! - cuts[0]!;
  const played = parts.map((part) => ({ part, notes: playedPart(part.chart, part.instrument, 100, moveOf(part.chart, part.instrument), part.touch) }));
  const rounds = Math.min(ROUNDS, Math.max(2, Math.ceil(longest / round)));
  const all = Array.from({ length: rounds }, (_, r) => cuts.slice(1).map((to, i): Stretch => {
    const from = cuts[i]!;
    const plays = played.filter(({ part: { job } }) => (set ? !restsIn(rests, job, r) : joinIn(job, r))).flatMap(({ part: { character, instrument }, notes }) => {
      // a hair's breadth, as the two times are reckoned by different ways
      const here = notes.filter(({ at }) => at >= from - 0.001 && at < to - 0.001).map((n) => ({ ...n, at: Math.max(0, n.at - from), level: n.level * level }));
      return here.length > 0 ? [{ character, instrument, notes: here }] : [];
    });
    return { seconds: to - from, plays };
  }));
  // a round in which only the student would play is not waited through; a rest inside one is
  return { id, who: parts.map((p) => p.character), stretches: all.filter((stretches) => stretches.some(({ plays }) => plays.length > 0)).flat() };
}
