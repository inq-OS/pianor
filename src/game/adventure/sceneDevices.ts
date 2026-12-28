import type { NoteNaming } from '../../core/text/noteName';
import type { MetronomeSound, PianoSound, SongClock } from '../../io/audio';
import type { KeyboardInput } from '../../io/keyboard';
import type { ExerciseLight } from '../young/ExerciseLight';

/** What a scene gives a view that plays music with the student over it. */
export interface SceneDevices {
  readonly piano: PianoSound;
  readonly clock: SongClock;
  readonly keyboard: KeyboardInput;
  readonly metronome: MetronomeSound;
  /** The player's letter naming, for the notes a wrong key's mark names (d312); B when not given. */
  readonly naming?: NoteNaming;
  /** A young player's key light over what the student reads (ft_1_61 rule 20), `showWait` drawing its ring; made for this view and stopped with it. Absent: none. */
  readonly light?: (showWait: (fraction: number | null) => void) => ExerciseLight;
}
