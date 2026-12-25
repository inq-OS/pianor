import type { Lead } from '../../core/band/following';
import { chordPlaces, givenChords, movedPart, type ChordPlace, type GivenChord } from '../../core/band/ownChords';
import { breathsOf, moveOf, phraseEndsIn, phraseEndsOf, type Touch } from '../../core/band/playing';
import type { BandNote, BandScore } from '../../core/band/score';
import { STUDENT, type Seats } from '../../core/band/seats';
import { jobOf, JOBS, partPieceId, type PartId } from '../../core/band/tune';
import { playbackNotes, sliceChart, type Chart } from '../../core/chart';
import { swingMaps } from '../../core/chart/swing';
import type { PlaceNow, VoiceInstrument, VoiceNote } from '../../core/sound/sceneVoices';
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
  /** How far it lies off the page on the instrument, where that is settled already; else as the chart asks. */
  readonly move?: number;
}

/** The keys the student gave at each place of a chord. */
export type OwnKeys = readonly (readonly number[])[];

/** The parts the musicians of `seats` play of `tune`: the fuller one of a job once the student has learned it, else the plain one (ft_1_83 rule 6), under the student's chords where `own` gives them. */
export function partsTaken(scene: Phaser.Scene, tune: string, seats: Seats, now: PlaceNow = IN_THE_ROOM, own?: OwnKeys): PartTaken[] {
  const { pieces, profiles } = contextOf(scene);
  const parts = JOBS.flatMap((job) => {
    const who = seats[job], musician = who === undefined || who === STUDENT ? undefined : MUSICIANS.get(who);
    if (who === undefined || !musician) return [];
    const full = profiles.learnProgressOf(partPieceId(tune, `${job}-full`)).learnedAt !== undefined;
    const part: PartId = full ? `${job}-full` : job, chart = pieces.find(partPieceId(tune, part))?.chart;
    return chart ? [{ character: who, part, instrument: musician.instrument, chart, touch: touchOf(scene, who, now) }] : [];
  });
  const chart = own && pieces.find(partPieceId(tune, 'tune'))?.chart, places = chart && chordPlaces(chart, chart.chords ?? '');
  return places ? movedParts(parts, chart, places, givenChords(chart, places, own)) : parts;
}

/** The parts as they go with the student's chords, on the octave the written ones ask their instruments for; the tune is the tune. */
export const movedParts = (parts: readonly PartTaken[], tune: Chart, places: readonly ChordPlace[], given: readonly (GivenChord | null)[]): PartTaken[] =>
  parts.map((part) => (jobOf(part.part) === 'tune' ? part : { ...part, move: part.move ?? moveOf(part.chart, part.instrument), chart: movedPart(part.chart, tune, places, given, part.part) }));

/** Fetches the instruments, before the student begins. Never rejects. */
export async function loadMusicians(parts: readonly PartTaken[], audio: Pick<GameAudio, 'musicians'>): Promise<void> {
  await Promise.all(parts.map(({ instrument }) => audio.musicians.load(instrument)));
}

/** A part on the piano, its tied notes held on. */
const pianoNotes = (chart: Chart, heard = swingMaps(chart)?.heard ?? ((tick: number) => tick)): BandNote[] => playbackNotes(chart).flatMap(({ midi, noteIndexes }) => {
  const first = chart.notes[noteIndexes[0] ?? -1], last = chart.notes[noteIndexes.at(-1) ?? -1];
  return first && last ? [{ job: 'tune', midi, velocity: PIANO_VELOCITY, tick: heard(first.tick), end: heard(last.tick + last.dur) }] : [];
});

/** A student the band follows: where they stand now, and the ticks of their notes, which no breath of the band goes over. */
export interface StudentLeads {
  readonly at: () => Lead;
  readonly ticks: readonly number[];
}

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
  /** Where the student stands who gives the beat (ft_1_83 rule 7, step 3); left out where the band keeps it. */
  readonly lead?: StudentLeads | undefined;
}

/** A breath at `rate` times the pace it was written out for. */
const atPace = (notes: readonly VoiceNote[], rate: number): readonly VoiceNote[] => (rate === 1 ? notes : notes.map((n) => ({ ...n, at: n.at / rate, length: n.length / rate })));

/** What `parts` play together, in the order it begins. */
export function scoreOf({ parts, section, percent, own, lead }: Pick<Together, 'parts' | 'section' | 'percent' | 'own' | 'lead'>): BandScore {
  const breaths = parts.flatMap(({ part, chart, instrument, touch, move }) => breathsOf(section ? sliceChart(chart, section.first, section.last) : chart, instrument, percent, move ?? moveOf(chart, instrument), touch, jobOf(part), lead?.ticks, section && phraseEndsIn(phraseEndsOf(chart), chart, section)));
  return [...breaths, ...(own ? pianoNotes(own) : [])].sort((a, b) => a.tick - b.tick);
}

/** The musicians on their parts under the student's play on `transport` (ft_1_83, slice 2), going on from the lap `before`. */
export function playTogether(together: Together, transport: Transport, audio: Pick<GameAudio, 'musicians' | 'clock' | 'piano'>, before: BandPlayer | null): BandPlayer {
  const { parts, then = parts, loops, own, lead } = together;
  void loadMusicians(parts, audio);
  const player = before ?? new BandPlayer({
    give: (what, startMs, endMs, rate) => {
      if ('notes' in what) audio.musicians.play(what.instrument, atPace(what.notes, rate), startMs);
      else handNote(audio.piano, what, startMs, endMs);
    },
    silence: () => {
      audio.musicians.stop();
      if (own) audio.piano.allNotesOff();
    },
  }, audio.clock);
  const score = scoreOf(together);
  player.play(score, transport, loops, then === parts ? score : scoreOf({ ...together, parts: then }), lead?.at);
  return player;
}
