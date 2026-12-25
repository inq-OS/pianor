import { breathsOf, moveOf, type Touch } from '../../core/band/playing';
import type { Musician } from '../../core/band/persuade';
import type { BandNote } from '../../core/band/score';
import { STUDENT, type Seats } from '../../core/band/seats';
import { jobOf, JOBS, partPieceId, type PartId } from '../../core/band/tune';
import { playbackNotes, sliceChart, type Chart } from '../../core/chart';
import type { PlaceNow, VoiceInstrument } from '../../core/sound/sceneVoices';
import type { Transport } from '../../core/transport';
import type { GameAudio } from '../../io/audio';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { dialsNow } from '../humming';
import { BandPlayer } from './BandPlayer';
import { handNote } from './handNote';

/** How loud the student's part is played to them. */
const PIANO_VELOCITY = 72;

/** `AX-3 provisional:` in the student's room no hour and no wind change how a musician plays. */
const IN_THE_ROOM = { phase: 'day', wind: 1 } as const;

/** The nature a musician plays its part by (ft_1_82 rule 11) at this hour, with the dials the admin turned; none for one without music of its own. */
export function touchOf(scene: Phaser.Scene, character: string, now: PlaceNow): Touch | undefined {
  return dialsNow(character, contextOf(scene).castDefaults.latest().cast.characters?.[character]?.nature, now);
}

/** What a musician plays of a tune, on its instrument. */
export interface PartTaken {
  /** Who plays it, where the seats say so. */
  readonly character?: string;
  readonly part: PartId;
  readonly instrument: VoiceInstrument;
  readonly chart: Chart;
  /** The nature of who plays it. */
  readonly touch?: Touch | undefined;
}

/** The parts the musicians of `seats` play of `tune`: the fuller one of a job once the student has learned it, else the plain one (ft_1_83 rule 6). */
export function partsTaken(scene: Phaser.Scene, tune: string, seats: Seats, now: PlaceNow = IN_THE_ROOM, players: ReadonlyMap<string, Pick<Musician, 'instrument'>> = MUSICIANS): PartTaken[] {
  const { pieces, profiles } = contextOf(scene);
  return JOBS.flatMap((job) => {
    const who = seats[job], musician = who === undefined || who === STUDENT ? undefined : players.get(who);
    if (who === undefined || !musician) return [];
    const full = profiles.learnProgressOf(partPieceId(tune, `${job}-full`)).learnedAt !== undefined;
    const part: PartId = full ? `${job}-full` : job, chart = pieces.find(partPieceId(tune, part))?.chart;
    return chart ? [{ character: who, part, instrument: musician.instrument, chart, touch: touchOf(scene, who, now) }] : [];
  });
}

/** Fetches the instruments, before the student begins. Never rejects. */
export async function loadMusicians(parts: readonly PartTaken[], audio: Pick<GameAudio, 'musicians'>): Promise<void> {
  await Promise.all(parts.map(({ instrument }) => audio.musicians.load(instrument)));
}

/** A part on the piano, its tied notes held on. */
const pianoNotes = (chart: Chart): BandNote[] => playbackNotes(chart).flatMap(({ midi, noteIndexes }) => {
  const first = chart.notes[noteIndexes[0] ?? -1], last = chart.notes[noteIndexes.at(-1) ?? -1];
  return first && last ? [{ job: 'tune', midi, velocity: PIANO_VELOCITY, tick: first.tick, end: last.tick + last.dur }] : [];
});

export interface Together {
  readonly parts: readonly PartTaken[];
  /** The bars played; the whole tune when left out. */
  readonly section?: { readonly first: number; readonly last: number } | undefined;
  readonly percent: number;
  readonly loops: boolean;
  /** Who plays the lap after this one, where a play that loops leads into other musicians; the same when left out. */
  readonly then?: readonly PartTaken[];
  /** The student's part, played on the piano too: for a tune only listened to. */
  readonly own?: Chart;
}

/** The musicians on their parts under the student's play on `transport` (ft_1_83, slice 2), going on from the lap `before`. */
export function playTogether({ parts, then = parts, section, percent, loops, own }: Together, transport: Transport, audio: Pick<GameAudio, 'musicians' | 'clock' | 'piano'>, before: BandPlayer | null): BandPlayer {
  const scoreOf = (taken: readonly PartTaken[]) => {
    const breaths = taken.flatMap(({ part, chart, instrument, touch }) => breathsOf(section ? sliceChart(chart, section.first, section.last) : chart, instrument, percent, moveOf(chart, instrument), touch, jobOf(part)));
    return [...breaths, ...(own ? pianoNotes(own) : [])].sort((a, b) => a.tick - b.tick);
  };
  void loadMusicians(parts, audio);
  const player = before ?? new BandPlayer({
    give: (what, startMs, endMs) => {
      if ('notes' in what) audio.musicians.play(what.instrument, what.notes, startMs);
      else handNote(audio.piano, what, startMs, endMs);
    },
    silence: () => {
      audio.musicians.stop();
      if (own) audio.piano.allNotesOff();
    },
  }, audio.clock);
  const score = scoreOf(parts);
  player.play(score, transport, loops, then === parts ? score : scoreOf(then));
  return player;
}
