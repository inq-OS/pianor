import type { Curriculum } from '../../core/curriculum/curriculum';
import { LIGHT_AFTER_SECONDS, YOUNG_DEFAULTS, YOUNG_SWITCHES, type YoungPlayer, type YoungSwitch } from '../../core/young/youngPlayer';

/**
 * The teacher's young-player page for one player (ft_1_61 slice 1): young or not, and the seconds before the key lights.
 * Every press changes the draft the page shows; Save keeps it (d286). Pure; `TeacherYoungScene` draws it. Not young leaves
 * `young` out of the curriculum (d069.3).
 */

export type YoungLine = 'young' | 'lightAfter' | YoungSwitch;

/** The lines of the page, top to bottom; the light's lines only where the device lights keys (ft_Y_06 rule 8). */
export const youngLines = (lights: boolean): readonly YoungLine[] => (lights ? ['young', 'lightAfter', ...YOUNG_SWITCHES] : ['young']);

export const youngOf = (curriculum: Curriculum): YoungPlayer | undefined => curriculum.young;

function withYoung(curriculum: Curriculum, young: YoungPlayer | undefined): Curriculum {
  const rest: Curriculum = { ...curriculum };
  delete (rest as { young?: YoungPlayer }).young;
  return young === undefined ? rest : { ...rest, young };
}

/** Young or not; marked young again it starts at the defaults. */
export const setYoung = (curriculum: Curriculum, young: boolean): Curriculum =>
  young === (curriculum.young !== undefined) ? curriculum : withYoung(curriculum, young ? YOUNG_DEFAULTS : undefined);

/** One choice shorter (`by` -1) or longer (+1) wait, held at the ends; nothing while not young. */
export function stepLightAfter(curriculum: Curriculum, by: -1 | 1): Curriculum {
  const young = curriculum.young;
  if (young === undefined) return curriculum;
  const at = Math.max(0, LIGHT_AFTER_SECONDS.indexOf(young.lightAfterS));
  const next = LIGHT_AFTER_SECONDS[Math.min(LIGHT_AFTER_SECONDS.length - 1, Math.max(0, at + by))]!;
  return withYoung(curriculum, { ...young, lightAfterS: next });
}

/** One help on or off (slice 2b); on leaves it out of the save (absent reads as on); nothing while not young. */
export function setHelp(curriculum: Curriculum, help: YoungSwitch, on: boolean): Curriculum {
  const young = curriculum.young;
  if (young === undefined) return curriculum;
  const next: Record<string, unknown> = { ...young };
  if (on) delete next[help];
  else next[help] = false;
  return withYoung(curriculum, next as unknown as YoungPlayer);
}

/** Whether a step that way still changes the wait. */
export function canStepLightAfter(curriculum: Curriculum, by: -1 | 1): boolean {
  const young = curriculum.young;
  if (young === undefined) return false;
  const at = LIGHT_AFTER_SECONDS.indexOf(young.lightAfterS);
  return by < 0 ? at > 0 : at < LIGHT_AFTER_SECONDS.length - 1;
}

const key = (curriculum: Curriculum): string => JSON.stringify(curriculum.young ?? null);

/** Whether the draft's young player differs from the saved one. */
export const youngChanged = (saved: Curriculum, draft: Curriculum): boolean => key(saved) !== key(draft);

/** Saving this draft marks the player young who was not: their key light is switched on once (ft_1_61 rule 2). */
export const becomesYoung = (saved: Curriculum, draft: Curriculum): boolean => saved.young === undefined && draft.young !== undefined;
