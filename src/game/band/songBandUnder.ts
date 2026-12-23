import { jobsWithout } from '../../core/band/score';
import { bandScore, songBand, type SongBand } from '../../core/backing/songBand';
import { trackAt } from '../../core/backing/book';
import { guitarOf, type BackingTrack } from '../../core/backing/track';
import type { Chart, PlayChart } from '../../core/chart';
import type { Hand } from '../../core/learn/plan';
import type { Transport } from '../../core/transport';
import type { GameAudio } from '../../io/audio';
import { BandPlayer } from './BandPlayer';

/** What of a song the band plays under. */
export interface Under {
  /** The whole written piece, and the track the player kept of its backing. */
  readonly piece: Chart;
  readonly kept: BackingTrack | null;
  /** The chart played (a section, one hand), repeats unrolled, and the bar of the piece it begins with. */
  readonly play: PlayChart;
  readonly firstBar: number;
  /** The hand that plays alone; both when left out. */
  readonly hand?: Hand | undefined;
  readonly percent: number;
  readonly loops: boolean;
}

/** The last song's band: a looped section asks for the same one every lap. */
let last: { piece: Chart; kept: BackingTrack | null; band: SongBand | null } | null = null;

/** The band of a song under the student's play on `transport` (ft_1_81 rule 16), going on from the lap `before`; null for a piece that has none. */
export function playUnder({ piece, kept, play, firstBar, hand, percent, loops }: Under, transport: Transport, audio: Pick<GameAudio, 'band' | 'clock'>, before: BandPlayer | null): BandPlayer | null {
  if (last?.piece !== piece || last.kept !== kept) last = { piece, kept, band: songBand(piece, kept) };
  const { band } = last;
  if (!band) return null;
  // the student who plays the tune has the band's chords and bass under it; the left hand alone is the ground under the band's tune
  const jobs = jobsWithout(hand === 'LH' ? 'bass' : 'tune');
  const score = bandScore(band, { bars: play.chart.bars, written: play.writtenBar.map((bar) => bar + firstBar), loops }, jobs, percent);
  const guitar = guitarOf(band.track);
  void audio.band.load(guitar);
  const [chords, tune] = band.track.sound === 'piano' ? [audio.band.piano, audio.band.guitars[guitar]] : [audio.band.guitars[guitar], audio.band.piano];
  const player = before ?? new BandPlayer({ tune, chords, bass: audio.band.bass }, audio.clock);
  player.play(score, transport, loops);
  return player;
}
