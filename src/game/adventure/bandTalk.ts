import type { CharacterId, DayString } from '../../core/contracts';
import { askedRounds, musicianPart, persuasion, type Persuasion } from '../../core/band/persuade';
import { cleanPlayDays } from '../../core/curriculum/fromLog';
import type { Outcome } from '../../core/dialogue/talk';
import type { WorldState } from '../../core/island/worldState';
import { steadyOn } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import { dayString } from '../../io/teacher/teacherDesk';
import { contextOf } from '../context';
import { startScene } from '../scenes';
import type { KeriScreen } from '../visit/islandVisit';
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
  }, !steadyOn(learnSettings));
}

export type BandAsk = Extract<Outcome, { band: string }>['band'];

/** Opens what the talk with musician `id` led to, and it comes back to `back`: the rounds of its beat, learning or practising its part, or playing that part to it. */
export function startBandAsk(scene: Phaser.Scene, ask: BandAsk, { id, world, day, back }: { readonly id: CharacterId; readonly world: WorldState; readonly day: DayString; readonly back: KeriScreen }): boolean {
  const musician = MUSICIANS.get(id);
  if (!musician) return false;
  if (ask === 'beat') {
    startScene(scene, 'steady', { ask: { character: id, picture: 'net', helped: askedRounds(world, id), day, scene: back, band: musician.tune } });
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
