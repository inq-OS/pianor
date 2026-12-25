import type Phaser from 'phaser';
import type { CharacterId, PieceId } from '../../core/contracts';
import { keyLightAvailability, type TeacherKeyLights } from '../../core/lighting/keyLightPolicy';
import { AwaitedLight, type AskedKeys } from '../../core/young/awaitedLight';
import { lightWaitOf, lightWaitSeconds, youngWaitNote, type LightWait } from '../../core/young/lightWait';
import { lightSettingsFor, youngHelpOn, youngLightPolicy, type YoungPlayer } from '../../core/young/youngPlayer';
import { contextOf, type GameContext } from '../context';
import { keyLightsOnDevice } from '../keyLightsOnDevice';
import { giveLightKeepsake } from './lightKeepsake';

export interface ExerciseLightOptions {
  /** Every frame: how far the wait before the light has run, 0 to 1, for the ring; null for none (no wait, or the teacher's ring switch off). */
  readonly showWait: (fraction: number | null) => void;
  /** A teaching run (a character's exchange): lit only as the teacher's policy leaves it for a young player (rule 2). Absent: a run of the student's own. */
  readonly teaching?: { readonly character: CharacterId; readonly piece: PieceId };
}

const asWritten = (midi: number): number => midi;

/**
 * A young player's key light outside the practice screen (ft_1_61 rule 20): the note trainer, scales and chords, and an exchange's
 * reading turns tell it what they ask, and it lights those keys once they have waited, on the screen's own frames. For every
 * other player it does nothing. The rule is `core/young/awaitedLight.ts`; the wait grows as on the practice screen (rule 4).
 */
export class ExerciseLight {
  /** Kept, as the scene's registry may be gone when it is left. */
  private readonly context: GameContext;
  private readonly light = new AwaitedLight();
  private young: YoungPlayer | undefined;
  private policy: TeacherKeyLights | undefined;
  private wait: LightWait | undefined;
  private counted = false;
  private offered = false;
  private shown = '';
  private stopped = false;
  private keyOf: (midi: number) => number = asWritten;
  private readonly frame = (): void => this.tick();
  private readonly dark = (): void => this.show([]);

  constructor(private readonly scene: Phaser.Scene, private readonly options: ExerciseLightOptions) {
    this.context = contextOf(scene);
    const { profiles } = this.context;
    const player = profiles.profile.id;
    void profiles.curriculumOf(player).then((curriculum) => {
      if (this.stopped || profiles.profile.id !== player || !curriculum?.young) return;
      this.young = curriculum.young;
      this.policy = curriculum.keyLights;
      this.wait = youngHelpOn(this.young, 'grows') ? profiles.lightWaitOf(this.young) : lightWaitOf(undefined, this.young);
    }).catch(() => undefined);
    scene.events.on('postupdate', this.frame);
    // an overlay over the screen has the keys to itself; the next frame after it lights them again
    scene.events.on('pause', this.dark);
  }

  /**
   * What is asked now, or nothing; the same question told again keeps its wait. `keyOf`: the key a note is played on, another
   * than its own on a piano too short for it (ft_1_89 rule 7).
   */
  ask(asked: AskedKeys | null, keyOf: (midi: number) => number = asWritten): void {
    this.light.ask(asked);
    this.keyOf = keyOf;
    // the answered question's light goes with it, not a frame later
    this.show(this.light.litKeys);
  }

  /** The keys asked for now were lit: played now, they were shown and not read. */
  get given(): boolean {
    return this.light.given;
  }

  /**
   * The single note asked was read from the staff and played, before the next is asked: it counts for the growing wait (rule 4),
   * a wrong key first (`firstTry` false) as one that needed the light. A chord's keys and the auto-player's do not count.
   */
  noteRead(firstTry: boolean): void {
    const { context } = this;
    if (!this.young || !this.wait || !this.offered || !this.light.single || !youngHelpOn(this.young, 'grows') || (context.autoPlay?.grade() ?? null) !== null) return;
    const step = youngWaitNote(this.young, this.wait, firstTry ? this.light.waited(performance.now()) : null);
    this.wait = step.wait;
    this.counted = true;
    if (step.keepsake) void giveLightKeepsake(context);
  }

  /** Someone else needs the piano's keys: the wait stands still and the key is dark until `resume`. */
  pause(): void {
    this.light.pause();
    this.show([]);
  }

  resume(): void {
    this.light.resume();
  }

  /** The exercise is over or left: the key goes dark and the wait is kept. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.scene.events.off('postupdate', this.frame);
    this.scene.events.off('pause', this.dark);
    this.show([]);
    if (this.counted && this.wait) void this.context.profiles.keepLightWait(this.wait);
  }

  private tick(): void {
    const { young, wait } = this;
    if (!young || !wait) return;
    const { context } = this;
    const seen = context.keyboardSwitch.shown() || context.lights.onDevice?.() === true;
    const settings = lightSettingsFor(context.profiles.keyLights, young, lightWaitSeconds(wait));
    this.offered = seen && settings.enabled && this.allowed(young);
    this.light.tick(performance.now(), settings, this.offered);
    this.show(this.light.litKeys);
    this.options.showWait(youngHelpOn(young, 'ring') ? this.light.fraction : null);
  }

  private allowed(young: YoungPlayer): boolean {
    const { context } = this;
    const { teaching } = this.options;
    if (!teaching) return keyLightsOnDevice(context);
    const connectedLights = context.connectedLights?.();
    const run = { kind: 'teaching', playerLevel: context.profiles.progress.level.level, ...teaching } as const;
    return keyLightAvailability({ choice: context.adminSettings.keyboard, run, policy: youngLightPolicy(this.policy, young), ...(connectedLights === undefined ? {} : { connectedLights }) }) === 'offered';
  }

  /** Only a change is sent: the lights are the whole game's. */
  private show(notes: readonly number[]): void {
    const keys = [...new Set(notes.map((midi) => this.keyOf(midi)))];
    const shown = keys.join();
    if (shown === this.shown) return;
    this.shown = shown;
    this.context.lights.setLitKeys(keys);
  }
}
