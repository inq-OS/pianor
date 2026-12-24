import type { Seats } from '../../core/band/seats';
import { breathsOf } from '../../core/band/playing';
import { STUDENT } from '../../core/band/seats';
import { JOBS, partPieceId, type PartId } from '../../core/band/tune';
import { sliceChart, type Chart } from '../../core/chart';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import type { Transport } from '../../core/transport';
import type { GameAudio } from '../../io/audio';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { BandPlayer } from './BandPlayer';

/** What a musician plays of a tune, on its instrument. */
export interface PartTaken {
  readonly part: PartId;
  readonly instrument: VoiceInstrument;
  readonly chart: Chart;
}

/** The parts the musicians of `seats` play of `tune`: the fuller one of a job once the student has learned it, else the plain one (ft_1_83 rule 6). */
export function partsTaken(scene: Phaser.Scene, tune: string, seats: Seats): PartTaken[] {
  const { pieces, profiles } = contextOf(scene);
  return JOBS.flatMap((job) => {
    const who = seats[job], musician = who === undefined || who === STUDENT ? undefined : MUSICIANS.get(who);
    if (!musician) return [];
    const full = profiles.learnProgressOf(partPieceId(tune, `${job}-full`)).learnedAt !== undefined;
    const part: PartId = full ? `${job}-full` : job, chart = pieces.find(partPieceId(tune, part))?.chart;
    return chart ? [{ part, instrument: musician.instrument, chart }] : [];
  });
}

/** Fetches the instruments, before the student begins. Never rejects. */
export async function loadMusicians(parts: readonly PartTaken[], audio: Pick<GameAudio, 'musicians'>): Promise<void> {
  await Promise.all(parts.map(({ instrument }) => audio.musicians.load(instrument)));
}

/** The musicians on their parts under the student's play on `transport` (ft_1_83, slice 2), going on from the lap `before`. */
export function playTogether({ parts, section, percent, loops }: { readonly parts: readonly PartTaken[]; readonly section?: { readonly first: number; readonly last: number } | undefined; readonly percent: number; readonly loops: boolean }, transport: Transport, audio: Pick<GameAudio, 'musicians' | 'clock'>, before: BandPlayer | null): BandPlayer {
  const score = parts.flatMap(({ chart, instrument }) => breathsOf(section ? sliceChart(chart, section.first, section.last) : chart, instrument, percent)).sort((a, b) => a.tick - b.tick);
  void loadMusicians(parts, audio);
  const player = before ?? new BandPlayer({
    give: (breath, startMs) => { if ('notes' in breath) audio.musicians.play(breath.instrument, breath.notes, startMs); },
    silence: () => audio.musicians.stop(),
  }, audio.clock);
  player.play(score, transport, loops);
  return player;
}
