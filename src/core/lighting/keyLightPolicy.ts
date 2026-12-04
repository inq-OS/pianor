/**
 * Where key lighting exists and who decides it (ft_Y_06 rules 5 to 8, d336, d337). Pure: the screens ask
 * `keyLightAvailability` and draw its answer; the hint rule itself (when a key lights) stays in `judge/keyLightHint.ts`.
 *
 * Three questions, in this order: can the chosen device light keys at all, may this run be lit, and does the player want
 * it (the one switch, `settings.keyLights.enabled`).
 */
import type { CharacterId, PieceId } from '../contracts';

/** The keyboard chosen in the settings (ft_Y_06 rule 8); EZ-220 is the default. */
export type KeyboardChoice = 'ez-220' | 'acoustic';
export const DEFAULT_KEYBOARD_CHOICE: KeyboardChoice = 'ez-220';

/**
 * A teaching run is one a teacher's tool starts or governs (learning, a character's teach and tug, the autotrainer, a plan
 * node, a check-up); every other play of a piece is standalone and never limited.
 */
export type RunKind = 'standalone' | 'teaching';

/** The teacher's policy for one player (the optional `keyLights` of the curriculum document, d069.3). Absent: not offered. */
export interface TeacherKeyLights {
  /** The switch is offered in this player's teaching runs. Default false. */
  readonly allow?: boolean;
  /** Only the runs of these characters offer it; absent every character. A run of no character (a plan node) is then not offered. */
  readonly characters?: readonly CharacterId[];
  /** Offered only up to this player level; absent no limit. */
  readonly maxLevel?: number;
  /** Per piece, beats the rest in both directions; a denied piece is never opened by the sanctuary. */
  readonly pieces?: Readonly<Record<PieceId, 'allow' | 'deny'>>;
  /** Where it is not offered: after this many wrong presses in the bar (or piece) it is offered for the rest of that bar (or piece). */
  readonly sanctuary?: Sanctuary;
}

export interface Sanctuary {
  /** 1 to 9 wrong presses. */
  readonly after: number;
  readonly unit: 'bar' | 'piece';
}

export const SANCTUARY_AFTER = { min: 1, max: 9 } as const;

/** What a run is: its kind, whose it is, which piece, and the player's level. */
export interface LightRun {
  readonly kind: RunKind;
  readonly character?: CharacterId;
  readonly piece?: PieceId;
  readonly playerLevel: number;
}

/**
 * - `unavailable`: the device cannot light keys; nothing about lighting is drawn or written anywhere.
 * - `free`: a standalone run; the player's switch is the only gate.
 * - `offered`: a teaching run the teacher offers it in; the switch is drawn and the player's switch decides.
 * - `withheld`: a teaching run where it is not offered; no switch, no light.
 */
export type KeyLightAvailability = 'unavailable' | 'free' | 'offered' | 'withheld';

/**
 * Whether lighting exists on this device: the chosen keyboard lights keys, and a connected keyboard whose profile does
 * not light keys (`lightsKeys`) overrides it. `connectedLights` is undefined when no keyboard is connected (the on-screen
 * keyboard then shows the lights, as before).
 */
export function deviceCanLight(choice: KeyboardChoice, connectedLights?: boolean): boolean {
  if (choice === 'acoustic') return false;
  return connectedLights !== false;
}

/** Whether the teacher's policy offers the switch in a teaching run, before the sanctuary. */
export function teacherOffers(policy: TeacherKeyLights | undefined, run: LightRun): boolean {
  if (policy === undefined) return false;
  const piece = run.piece === undefined ? undefined : policy.pieces?.[run.piece];
  if (piece !== undefined) return piece === 'allow';
  if (policy.allow !== true) return false;
  if (policy.characters !== undefined && (run.character === undefined || !policy.characters.includes(run.character))) return false;
  if (policy.maxLevel !== undefined && run.playerLevel > policy.maxLevel) return false;
  return true;
}

export interface AvailabilityInput {
  readonly choice: KeyboardChoice;
  readonly connectedLights?: boolean;
  readonly run: LightRun;
  readonly policy?: TeacherKeyLights;
  /** True once the sanctuary's wrong presses were reached in the current bar (or piece), `sanctuaryOpen`. */
  readonly sanctuaryOpen?: boolean;
}

export function keyLightAvailability(input: AvailabilityInput): KeyLightAvailability {
  if (!deviceCanLight(input.choice, input.connectedLights)) return 'unavailable';
  if (input.run.kind === 'standalone') return 'free';
  if (teacherOffers(input.policy, input.run)) return 'offered';
  const piece = input.run.piece === undefined ? undefined : input.policy?.pieces?.[input.run.piece];
  if (input.sanctuaryOpen === true && piece !== 'deny' && input.policy?.sanctuary !== undefined) return 'offered';
  return 'withheld';
}

/** True when a key may be lit now: the run allows it and the player's one switch is on. */
export const mayLightKeys = (availability: KeyLightAvailability, playerSwitchOn: boolean): boolean =>
  (availability === 'free' || availability === 'offered') && playerSwitchOn;

/** True when the lighting switch is drawn at all (the settings page row and the practice screen's symbol). */
export const showsKeyLightSwitch = (availability: KeyLightAvailability): boolean => availability === 'free' || availability === 'offered';

/** The sanctuary's count: wrong presses in one unit (a bar, or the whole piece). */
export interface SanctuaryCount {
  /** The bar the count belongs to (always 0 for the unit `piece`). */
  readonly unit: number;
  readonly wrong: number;
}

export const startSanctuaryCount = (): SanctuaryCount => ({ unit: -1, wrong: 0 });

const unitOf = (sanctuary: Sanctuary, bar: number): number => (sanctuary.unit === 'bar' ? bar : 0);

/** Counts one wrong press in `bar`; a press in another bar than the counted one starts again at 1 (unit `bar`). */
export function countSanctuaryWrong(count: SanctuaryCount, sanctuary: Sanctuary | undefined, bar: number): SanctuaryCount {
  if (sanctuary === undefined) return count;
  const unit = unitOf(sanctuary, bar);
  return count.unit === unit ? { unit, wrong: count.wrong + 1 } : { unit, wrong: 1 };
}

/** True while the sanctuary is open in `bar`: enough wrong presses were made in this unit, and none of another unit since. */
export function sanctuaryOpen(count: SanctuaryCount, sanctuary: Sanctuary | undefined, bar: number): boolean {
  if (sanctuary === undefined) return false;
  return count.unit === unitOf(sanctuary, bar) && count.wrong >= sanctuary.after;
}
