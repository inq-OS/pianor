import type { Curriculum } from '../../core/curriculum/curriculum';
import type { ColourSet } from '../../core/young/colours';
import { staffTintOf, COLOUR_SWITCHES, OFF_TO_START, LIGHT_AFTER_SECONDS, ROW_COLOURS, ROW_COLOURS_DEFAULT, rowColoursOf, YOUNG_DEFAULTS, YOUNG_SWITCHES, type StaffTint, type YoungPlayer, type YoungStage, type YoungSwitch } from '../../core/young/youngPlayer';

/**
 * The teacher's young-player page for one player (ft_1_61 slice 1): young or not, and the seconds before the key lights.
 * Every press changes the draft the page shows; Save keeps it (d286). Pure; `TeacherYoungScene` draws it. Not young leaves
 * `young` out of the curriculum (d069.3).
 */

export type YoungLine = 'young' | 'stage' | 'colours' | 'rowColours' | 'tint' | 'lightAfter' | YoungSwitch;

/** The lines of the page, top to bottom: the stage and the colours, then the light's lines only where the device lights keys (ft_Y_06 rule 8). */
export const youngLines = (lights: boolean): readonly YoungLine[] =>
  ['young', 'stage', 'colours', 'staffColours', 'tint', ...COLOUR_SWITCHES.filter((s) => s !== 'staffColours'), 'rowColours', ...(lights ? (['lightAfter', ...YOUNG_SWITCHES] as const) : [])];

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

/**
 * One help on or off (slice 2b); its default is left out of the save (absent reads as on, or as off for a help that starts
 * off, `OFF_TO_START`); nothing while not young.
 */
export function setHelp(curriculum: Curriculum, help: YoungSwitch, on: boolean): Curriculum {
  const young = curriculum.young;
  if (young === undefined) return curriculum;
  const next: Record<string, unknown> = { ...young };
  const startsOff = OFF_TO_START.includes(help);
  if (on !== startsOff) delete next[help];
  else next[help] = on;
  return withYoung(curriculum, next as unknown as YoungPlayer);
}

/** One field of the young player set, or left out (`undefined`) where its default holds (d069.3); nothing while not young. */
function withField(curriculum: Curriculum, field: 'stage' | 'colours' | 'rowColours', value: unknown): Curriculum {
  const young = curriculum.young;
  if (young === undefined) return curriculum;
  const next: Record<string, unknown> = { ...young };
  if (value === undefined) delete next[field];
  else next[field] = value;
  return withYoung(curriculum, next as unknown as YoungPlayer);
}

/** The stage the student starts at (rule 7): the staff is the default, left out of the save. */
export const setStage = (curriculum: Curriculum, stage: YoungStage): Curriculum => withField(curriculum, 'stage', stage === 'staff' ? undefined : stage);

/** Which lines and spaces are tinted (rule 10): those the piece uses is the default, left out of the save. */
export function setTint(curriculum: Curriculum, tint: StaffTint): Curriculum {
  const young = curriculum.young;
  if (young === undefined || staffTintOf(young) === tint) return curriculum;
  const rest: { -readonly [K in keyof YoungPlayer]: YoungPlayer[K] } = { ...young };
  delete rest.tint;
  delete rest.tintAll;
  return withYoung(curriculum, { ...rest, ...(tint === false ? { tint } : tint === 'all' ? { tintAll: true as const } : {}) });
}

/** The colour set (rule 7): the classroom rainbow is the default, left out of the save. */
export const setColours = (curriculum: Curriculum, set: ColourSet): Curriculum => withField(curriculum, 'colours', set === 'classroom' ? undefined : set);

/** One colour fewer (`by` -1) or more (+1) in a tune of the colour row (rule 9), held at the ends; the default left out of the save. */
export function stepRowColours(curriculum: Curriculum, by: -1 | 1): Curriculum {
  if (curriculum.young === undefined) return curriculum;
  const at = Math.max(0, ROW_COLOURS.indexOf(rowColoursOf(curriculum.young)));
  const next = ROW_COLOURS[Math.min(ROW_COLOURS.length - 1, Math.max(0, at + by))]!;
  return withField(curriculum, 'rowColours', next === ROW_COLOURS_DEFAULT ? undefined : next);
}

export function canStepRowColours(curriculum: Curriculum, by: -1 | 1): boolean {
  if (curriculum.young === undefined) return false;
  const at = ROW_COLOURS.indexOf(rowColoursOf(curriculum.young));
  return by < 0 ? at > 0 : at < ROW_COLOURS.length - 1;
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
