/**
 * Which place sounds play now (ft_1_40): the screen shown picks the place (`ambientPlace`), the sky of the hour and the
 * day's wind pick its set (`ambienceOf`), and the player's step, a tug or a teaching over the scene, and the last note on
 * the piano set how loud (`ambienceGain`). Holds no rule of its own.
 */
import { NOTE_HUSH_MS, SILENCE, ambienceGain, ambienceOf, ambientPlace, type AmbienceVolume } from '../core/sound/ambience';
import type { SceneLook } from '../core/sky/sceneLook';
import type { AmbienceSound } from '../io/audio';

/** Seconds the sounds take to come back after the playing stops: slowly, so they creep in rather than jump. */
const RETURN_S = 3;

export interface PlaceSoundsOptions {
  /** The active player's step (`ProfileService.ambienceVolume`). */
  volume: () => AmbienceVolume;
  /** The sky and the wind now, as the scenes see them. */
  look: () => SceneLook;
}

export class PlaceSounds {
  private place: ReturnType<typeof ambientPlace> = null;
  private playing = false;
  private hushed = false;
  private hushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly sound: AmbienceSound, private readonly options: PlaceSoundsOptions) {}

  /** A screen opened: its place's sounds fade in, or silence on a screen without any. */
  enter(sceneKey: string): void {
    this.place = ambientPlace(sceneKey);
    this.playing = false;
    const look = this.options.look();
    this.sound.play(this.place ? ambienceOf(this.place, look.wind, look.phase) : SILENCE);
    this.apply();
  }

  /** A tug or a teaching opens over the scene (true), or ends (false): the place is silent meanwhile. */
  setPlaying(on: boolean): void {
    if (this.playing === on) return;
    this.playing = on;
    this.apply(on ? undefined : RETURN_S);
  }

  /** A note on the piano: the sounds step down at once and come back once the playing has stopped a while. */
  noteHeard(): void {
    if (this.hushTimer !== null) clearTimeout(this.hushTimer);
    if (!this.hushed) {
      this.hushed = true;
      this.apply();
    }
    this.hushTimer = setTimeout(() => {
      this.hushTimer = null;
      this.hushed = false;
      this.apply(RETURN_S);
    }, NOTE_HUSH_MS);
  }

  /** The player's step changed: heard at once. */
  volumeChanged(): void {
    this.apply();
  }

  private apply(seconds?: number): void {
    const level = ambienceGain({ volume: this.options.volume(), playing: this.playing, sinceNoteMs: this.hushed ? 0 : null });
    this.sound.setLevel(level, seconds);
  }
}
