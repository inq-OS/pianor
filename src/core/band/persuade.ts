/**
 * How a character is won for the student's band (ft_1_83 rule 1): first it asks for music in its own way, then the student
 * learns its part of a tune, and once that part is played clean on a later day the character joins for good. What the world
 * keeps is what no log tells (the rounds of its own asking, the day it joined); the rest is read from the student's learning
 * and practice (d092). Pure.
 */
import { z } from 'zod';
import type { CharacterId, DayString, PieceId } from '../contracts';
import type { WorldState } from '../island/worldState';
import { SKY_PHASES, type SkyPhase } from '../sky/skyPhase';
import { VOICE_SAMPLES, type VoiceInstrument } from '../sound/sceneVoices';
import { JOBS, partPieceId, type Job } from './tune.ts';

/** What a character may ask before it shows its part, each music of another kind: a `beat` steady enough to work to; the chords kept going under its `dance`; new pages read at `sight`; a `call` found by ear; a second voice held against its tune, a `duet`; a tune played `soft`; an old one from `memory`; an `answer` made up to its question; the `form` kept while bars are traded. */
export const ASKINGS = ['beat', 'dance', 'sight', 'call', 'duet', 'soft', 'memory', 'answer', 'form'] as const;
export type Asking = (typeof ASKINGS)[number];

/** The askings played in time over the scene while the musician plays its tune, each with the job whose part the student has. */
export const UNDER_TUNE = { dance: 'chords', duet: 'second' } as const satisfies Partial<Record<Asking, Job>>;
export type UnderTune = keyof typeof UNDER_TUNE;
export const isUnderTune = (ask: string): ask is UnderTune => ask in UNDER_TUNE;

/** The askings played over the scene, after which the musician says how it went. */
export type OverScene = UnderTune | 'form';
export const isOverScene = (ask: string): ask is OverScene => ask === 'form' || isUnderTune(ask);

/** A character who can be won, and what it brings. */
export interface Musician {
  readonly character: CharacterId;
  readonly instrument: VoiceInstrument;
  /** The jobs its instrument can do, the one it does best first. */
  readonly jobs: readonly Job[];
  /** The tune whose part it shows the student. */
  readonly tune: string;
  /** What it asks before that. */
  readonly asks: Asking;
  /** Where it asks the student's band to play (`evening.ts`, `wishes.ts`); absent: it asks to none. */
  readonly evening?: EveningPlace;
}

export interface EveningPlace {
  /** The scene, and the look of the sky there, whatever the hour is. */
  readonly at: string;
  readonly hour: SkyPhase;
  /** The first time it asks for its own tune, played with it alone. */
  readonly own?: true;
}

export const musiciansSchema = z.strictObject({
  schemaVersion: z.literal(1),
  musicians: z.array(z.strictObject({
    character: z.string().min(1),
    instrument: z.enum(Object.keys(VOICE_SAMPLES) as [VoiceInstrument, ...VoiceInstrument[]]),
    jobs: z.array(z.enum(JOBS)).min(1).refine((jobs) => new Set(jobs).size === jobs.length, 'a job stands once'),
    tune: z.string().min(1),
    asks: z.enum(ASKINGS),
    evening: z.strictObject({ at: z.string().min(1), hour: z.enum(SKY_PHASES), own: z.literal(true).exactOptional() }).exactOptional(),
  })).refine((all) => new Set(all.map((m) => m.character)).size === all.length, 'a character stands once'),
});

/** The musicians of `content/band/musicians.json`, by character. */
export const parseMusicians = (json: unknown): ReadonlyMap<CharacterId, Musician> => new Map(musiciansSchema.parse(json).musicians.map((m) => [m.character, m]));

/** `AX-3 provisional:` the counted rounds of its own asking that persuade a character to show its part. */
export const PERSUADE_RULES = { rounds: 3 };

/**
 * Where the student stands with a musician: it asks for its own music (an `Asking`); it offers its `part`; one is `begun` but not learned yet; it
 * was learned today and `waits` for another day; it asks to hear it `play`ed; it was, clean, so it `joins`; it is a `member`.
 */
export const BAND_STAGES = [...ASKINGS, 'part', 'begun', 'waits', 'play', 'joins', 'member'] as const;
export type BandStage = (typeof BAND_STAGES)[number];

/** What the student has done with a piece: the day it was learned (null: not yet), the days it was played whole and clean, and the day it was last learned at (null: never). */
export interface PartPlay {
  readonly learnedOn: DayString | null;
  readonly cleanOn: readonly DayString[];
  readonly lastOn: DayString | null;
}

export interface Persuasion {
  readonly stage: BandStage;
  /** The job whose part the stage is about: the one begun, to play or played, a member's own; none while no part is begun. */
  readonly job?: Job;
}

/** The piece that is the musician's part for a job, in its plain form. */
export const musicianPart = (musician: Pick<Musician, 'tune'>, job: Job): PieceId => partPieceId(musician.tune, job);

/**
 * Where the student stands with `musician` on `day`; null while it does not think of a band yet: it has first to have taught the
 * student something of its own. `skipAsking` leaves out its own asking (the teacher's switch for those rounds is off).
 */
export function persuasion(musician: Musician, world: WorldState, day: DayString, play: (part: PieceId) => PartPlay, skipAsking = false): Persuasion | null {
  const kept = world.band?.musicians[musician.character];
  if (kept?.joinedOn !== undefined) return { stage: 'member', ...(kept.job === undefined ? {} : { job: kept.job }) };
  if ((world.met[musician.character]?.taught.length ?? 0) === 0) return null;
  if (kept?.provenOn === undefined && !skipAsking) return { stage: musician.asks };
  const learned = musician.jobs.flatMap((job) => {
    const { learnedOn, cleanOn } = play(musicianPart(musician, job));
    return learnedOn === null ? [] : [{ job, learnedOn, ready: cleanOn.some((d) => d > learnedOn) }];
  });
  const ready = learned.find((p) => p.ready);
  if (ready) return { stage: 'joins', job: ready.job };
  const rested = learned.find((p) => p.learnedOn < day);
  if (rested) return { stage: 'play', job: rested.job };
  if (learned[0]) return { stage: 'waits', job: learned[0].job };
  const begun = musician.jobs.flatMap((job) => { const { lastOn } = play(musicianPart(musician, job)); return lastOn === null ? [] : [{ job, lastOn }]; })
    .reduce<{ job: Job; lastOn: DayString } | null>((last, part) => (last === null || part.lastOn > last.lastOn ? part : last), null);
  return begun ? { stage: 'begun', job: begun.job } : { stage: 'part' };
}

type MusicianRecord = NonNullable<WorldState['band']>['musicians'][string];

const kept = (world: WorldState, id: CharacterId, change: (record: MusicianRecord) => MusicianRecord): WorldState =>
  ({ ...world, band: { ...world.band, musicians: { ...world.band?.musicians, [id]: change(world.band?.musicians[id] ?? {}) } } });

/** The counted rounds of its own asking played for `id` so far. */
export const askedRounds = (world: WorldState, id: CharacterId): number => world.band?.musicians[id]?.rounds ?? 0;

/** The world after a counted round of what `id` asks; the last of `PERSUADE_RULES.rounds` persuades it to show its part. */
export function askedRound(world: WorldState, id: CharacterId, day: DayString): WorldState {
  return kept(world, id, (record) => {
    if (record.provenOn !== undefined) return record;
    const rounds = (record.rounds ?? 0) + 1;
    return { ...record, rounds, ...(rounds >= PERSUADE_RULES.rounds ? { provenOn: day } : {}) };
  });
}

/** `id` joins the band, on the job whose part the student played; one who has joined stays as it is. */
export function joinBand(world: WorldState, id: CharacterId, job: Job, day: DayString): WorldState {
  return world.band?.musicians[id]?.joinedOn === undefined ? kept(world, id, (record) => ({ ...record, joinedOn: day, job })) : world;
}

/** Who has joined, in the order they did. */
export function bandMembers(world: Pick<WorldState, 'band'>): { readonly character: CharacterId; readonly job: Job | undefined; readonly joinedOn: DayString }[] {
  return Object.entries(world.band?.musicians ?? {})
    .flatMap(([character, { joinedOn, job }]) => (joinedOn === undefined ? [] : [{ character, job, joinedOn }]))
    .sort((a, b) => a.joinedOn.localeCompare(b.joinedOn));
}
