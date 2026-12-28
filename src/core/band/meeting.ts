/**
 * What the musicians a student has won play when two or more of them stand together in a scene (ft_1_82 rule 17): one of the
 * band's tunes, to its beat. Who does which job, which tune, and the tune cut into stretches, so that who walks off is missed at
 * the next one. Pure; the parts and how each plays them are the band's own (`playing.ts`).
 */
import { tickToMs, MS_PER_SECOND, type Chart } from '../chart';
import type { CharacterId } from '../contracts';
import type { WorldState } from '../island/worldState';
import { Random } from '../random';
import type { Rng } from '../sound/music';
import type { Habit } from '../voices';
import type { VoiceInstrument, VoiceNote } from '../sound/sceneVoices';
import { moveOf, playedPart, type Touch } from './playing.ts';
import { dressStretch, chordsOf, type StretchPlay } from './meetingHabits.ts';
import { bandMembers, type Musician } from './persuade.ts';
import { ROUNDS } from './rounds.ts';
import { jobAt, type Member, type Seats } from './seats.ts';
import { JOBS, PARTS, partPieceId, type Job } from './tune.ts';

/** `AX-3 provisional:` so many make a band, the bars of a stretch, the seconds after which no further round is begun, and how loud they play beside their parts in the student's room: it is still the quiet music. */
export const MEETING_RULES = { least: 2, stretchBars: 4, longest: 75, level: 0.7 } as const;

/**
 * The job of each of `members`, those of the band who stand here: the one the student gave it in the room (`kept`), else the one it
 * joined with, else the next one free. Somebody always has the tune, whoever leaves work for most of the others; who finds no job listens. Null where no two of them have one.
 */
export function meetingSeats(members: readonly Member[], kept: Seats = {}): Seats | null {
  const led = members.filter((m) => m.jobs.includes('tune')), rank = (m: Member) => (jobAt(kept, m.character) === 'tune' ? 0 : m.job === 'tune' ? 1 : 2);
  const tried = [...led].sort((a, b) => rank(a) - rank(b)).map((leader) => seatedUnder(leader, members, kept));
  const most = Math.max(0, ...tried.map((seats) => Object.keys(seats).length));
  return most >= MEETING_RULES.least ? tried.find((seats) => Object.keys(seats).length === most)! : null;
}

function seatedUnder(leader: Member, members: readonly Member[], kept: Seats): Seats {
  const seats: Partial<Record<Job, CharacterId>> = { tune: leader.character }, others = members.filter((m) => m !== leader);
  const sit = (m: Member, job: Job | null | undefined) => {
    if (job != null && seats[job] === undefined && m.jobs.includes(job) && jobAt(seats, m.character) === null) seats[job] = m.character;
  };
  for (const m of others) sit(m, jobAt(kept, m.character));
  for (const m of others) sit(m, m.job);
  return fullest(seats, others.filter((m) => jobAt(seats, m.character) === null));
}

/** `seats` with the jobs still free given to as many of `waiting` as there can be, whoever came first before the others. */
function fullest(seats: Seats, [next, ...rest]: readonly Member[]): Seats {
  if (!next) return seats;
  const ways = [...JOBS.filter((job) => seats[job] === undefined && next.jobs.includes(job)).map((job) => fullest({ ...seats, [job]: next.character }, rest)), fullest(seats, rest)];
  return ways.reduce((best, way) => (Object.keys(way).length > Object.keys(best).length ? way : best));
}

/** The next of `tunes`, one not heard or heard longest ago; null when there is none. `heard` are the ids played already, oldest first. */
export function nextMeetingTune(tunes: readonly string[], heard: readonly string[], rng: Rng): string | null {
  const ages = tunes.map((id) => heard.lastIndexOf(id)), oldest = Math.min(...ages), left = tunes.filter((_, i) => ages[i] === oldest);
  return left[Math.floor(rng() * left.length)] ?? null;
}

/** What there is to play and who may: the band's tunes, the musicians there are, and whether the student has learned a part. */
export interface MeetingBook {
  readonly musicians: ReadonlyMap<CharacterId, Pick<Musician, 'jobs' | 'tune'>>;
  readonly tunes: readonly string[];
  readonly learned: (part: string) => boolean;
}

/** What they play, who does which job, and the rounds in which each rests. */
export interface MeetingPlan {
  readonly tune: string;
  readonly seats: Seats;
  readonly rests: Readonly<Record<CharacterId, readonly number[]>>;
}

/**
 * What the musicians of the student's band among those `present` play together; null with fewer than two, and nobody plays who was
 * not won (d380). A tune one of them was won with, the one set in the room, or one the student has learned a part of; the rounds the student set in the room go with the musician, whatever its job is here.
 */
export function meetingPlan(world: Pick<WorldState, 'band'>, present: readonly CharacterId[], { musicians, tunes, learned }: MeetingBook, heard: readonly string[], rng: Rng): MeetingPlan | null {
  const members = bandMembers(world).flatMap(({ character, job }) => {
    const musician = musicians.get(character);
    return musician && present.includes(character) ? [{ character, jobs: musician.jobs, job }] : [];
  });
  const { room } = world.band ?? {}, kept = room?.seats ?? {}, seats = meetingSeats(members, kept);
  if (!seats) return null;
  const playing = Object.values(seats), own = new Set([...playing.map((id) => musicians.get(id)?.tune), room?.tune]);
  const tune = nextMeetingTune(tunes.filter((id) => own.has(id) || PARTS.some((part) => learned(partPieceId(id, part)))), heard, rng);
  if (tune === null) return null;
  return { tune, seats, rests: Object.fromEntries(playing.map((id) => { const job = jobAt(kept, id); return [id, (job && room?.rests?.[job]) ?? []]; })) };
}

/** What one of them plays: its job's part, on its instrument, by its nature, and the rounds in which it rests. */
export interface MeetingPart {
  readonly job: Job;
  readonly character: CharacterId;
  readonly instrument: VoiceInstrument;
  readonly chart: Chart;
  readonly touch?: Touch | undefined;
  readonly rests?: readonly number[] | undefined;
  /** What its player does round a tune (ft_1_82 rule 20). */
  readonly habits?: readonly Habit[] | undefined;
  /** The half steps, whole octaves, the part is moved by; what suits the instrument when absent. */
  readonly move?: number | undefined;
  /** As loud as this job is; as its own when absent. */
  readonly loudAs?: Job | undefined;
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
  /** Who has the tune: without them it ends. */
  readonly leads: CharacterId;
  /** Everybody who has a part in it. */
  readonly who: readonly CharacterId[];
  readonly stretches: readonly Stretch[];
  /** How many such tunes they play before a quiet one has its turn; one when absent. */
  readonly row?: number;
  /** Seconds between two of them; a few when absent. */
  readonly rest?: number;
  /** A tune of whoever leads, known by its id in the tunebook, and not one of the band's; then one may play alone. */
  readonly own?: boolean;
  /** Its id is what it is known by among the tunes heard in a scene, as of a tune sent (ft_1_95). */
  readonly named?: boolean;
}

/**
 * The tune `id` as its musicians play it: each in the rounds the student left it in the room, or, where none were set or too few
 * would play in them, one begins and the others join in the second time round, each with its habits (`meetingHabits.ts`). A fair has them louder, and more of them in a `row`; by the fire they are
 * `quick` times as fast.
 */
export function meetingTune(id: string, asWritten: readonly MeetingPart[], { level, row, quick = 1 }: { readonly level: number; readonly row?: number; readonly quick?: number } = MEETING_RULES): MeetingTune {
  const parts = quick === 1 ? asWritten : asWritten.map((p) => ({ ...p, chart: { ...p.chart, tempoMap: p.chart.tempoMap.map((t) => ({ ...t, bpm: t.bpm * quick })) } }));
  const every = Array.from({ length: ROUNDS }, (_, r) => r);
  const heard = parts.filter(({ rests }) => every.some((r) => !rests?.includes(r)));
  const set = parts.some(({ rests }) => (rests?.length ?? 0) > 0) && heard.length >= MEETING_RULES.least && heard.some(({ job }) => job === 'tune');
  const plays = ({ job, rests }: MeetingPart, r: number) => (set ? !rests?.includes(r) : job === 'tune' || r > 0);
  // the student's own three are kept, however long the tune
  const rounds = set ? ROUNDS : roundsFor(parts[0]!.chart);
  const lead = parts.find((p) => p.job === 'tune')!;
  // a round in which only the student would play is not waited through; a rest inside one is
  const all = stretchesOf(id, every.slice(0, rounds).map((r) => parts.filter((part) => plays(part, r))), parts, level).filter((stretches) => stretches.some((s) => s.plays.length > 0));
  return { ...(row === undefined ? {} : { row }), id, leads: lead.character, who: parts.map((p) => p.character), stretches: all.flat() };
}

/** How many times a tune goes round: twice at least, and none more is begun once it has lasted long enough. */
export function roundsFor(chart: Chart): number {
  const cuts = cutsOf(chart);
  return Math.min(ROUNDS, Math.max(2, Math.ceil(MEETING_RULES.longest / (cuts.at(-1)! - cuts[0]!))));
}

/** The seconds at which a tune is cut into its stretches, its beginning and its end with them; a bar left over at the end belongs to the stretch before it. */
function cutsOf({ bars, tempoMap, ppq }: Chart): number[] {
  const seconds = (tick: number) => tickToMs(tempoMap, tick, ppq) / MS_PER_SECOND;
  return [...bars.filter((_, i) => i % MEETING_RULES.stretchBars === 0 && (i === 0 || bars.length - i > 1)).map((b) => seconds(b.startTick)), seconds(bars.at(-1)!.endTick)];
}

/** The stretches of each round, played by those who have a part in it; `parts` are all of them, for the chords. */
export function stretchesOf(id: string, rounds: readonly (readonly MeetingPart[])[], parts: readonly MeetingPart[], level: number): Stretch[][] {
  const cuts = cutsOf(parts[0]!.chart), { chords, scale, pulse, downbeat } = chordsOf(parts);
  const played = new Map(parts.map((part) => [part, playedPart(part.chart, part.instrument, 100, part.move ?? moveOf(part.chart, part.instrument), part.touch, part.loudAs ?? part.job)]));
  // the student may let whoever has the tune rest at first: it is heard as written when it first comes
  const begins = rounds.findIndex((round) => round.some((p) => p.job === 'tune'));
  return rounds.map((round, r) => cuts.slice(1).map((to, i): Stretch => {
    const from = cuts[i]!;
    const here = round.flatMap((part): StretchPlay[] => {
      const { job, character, instrument, habits = [] } = part, notes = played.get(part)!;
      // a hair's breadth, as the two times are reckoned by different ways
      const own = notes.filter(({ at }) => at >= from - 0.001 && at < to - 0.001).map((n) => ({ ...n, at: Math.max(0, n.at - from), level: n.level * level }));
      return own.length > 0 ? [{ job, habits, character, instrument, notes: own }] : [];
    });
    return { seconds: to - from, plays: dressStretch(here, { first: r === begins && i === 0, again: r > Math.max(0, begins), downbeat: downbeat - from, seconds: to - from, chords: chords.map((c) => ({ ...c, from: c.from - from, to: c.to - from })), scale, pulse }, new Random(`${id} ${r} ${i}`)) };
  }));
}
