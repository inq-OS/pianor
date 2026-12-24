import { jobsWithout } from '../../core/band/score';
import { bandScore, songBand, type SongBand } from '../../core/backing/songBand';
import { guitarOf, type BackingTrack } from '../../core/backing/track';
import type { Chart, PlayChart } from '../../core/chart';
import type { Hand } from '../../core/learn/plan';
import type { Transport } from '../../core/transport';
import type { BandInstrument, BandOnKeyboard, GameAudio } from '../../io/audio';
import { BandPlayer, byJob } from './BandPlayer';
import type { Instrument } from './handNote';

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
  /** Student and band swap their parts each lap (ft_1_81 rule 18). */
  readonly swaps?: boolean;
}

/** The last song's band: a looped section asks for the same one every lap. */
let last: { piece: Chart; kept: BackingTrack | null; band: SongBand | null } | null = null;

/** Fetches what the band of a song plays, before the student begins. */
export function loadBand(kept: BackingTrack | null, audio: Pick<GameAudio, 'band'>): void {
  void audio.band.load(guitarOf(kept ?? {}));
}

/** A guitar still being fetched leaves its notes to the piano, so no chord falls silent. */
const orPiano = (guitar: BandInstrument, piano: Instrument): Instrument => ({
  noteOn: (...note) => (guitar.playable ? guitar : piano).noteOn(...note),
  noteOff: (...note) => (guitar.playable ? guitar : piano).noteOff(...note),
  allNotesOff: () => [guitar, piano].forEach((player) => player.allNotesOff()),
});

/** The keyboard's own voice while the band plays there (ft_1_81 rule 22), else the computer's. */
const onKeyboardOr = (band: GameAudio['band'], voice: keyof BandOnKeyboard, computer: Instrument): Instrument => ({
  noteOn: (...note) => (band.onKeyboard?.[voice] ?? computer).noteOn(...note),
  noteOff: (...note) => (band.onKeyboard?.[voice] ?? computer).noteOff(...note),
  allNotesOff: () => [band.onKeyboard?.[voice], computer].forEach((player) => player?.allNotesOff()),
});

/** The band of a song under the student's play on `transport` (ft_1_81 rule 16), going on from the lap `before`; null for a piece that has none. */
export function playUnder({ piece, kept, play, firstBar, hand, percent, loops, swaps }: Under, transport: Transport, audio: Pick<GameAudio, 'band' | 'clock'>, before: BandPlayer | null): BandPlayer | null {
  if (last?.piece !== piece || last.kept !== kept) last = { piece, kept, band: songBand(piece, kept) };
  const { band } = last;
  if (!band) return null;
  // the student who plays the tune has the band's chords and bass under it; the left hand alone is the ground under the band's tune
  const scoreFor = (left: boolean) => bandScore(band, { bars: play.chart.bars, written: play.writtenBar.map((bar) => bar + firstBar), loops }, jobsWithout(left ? 'bass' : 'tune'), percent);
  const score = scoreFor(hand === 'LH');
  loadBand(kept, audio);
  const { piano, bass } = audio.band;
  const guitar = orPiano(audio.band.guitars[guitarOf(band.track)], piano);
  const players = band.track.sound === 'piano'
    ? { chords: onKeyboardOr(audio.band, 'piano', piano), tune: onKeyboardOr(audio.band, 'lead', guitar), bass: onKeyboardOr(audio.band, 'bass', bass) }
    : { chords: guitar, tune: piano, bass };
  const player = before ?? new BandPlayer(byJob(players), audio.clock);
  player.play(score, transport, loops, swaps ? scoreFor(hand !== 'LH') : score);
  return player;
}
