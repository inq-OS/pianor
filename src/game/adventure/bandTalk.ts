import type { CharacterId, DayString } from '../../core/contracts';
import { EVENING_RULES, jobBeside } from '../../core/band/evening';
import { danceRound } from '../../core/band/danceRound';
import { duetRound } from '../../core/band/duetRound';
import { moveOf, playedPart } from '../../core/band/playing';
import { UNDER_TUNE, askedRounds, isUnderTune, musicianPart, persuasion, type OverScene, type Persuasion } from '../../core/band/persuade';
import { cleanPlayDays } from '../../core/curriculum/fromLog';
import type { Outcome } from '../../core/dialogue/talk';
import type { WorldState } from '../../core/island/worldState';
import { steadyOn } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import { baselinePercent } from '../../core/learn/tempo';
import { playMeasure, type PlayedOnset } from '../../core/progression/playXp';
import { playedToTheEnd } from '../../core/scoring/freePlay';
import type { PlaceNow } from '../../core/sound/sceneVoices';
import { dayString } from '../../io/teacher/teacherDesk';
import { touchOf } from '../band/musiciansUnder';
import { contextOf } from '../context';
import { BarRecorder } from '../practice/BarRecorder';
import { startScene } from '../scenes';
import type { KeriScreen } from '../visit/islandVisit';
import type { BandHandlers, BandInput, BandVoice } from './bandView';
import { MUSICIANS } from './scenesData';

const dayOf = (iso: string): DayString => dayString(new Date(iso));

/** Where the player stands with character `id` as a musician of their band (ft_1_83 rule 1); null for one who is none, or whose tune this build does not have. */
export function persuasionOf(scene: Phaser.Scene, world: WorldState, id: CharacterId, day: DayString): Persuasion | null {
  const musician = MUSICIANS.get(id), { flags, pieces, profiles } = contextOf(scene);
  // its part is learned in Learn, so with learning off there is no way into the band
  if (!musician || !flags.learn || !musician.jobs.every((job) => pieces.find(musicianPart(musician, job)))) return null;
  const { learnSettings, profile } = profiles;
  return persuasion(musician, world, day, (part) => {
    const { chart } = pieces.find(part)!, kept = profiles.learnProgressOf(part);
    const learnedOn = !pieceLearned(chart, kept, learnSettings) ? null : kept.learnedAt !== undefined ? dayOf(kept.learnedAt) : (kept.lastDay ?? day);
    return { learnedOn, cleanOn: cleanPlayDays(profile.practice, part, chart.bars.length, dayOf), lastOn: kept.lastDay };
  }, musician.asks === 'beat' && !steadyOn(learnSettings));
}

export type BandAsk = Exclude<Extract<Outcome, { band: string }>['band'], 'agree' | OverScene | 'rehearse' | 'evening' | 'room'>;

/** The askings that are rounds on a screen of their own, each with its picture there. */
const ROUNDS = {
  call: { scene: 'birdCall', picture: 'call' },
  soft: { scene: 'soft', picture: 'night' },
  memory: { scene: 'memory', picture: 'songs' },
  answer: { scene: 'answer', picture: 'bridge' },
} as const;
const hasScreen = (ask: BandAsk): ask is keyof typeof ROUNDS => ask in ROUNDS;

/** Opens what the talk with musician `id` led to, and it comes back to `back`: the rounds of its beat, pages read at sight, calls found by ear, a tune played softly or from memory, questions answered, learning or practising its part, or playing that part to it. */
export function startBandAsk(scene: Phaser.Scene, ask: BandAsk, { id, world, day, back }: { readonly id: CharacterId; readonly world: WorldState; readonly day: DayString; readonly back: KeriScreen }): boolean {
  const musician = MUSICIANS.get(id);
  if (!musician) return false;
  if (ask === 'beat') {
    startScene(scene, 'steady', { ask: { character: id, picture: 'net', helped: askedRounds(world, id), day, scene: back, band: musician.tune } });
    return true;
  }
  if (hasScreen(ask)) {
    const { scene: screen, picture } = ROUNDS[ask];
    // fetched on the way, so what sounds first does not wait for it
    void contextOf(scene).audio.musicians.load(musician.instrument);
    startScene(scene, screen, { ask: { character: id, picture, helped: askedRounds(world, id), day, scene: back, band: musician.tune } });
    return true;
  }
  if (ask === 'sight') {
    startScene(scene, 'firstSight', { ask: { character: id, helped: askedRounds(world, id), day, scene: back } });
    return true;
  }
  const job = ask === 'resume' || ask === 'practice' || ask === 'play' ? persuasionOf(scene, world, id, day)?.job : ask;
  if (job === undefined) return false;
  if (ask !== 'play') {
    startScene(scene, 'practice', { chartId: musicianPart(musician, job), ...(ask === 'practice' ? {} : { learn: true }), ...(ask === 'resume' ? { resumeAsked: true } : {}), teacher: { scene: back, character: id, musician: true } });
    return true;
  }
  startScene(scene, 'practice', { chartId: musicianPart(musician, job), checkup: { since: new Date().toISOString(), musician: { id, scene: back } } });
  return true;
}

/** `AX-3 provisional:` the pace the band plays at, in percent of the tune's: the student's own from learning the part, within these; the first where none was measured. */
const PACE = { unknown: 75, least: 50, most: 100 } as const;

/** At how many percent of its tempo the band plays when the student has `part`. */
export function bandPace(scene: Phaser.Scene, part: string): number {
  const { pieces, profiles } = contextOf(scene), chart = pieces.find(part)?.chart;
  const own = (chart && baselinePercent(profiles.learnProgressOf(part).bpm ?? [], chart.tempoMap[0]!.bpm)) ?? PACE.unknown;
  return Math.max(PACE.least, Math.min(PACE.most, own));
}

const everyRound = (voices: readonly BandVoice[]): BandInput['laps'] => Array.from({ length: EVENING_RULES.rounds }, () => voices);

/** The band as it plays with the student at this hour, `now`: their part of the tune of `id`, the pace, and that musician on the job beside theirs, by its nature (ft_1_82 rule 11); null when it cannot. */
export function bandWith(scene: Phaser.Scene, world: WorldState, id: CharacterId, now: PlaceNow): Pick<BandInput, 'chart' | 'percent' | 'laps'> | null {
  const musician = MUSICIANS.get(id), job = world.band?.musicians[id]?.job, { pieces } = contextOf(scene);
  if (!musician || job === undefined) return null;
  const part = musicianPart(musician, job), chart = pieces.find(part)?.chart, beside = jobBeside(musician.jobs, job);
  const other = beside === null ? undefined : pieces.find(musicianPart(musician, beside))?.chart;
  if (!chart || !other) return null;
  const percent = bandPace(scene, part), touch = touchOf(scene, id, now);
  return { chart, percent, laps: everyRound([{ character: id, instrument: musician.instrument, notes: playedPart(other, musician.instrument, percent, undefined, touch, beside!) }]) };
}

/** What a musician asks the student to play under its tune, the chords of a dance (`danceRound`) or a second voice (`duetRound`), as much of it as the rounds before earned, and the tune it plays over that by its nature at this hour, `now`; null when it asks for neither. */
export function underTuneOf(scene: Phaser.Scene, world: WorldState, id: CharacterId, now: PlaceNow): Pick<BandInput, 'chart' | 'percent' | 'laps'> | null {
  const musician = MUSICIANS.get(id), { pieces } = contextOf(scene);
  if (!musician || !isUnderTune(musician.asks)) return null;
  const { asks, instrument } = musician, part = musicianPart(musician, UNDER_TUNE[asks]), own = pieces.find(part)?.chart, tune = pieces.find(musicianPart(musician, 'tune'))?.chart;
  if (!own || !tune) return null;
  const percent = bandPace(scene, part), done = askedRounds(world, id);
  const { chart, over } = asks === 'dance' ? ((r) => ({ chart: r.chords, over: r.tune }))(danceRound({ chords: own, tune }, done)) : ((r) => ({ chart: r.second, over: r.tune }))(duetRound({ second: own, tune }, done));
  return { chart, percent, laps: everyRound([{ character: id, instrument, notes: playedPart(over, instrument, percent, moveOf(tune, instrument), touchOf(scene, id, now)) }]) };
}

/** A round under a musician's tune is reading, paid by the notes that came; the bars asked are no play of the piece, so its log and its learning know nothing of it. */
export function underTuneKeeper(scene: Phaser.Scene): Pick<BandHandlers, 'events' | 'round'> {
  const { profiles } = contextOf(scene);
  return {
    events: () => undefined,
    round: async ({ firstTryCorrect }) => {
      if (firstTryCorrect > 0) await profiles.addTrainerXp('reading', firstTryCorrect);
      return firstTryCorrect;
    },
  };
}

/** Keeps what the student plays with the band as any play in Tempo mode: its bars, and each round as a pass that pays as the piece does. */
export function bandKeeper(scene: Phaser.Scene, { chart, percent }: Pick<BandInput, 'chart' | 'percent'>): Pick<BandHandlers, 'events' | 'round'> {
  const { profiles } = contextOf(scene), play = { mode: 'tempo', tempoPercent: percent } as const;
  const bars = new BarRecorder(chart, { pieceId: chart.id, section: null, ...play }, () => new Date());
  let onsets: PlayedOnset[] = [];
  return {
    events: (events) => {
      for (const event of events) if (event.type === 'NoteJudged' && event.verdict === 'correct') onsets.push({ tick: chart.notes[event.noteIndex]!.tick, ms: event.timeMs });
      const plays = bars.push(events);
      if (plays.length > 0) void profiles.recordBarPlays(plays);
    },
    round: async (result) => {
      const measure = playMeasure(chart, onsets);
      onsets = [];
      if (!playedToTheEnd(result)) return 0;
      const { before, after } = await profiles.completePiece(result, play, 'none', measure, chart);
      return after.totalXp - before.totalXp;
    },
  };
}
