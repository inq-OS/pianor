import { bandMembers } from '../../core/band/persuade';
import { seatsInRound, type Rests } from '../../core/band/rounds';
import { STUDENT, jobAt, seatsOf, type Member, type Seats } from '../../core/band/seats';
import { jobOf, kindIn, partPieceId, type TuneKind } from '../../core/band/tune';
import { WISH_ROUNDS, comingAlong, seatsWon, wishAhead, wishMet, wishOf, wishStage, type WishBook } from '../../core/band/wishes';
import type { CharacterId, DayString } from '../../core/contracts';
import type { Wish, WorldState } from '../../core/island/worldState';
import { pieceLearned } from '../../core/learn/route';
import { dayNumber } from '../../core/curriculum/evaluate';
import type { PlaceNow } from '../../core/sound/sceneVoices';
import { playedPart } from '../../core/band/playing';
import { hasOwnChords } from '../../core/band/ownChords';
import { partsTaken, type OwnKeys } from '../band/musiciansUnder';
import { contextOf } from '../context';
import { talkColour } from '../ui/pixel/talkArt';
import type { WishTold } from '../ui/pixel/wishArt';
import type { EveningAhead } from '../ui/sharp/wishShapes';
import { bandPace } from './bandTalk';
import type { BandInput } from './bandView';
import { MUSICIANS } from './scenesData';

/** The kind of the band's tune `id`. */
export const kindOfTune = (scene: Phaser.Scene, id: string): TuneKind | null => kindIn(contextOf(scene).pieces.find(partPieceId(id, 'tune'))?.tags);

/** The band's tunes in this build, each with its kind. */
export const bandTuneKinds = (scene: Phaser.Scene): { readonly id: string; readonly kind: TuneKind }[] => contextOf(scene).pieces.bandTunes().flatMap((id) => { const kind = kindOfTune(scene, id); return kind ? [{ id, kind }] : []; });

/** What the hosts of the band may wish for in this build, and what the player has learned of it. */
export function wishBook(scene: Phaser.Scene): WishBook {
  const { pieces, profiles } = contextOf(scene);
  return {
    musicians: [...MUSICIANS.keys()],
    tunes: bandTuneKinds(scene),
    learned: (part) => { const chart = pieces.find(part)?.chart; return chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(part), profiles.learnSettings); },
  };
}

/** The band as the student left it in their room, or as it first stands there. */
export interface RoomSet {
  readonly members: readonly Member[];
  readonly tune: string;
  readonly seats: Seats;
  readonly rests: Rests;
  readonly full: boolean;
  readonly leads: boolean;
  /** The student wants the band to go by their own chords, where it can. */
  readonly ownChords: boolean;
  /** The student plays the chords beside the tune, in their room; at an evening each has one job. */
  readonly both: boolean;
}

/** The student's chords of `tune` the band goes by: where they are wanted, given, and the student has the tune, for a second voice or a bass of theirs is read as it is written. */
export const ownKeys = (world: WorldState | null, tune: string, seats: Seats, wanted: boolean): OwnKeys | undefined =>
  (wanted && seats.tune === STUDENT && hasOwnChords(world, tune) ? world?.band?.chords?.[tune] : undefined);

export function roomSet(scene: Phaser.Scene, world: WorldState | null): RoomSet {
  const tunes = contextOf(scene).pieces.bandTunes(), room = world?.band?.room;
  const members = (world ? bandMembers(world) : []).flatMap(({ character, job }) => {
    const musician = MUSICIANS.get(character);
    return musician ? [{ character, jobs: musician.jobs, job }] : [];
  });
  return { members, tune: room && tunes.includes(room.tune) ? room.tune : (tunes[0] ?? ''), seats: seatsOf(room?.seats, members), rests: room?.rests ?? {}, full: room?.full === true, leads: room?.leads === true, ownChords: room?.ownChords === true, both: room?.both === true };
}

/** Who comes to the evening of `host`, of the band as it is set in the room. */
export const whoComes = (scene: Phaser.Scene, world: WorldState, host: CharacterId, day: DayString, wish: Wish): Seats => comingAlong(roomSet(scene, world).seats, seatsWon(world, day), host, wish);

export const musiciansOf = (seats: Seats): CharacterId[] => Object.values(seats).filter((who) => who !== STUDENT);

/** What of `wish` the band as it is set in the room would bring on `day`. */
export function metBy(scene: Phaser.Scene, world: WorldState, host: CharacterId, day: DayString, wish: Wish): ReturnType<typeof wishMet> {
  const { rests, tune } = roomSet(scene, world);
  return wishMet(wish, whoComes(scene, world, host, day, wish), rests, kindOfTune(scene, tune));
}

/** The wishes of `host` as pictures while it speaks of them; null when it has none to speak of. */
export function wishTold(scene: Phaser.Scene, world: WorldState, host: CharacterId, day: DayString): WishTold | null {
  const stage = wishStage(world, host, day, MUSICIANS.get(host)?.evening?.own), agreed = world.band?.evenings?.[host];
  if (stage === null) return null;
  const wish = stage === 'wishes' ? wishOf(world, host, day, wishBook(scene)) : agreed!.wish!;
  return {
    days: stage === 'wishNears' ? dayNumber(agreed!.on) - dayNumber(day) : null, kind: wish.kind,
    instrument: wish.with === undefined ? null : (MUSICIANS.get(wish.with)?.instrument ?? null),
    met: stage === 'wishes' ? null : metBy(scene, world, host, day, wish),
  };
}

/** The band at the evening of `host`, as the student set it in the room (tune, jobs, rounds), with as many musicians as there are seats; null when the student has no part in it. */
export function wishBand(scene: Phaser.Scene, world: WorldState, host: CharacterId, day: DayString, now: PlaceNow): Pick<BandInput, 'chart' | 'percent' | 'laps'> | null {
  const wish = world.band?.evenings?.[host]?.wish, { tune, rests, full, ownChords } = roomSet(scene, world);
  if (!wish) return null;
  const seats = whoComes(scene, world, host, day, wish), job = jobAt(seats, STUDENT) ?? 'tune', part = partPieceId(tune, full ? `${job}-full` : job);
  const chart = contextOf(scene).pieces.find(part)?.chart;
  if (!chart) return null;
  const percent = bandPace(scene, part), own = ownKeys(world, tune, seats, ownChords);
  const laps = Array.from({ length: WISH_ROUNDS }, (_, round) => partsTaken(scene, tune, seatsInRound(seats, rests, round), now, own)
    .map(({ character, part: plays, instrument, chart: played, touch, move }) => ({ character: character!, instrument, notes: playedPart(played, instrument, percent, move, touch, jobOf(plays)) })));
  return { chart, percent, laps };
}

/** The evening with wishes the band is to play next, that of `host` who sent the student there, for its page: what it brings as it is set, its seats and who comes; null when none is agreed. */
export function eveningAhead(scene: Phaser.Scene, world: WorldState, day: DayString, host?: CharacterId): (EveningAhead & { readonly come: readonly CharacterId[] }) | null {
  const ahead = wishAhead(world, host), told = ahead && wishTold(scene, world, ahead.host, day);
  if (!ahead || !told?.met) return null;
  const come = musiciansOf(whoComes(scene, world, ahead.host, day, ahead.wish));
  return { ...told, met: told.met, come, seats: Array.from({ length: seatsWon(world, day) }, (_, i) => { const who = come[i]; return who === undefined ? null : talkColour('character', who); }) };
}
