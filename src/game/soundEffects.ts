/**
 * Plays the sound effects (ft_1_42) on the game's piano: the figure of an effect, note by note on the song clock, as hard
 * as the player's step says. Nothing plays while the student plays, or an exchange or a teaching is on (AX-0): an effect then is
 * let go, not kept for later. Holds no rule of its own (`core/sound/effects.ts`).
 */
import { EFFECTS, effectVelocity, type EffectId, type EffectNote, type EffectsVolume } from '../core/sound/effects';
import type { PianoSound, SongClock } from '../io/audio';

/** Ms between the call and the figure's first note, so the first note is placed on time rather than late. */
const LEAD_MS = 30;

export interface SoundEffectsOptions {
  /** The active player's step (`ProfileService.effectsVolume`). */
  volume: () => EffectsVolume;
  /** True while the student plays or something is played over the scene (`PlaceSounds.quiet`). */
  quiet: () => boolean;
}

export class SoundEffects {
  constructor(private readonly piano: PianoSound, private readonly clock: SongClock, private readonly options: SoundEffectsOptions) {}

  /** Plays effect `id` now, unless the effects are off or the student is playing. True when it played. */
  play(id: EffectId): boolean {
    return this.playNotes(EFFECTS[id]);
  }

  /**
   * Plays `notes` (times from now, in seconds, less `fromSeconds`) under the same rules: the telephone's ring for a new
   * errand (ft_Y_17.AC18) is played a short piece at a time this way, so a press stops it at once. `overPlay`: heard even
   * while the student plays, for an errand the parent let ring over play (ft_Y_17.AC29).
   */
  playNotes(notes: readonly EffectNote[], fromSeconds = 0, overPlay = false): boolean {
    const volume = this.options.volume();
    if (volume === 0 || (!overPlay && this.options.quiet())) return false;
    const start = this.clock.nowMs() + LEAD_MS - fromSeconds * 1000;
    for (const note of notes) {
      const on = start + note.at * 1000;
      this.piano.noteOn(note.midi, effectVelocity(note, volume), on);
      this.piano.noteOff(note.midi, on + note.held * 1000);
    }
    return true;
  }
}
