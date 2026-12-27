/**
 * A song's backing as a band under the piece while the student reads and plays it (ft_1_81 rule 16): the same chords, way of
 * playing and sound as on the backing's own screen, laid bar by bar over whatever is played of the piece, a section, a
 * repeat or a pick-up included. Pure.
 */
import type { BandNote } from '../band/score.ts';
import type { Job } from '../band/tune.ts';
import type { Chart } from '../chart/schema.ts';
import { PPQ, pulseTicks, ticksPerBar } from '../chart/time.ts';
import { numeralOf, type BackingKey, type DegreeChord } from './degree.ts';
import { toKey } from './edit.ts';
import { roundOf, type Round, type RoundNote } from './round.ts';
import { SURE_FROM, firstBar, openSong, shapeOf, songBacking, type SongBacking } from './songBacking.ts';
import { barsText, playedBars, type BackingTrack } from './track.ts';

export interface SongBand extends Pick<SongBacking, 'track' | 'tune'> {
  /** The written bar its first bar is (1 after a pick-up). */
  readonly first: number;
  /** The length of the pick-up before it, in ticks; 0 without one. */
  readonly pickUp: number;
}

/** What is played of a piece: the bars of the played chart, and for each its bar in the whole written piece. */
export interface PlayedOf {
  readonly bars: Chart['bars'];
  readonly written: readonly number[];
  /** It goes round, so its last bar leads on and does not close. */
  readonly loops: boolean;
}

/**
 * The band of a song, or null for a piece that has no backing. The track the player kept of it gives its chords, way of
 * playing and sound; the key and the swing are the page's, for the student reads it.
 */
export function songBand(chart: Chart, kept: BackingTrack | null): SongBand | null {
  const own = songBacking(chart, Infinity);
  if (!own) return null;
  const { track, own: shown } = openSong(chart, kept)!;
  const first = firstBar(chart)!;
  // a form the player changed no longer has the piece's bars
  const { sections, form } = shapeOf(track) === shapeOf(shown.track) ? throughout(toKey(track, own.track), own.track) : own.track;
  return { track: { ...own.track, sections, form, feel: track.feel, sound: track.sound, guitar: track.guitar }, tune: own.tune, first, pickUp: first === 0 ? 0 : chart.bars[0]!.endTick - chart.bars[0]!.startTick };
}

/** A chord of a song where the written piece has it: the tick it begins on, and whether it is written or only read from the notes. */
export interface SongChord {
  readonly tick: number;
  readonly chord: DegreeChord;
  readonly sure: boolean;
}

/** The chords the band of a song plays, along the written piece, in the page's own `key`; null for a piece that has no backing. */
export function songChords(chart: Chart, kept: BackingTrack | null): { key: BackingKey; chords: SongChord[] } | null {
  const band = songBand(chart, kept);
  if (!band) return null;
  const pulse = pulseTicks(band.track.meter, PPQ);
  const read = songBacking(chart, Infinity)!;
  const own = playedBars(read.track);
  const chords = playedBars(band.track).flatMap(({ chords: bar }, i) => {
    const mine = own[i]!;
    // a chord a person set is theirs, and no guess
    return bar.map(({ chord }, place) => {
      const as = mine.chords[place];
      const guessed = as !== undefined && numeralOf(as.chord) === numeralOf(chord) && read.sure[mine.section]![mine.bar]![place]! < SURE_FROM;
      const beat = bar.slice(0, place).reduce((sum, c) => sum + c.beats, 0);
      return { tick: chart.bars[band.first + i]!.startTick + beat * pulse, chord, sure: !guessed };
    });
  });
  return { key: band.track, chords };
}

/** The song's `track`, which the screen shows no more of than it has room for, with the bars after those as the `whole` song has them. */
function throughout(track: BackingTrack, whole: BackingTrack): Pick<BackingTrack, 'sections' | 'form'> {
  const [mine, all] = [playedBars(track), playedBars(whole)];
  if (mine.length === all.length) return track;
  return { sections: [{ name: 'A', bars: barsText([...mine, ...all.slice(mine.length)].map((bar) => bar.chords)) }], form: ['A'] };
}

/** The score of `jobs` under `played`, at `percent` of the song's tempo (the strings of a strum are crossed as fast at any). */
export function bandScore(band: SongBand, played: PlayedOf, jobs: readonly Job[], percent = 100): BandNote[] {
  const track = { ...band.track, bpm: (band.track.bpm * percent) / 100 };
  const tune = { key: track, notes: band.tune };
  const round = roundOf(track, tune);
  // the song closes on a chord that is let ring, whatever went before
  const close = roundOf({ ...track, feel: 'held' }, tune);
  const full = ticksPerBar(track.meter, PPQ);
  const total = played.bars.at(-1)!.endTick;
  return played.bars.flatMap((bar, i): BandNote[] => {
    const length = bar.endTick - bar.startTick;
    const at = played.written[i]! - band.first;
    const laid = (from: Round, place: number, skip: number, fits: (n: RoundNote, tick: number) => boolean): BandNote[] => {
      const toTicks = full / from.barMs;
      return from.notes.flatMap((n) => {
        const tick = n.startMs * toTicks - place * full - skip;
        if (tick < -0.01 || tick >= length - 0.01 || !jobs.includes(n.part) || !fits(n, tick)) return [];
        const start = bar.startTick + Math.max(0, tick);
        return [{ job: n.part, midi: n.midi, velocity: n.velocity, tick: start, end: Math.min(total, start + (n.endMs - n.startMs) * toTicks) }];
      });
    };
    // the pick-up's tune stands at the round's end; the band itself comes in on the first whole bar
    if (at < 0) return laid(round, round.bars - 1, full - length, (n) => n.part === 'tune');
    const last = at === round.bars - 1;
    const closes = last && i === played.bars.length - 1 && !played.loops;
    return laid(closes ? close : round, at, 0, (n, tick) => n.part !== 'tune' || !last || tick < full - band.pickUp - 0.01);
  }).sort((a, b) => a.tick - b.tick);
}
