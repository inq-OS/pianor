/**
 * Which place sounds play now (ft_1_40): the screen shown picks the place (`ambientPlace`), the sky of the hour and the
 * day's wind pick its set (`ambienceOf`), and the player's step, an exchange or a teaching over the scene, and the last note on
 * the piano set how loud (`ambienceGain`). Holds no rule of its own.
 */
import { NOTE_HUSH_MS, SILENCE, ambienceGain, ambienceOf, ambientPlace, keepsPlaceSounds, type AmbienceVolume } from '../core/sound/ambience';
import { lastPhrase, PRESSES_KEPT, type Press } from '../core/voices';
import { musicGain, type MusicVolume } from '../core/sound/music';
import type { Heard } from '../core/island/earshot';
import type { Home } from '../core/sound/leadIn';
import type { BirdNote } from '../core/sound/kiurSong';
import type { SceneLook } from '../core/sky/sceneLook';
import type { AmbienceSound, MusicSound, Together } from '../io/audio';

/** Seconds the sounds take to come back after the playing stops: slowly, so they creep in rather than jump. */
const RETURN_S = 3;
/** Seconds to go down for a note or an exchange: at once, with only enough of a ramp not to click. */
const AT_ONCE_S = 0.05;

export interface PlaceSoundsOptions {
  /** The active player's step (`ProfileService.ambienceVolume`). */
  volume: () => AmbienceVolume;
  /** The sky and the wind now, as the scenes see them. */
  look: () => SceneLook;
  /** The quiet music (ft_1_41), played where the place sounds play, and the active player's step for it. */
  music?: MusicSound;
  musicVolume?: () => MusicVolume;
}

export class PlaceSounds {
  private place: ReturnType<typeof ambientPlace> = null;
  private playing = false;
  private hushed = false;
  private present: (() => readonly string[] | null) | null = null;
  /** Stops the song Kiur sings now. */
  private stopSong: () => void = () => undefined;
  /** The keys the student pressed last, oldest first. */
  private presses: Press[] = [];
  private hushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly sound: AmbienceSound, private readonly options: PlaceSoundsOptions) {}

  /** True while the student plays or something is played over the scene: no effect is heard then (ft_1_42). */
  get quiet(): boolean {
    return this.playing || this.hushed;
  }

  /** Whether Kiur may sing now (ft_1_66 rule 9): the place's sounds are on, and nobody plays. */
  get birdMaySing(): boolean {
    return !this.quiet && this.options.volume() > 0;
  }

  /** Kiur sings `notes` from this side of the room; let go, not kept for later, while he may not. */
  kiurSings(notes: readonly BirdNote[], pan: number): void {
    this.stopSong();
    if (this.birdMaySing) this.stopSong = this.sound.sing(notes, pan);
  }

  /** Kiur stops in the middle of his song. */
  kiurStops(): void {
    this.stopSong();
    this.stopSong = () => undefined;
  }

  /** Whose voice the music lets be heard at this moment (ft_1_24.AC12), if anyone's. */
  get playingNow(): string | null {
    return this.quiet ? null : (this.options.music?.playingNow ?? null);
  }

  /** Whether `character` is heard in the music at this moment, also one of several who play together. */
  plays(character: string): boolean {
    return !this.quiet && (this.options.music?.plays(character) ?? false);
  }

  /** A screen opened: its place's sounds fade in, or silence on a screen without any. */
  enter(sceneKey: string): void {
    const place = ambientPlace(sceneKey);
    // a browsing screen (the book, the road) lets the sounds of the place before go on; only a playing screen fades them
    if (!place && this.place && keepsPlaceSounds(sceneKey)) return;
    if (place !== 'room') this.kiurStops();
    // back to the same place from an overlay keeps an exchange or a teaching silent; another place starts afresh
    if (place !== this.place) this.playing = false;
    this.place = place;
    const look = this.options.look();
    this.sound.play(this.place ? ambienceOf(this.place, look.wind, look.phase, look.weather) : SILENCE);
    // the hour is read as each tune begins, so a long stay on one screen hears the next hour's tunes
    this.options.music?.play(this.place ? this.options.look : null);
    this.apply();
  }

  /**
   * A scene tells who stands in it, each adding a voice to its music (ft_1_41.AC6): `present` is read as the music goes, null
   * while somebody talks, `together` what those of the student's band play (ft_1_82 rule 17), and `from` where they are heard from (rule 26). Returns what the scene calls as it closes; a scene opened since keeps its own.
   */
  peopled(present: () => readonly string[] | null, together?: Together, from?: () => Heard | null): () => void {
    this.present = present;
    this.options.music?.setPresent(present, together, from);
    return () => {
      if (this.present !== present) return;
      this.present = null;
      // the next screen may hear the same place: it tells soon
      this.options.music?.setPresent(() => [], undefined, () => null);
    };
  }

  /** The tune of its own a character of the scene was heard playing just now (ft_1_82.AC13), by id; null when none was, or the music is off. */
  tuneOf(character: string): string | null {
    return this.options.musicVolume?.() ? this.options.music?.tuneOf(character) ?? null : null;
  }

  /** A piece opens that waits for the student: the music of the place just left leads into its key (ft_1_41.AC9). */
  leadInto(home: Home | null): void {
    if (home && !this.quiet) this.options.music?.leadInto(home);
  }

  /** A click, a band or a demonstration begins over what leads into the piece. */
  giveWay(): void {
    this.options.music?.giveWay();
  }

  /** An exchange or a teaching opens over the scene (true), or ends (false): the place is silent meanwhile. */
  setPlaying(on: boolean): void {
    if (this.playing === on) return;
    this.playing = on;
    if (on) this.kiurStops();
    this.apply(on ? AT_ONCE_S : RETURN_S);
  }

  /** A key pressed on the piano: the sounds step down at once and come back once the playing has stopped a while; the characters then answer the last phrase (ft_1_82 rule 15). */
  noteHeard(press: Press): void {
    this.presses = [...this.presses.slice(1 - PRESSES_KEPT), press];
    if (this.hushTimer !== null) clearTimeout(this.hushTimer);
    this.kiurStops();
    if (!this.hushed) {
      this.hushed = true;
      this.apply(AT_ONCE_S);
    }
    this.hushTimer = setTimeout(() => {
      this.hushTimer = null;
      this.hushed = false;
      const phrase = lastPhrase(this.presses);
      this.presses = [];
      if (phrase) this.options.music?.answer(phrase);
      this.apply(RETURN_S);
    }, NOTE_HUSH_MS);
  }

  private apply(seconds?: number): void {
    const moment = { playing: this.playing, sinceNoteMs: this.hushed ? 0 : null };
    this.sound.setLevel(ambienceGain({ ...moment, volume: this.options.volume() }), seconds);
    this.options.music?.setLevel(musicGain({ ...moment, volume: this.options.musicVolume?.() ?? 0 }), seconds);
  }
}
