import type { TopicId } from '../knowledge/topics';
import type { ProfileData } from './profile';
import { SKILL_AXES, type SkillAxisId } from './skillChart';

/**
 * The six skills and their levels (ft_1_79): all XP goes into the skill it trains, so the player's XP, and with it the rank,
 * is the sum of the skills' XP. The skills are the axes of the skill chart (ft_1_47). What an exercise pays is decided
 * elsewhere (`exercisePay.ts`, `playXp.ts`); here it only finds its skill. Pure.
 *
 * `AX-3 provisional:` which exercise feeds which skill, and the step of the level curve.
 */
export type Skill = SkillAxisId;
export type SkillXp = Readonly<Record<Skill, number>>;

/** From level L to L + 1 a skill needs this many XP times L: the first levels come soon, and there is no last one. */
export const SKILL_LEVEL_STEP = 50;

export interface SkillStanding {
  readonly xp: number;
  /** From 1 on. */
  readonly level: number;
  readonly intoLevel: number;
  /** The XP from this level to the next one. */
  readonly forLevel: number;
}

/** Where a skill with `xp` stands. */
export function skillStanding(xp: number): SkillStanding {
  let level = 1;
  let intoLevel = Math.max(0, xp);
  while (intoLevel >= SKILL_LEVEL_STEP * level) intoLevel -= SKILL_LEVEL_STEP * level++;
  return { xp: Math.max(0, xp), level, intoLevel, forLevel: SKILL_LEVEL_STEP * level };
}

/** The skill of each kind of exercise item, by the first word of its key (`note:65`, `lesson:whole-step:...`). */
const BY_KIND: Readonly<Record<string, Skill>> = {
  note: 'reading', sight: 'reading',
  steady: 'rhythm', slow: 'rhythm', rhythm: 'rhythm',
  shape: 'technique', switcher: 'technique', touch: 'technique', joined: 'technique',
  ear: 'ear', slip: 'ear', mend: 'ear', byear: 'ear', call: 'ear',
  chord: 'theory', pair: 'theory', lesson: 'theory', recall: 'theory', test: 'theory', transpose: 'theory', ending: 'theory', modes: 'theory',
  piece: 'repertoire', tug: 'repertoire',
};

/** The skill an item trains, by its key; one of Kiur's tunes (`tune:values:3`) its ladder's; a kind with none of its own is music played, so pieces. */
export function skillOfItem(key: string): Skill {
  const [kind, of] = key.split(':');
  return kind === 'tune' ? skillOfLadder(of ?? '') : BY_KIND[kind!] ?? 'repertoire';
}

/** The skill a catalog topic trains (`B1`, by its area): reading the staff, rhythm, the ear, how the hands play; the rest is theory. */
const BY_AREA: Readonly<Record<string, Skill>> = { B: 'reading', C: 'rhythm', O: 'ear', P: 'technique' };
export const skillOfTopic = (topic: TopicId): Skill => BY_AREA[topic[0]!] ?? 'theory';

/** The skill of each concept ladder, by its id's first word (`reading-c4`; core_22): its levels show in that skill. */
const BY_LADDER: Readonly<Record<string, Skill>> = { reading: 'reading', intervals: 'reading', values: 'rhythm', ear: 'ear', hands: 'technique' };
export const skillOfLadder = (id: string): Skill => BY_LADDER[id.split('-', 1)[0]!] ?? 'theory';

const none = (): Record<Skill, number> => ({ reading: 0, rhythm: 0, technique: 0, ear: 0, theory: 0, repertoire: 0 });

type Trained = Pick<ProfileData, 'trainerXp' | 'skillXp' | 'trainerItems' | 'sight'>;

/**
 * The trainers' XP by skill, summing to `trainerXp`. XP saved before it was kept by skill is shared out by what the save still
 * tells: First sight's passages know their XP, the rest goes by how often each kind of item was answered right. Pieces and tugs
 * are left out: their XP is their own, and one played before the next exercise would change the shares.
 */
export function trainedXp(profile: Trained): Record<Skill, number> {
  const by = { ...none(), ...profile.skillXp };
  const known = SKILL_AXES.reduce((sum, skill) => sum + by[skill], 0);
  let left = Math.max(0, profile.trainerXp - known);
  if (left === 0) return by;
  const sight = Math.min(left, (profile.sight?.passages ?? []).reduce((sum, { xp }) => sum + xp, 0));
  by.reading += sight;
  left -= sight;
  const answers = none();
  for (const [key, { n }] of Object.entries(profile.trainerItems ?? {})) if (!/^(piece|tug):/.test(key)) answers[skillOfItem(key)] += n;
  const all = SKILL_AXES.reduce((sum, skill) => sum + answers[skill], 0);
  const shares = SKILL_AXES.map((skill) => (all === 0 ? 0 : Math.floor((left * answers[skill]) / all)));
  SKILL_AXES.forEach((skill, i) => (by[skill] += shares[i]!));
  // what the rounding leaves goes to the skill answered most; with no answers kept, all to reading, whose trainer was the first
  by[SKILL_AXES.reduce((most, skill) => (answers[skill] > answers[most] ? skill : most), 'reading')] += left - shares.reduce((sum, share) => sum + share, 0);
  return by;
}

/**
 * All XP by skill; the sum is the player's total XP. A piece played in Tempo mode trains the beat too, so half of its XP is
 * rhythm; an exchange with a character trains the concept its first phrase was made for, else pieces.
 */
export function skillXp(profile: Trained & Pick<ProfileData, 'attempts' | 'tugs' | 'exchanges'>): Record<Skill, number> {
  const by = trainedXp(profile);
  for (const { xp, play } of profile.attempts) {
    const rhythm = play.mode === 'tempo' ? Math.floor(xp.total / 2) : 0;
    by.rhythm += rhythm;
    by.repertoire += xp.total - rhythm;
  }
  for (const { xp } of profile.tugs) by.repertoire += xp;
  for (const { xp, turns } of profile.exchanges ?? []) {
    const made = turns.find((turn) => turn.made)?.made;
    by[made ? skillOfLadder(made.ladder) : 'repertoire'] += xp;
  }
  return by;
}

/** Every skill's standing, in the chart's order. */
export type SkillStandings = Readonly<Record<Skill, SkillStanding>>;
export function skillStandings(xp: SkillXp): SkillStandings {
  return Object.fromEntries(SKILL_AXES.map((skill) => [skill, skillStanding(xp[skill])])) as Record<Skill, SkillStanding>;
}

/** A skill that rose, from which level to which: what a later choice at a level listens to (ft_1_79 rule 6). */
export interface SkillRise {
  readonly skill: Skill;
  readonly from: number;
  readonly to: number;
}

export const skillRises = (before: SkillStandings, after: SkillStandings): SkillRise[] =>
  SKILL_AXES.filter((skill) => after[skill].level > before[skill].level).map((skill) => ({ skill, from: before[skill].level, to: after[skill].level }));
