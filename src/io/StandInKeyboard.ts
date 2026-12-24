import type { AwaitedStep } from '../core/autoplay';
import { AUTOPLAY_SOURCE, type NoteEvent } from '../core/judge/types';
import { StandInKeys } from '../core/piano/standInKeys';
import { Emitter } from './emitter';
import type { KeyboardInput, KeyboardStatus, Unsubscribe } from './keyboard';

/**
 * The keyboard as the game's screens hear it (ft_1_89 rule 7): on a piano too short for a note awaited, the key that stands
 * in for it comes as that note. Each key is turned once, however many screens listen. The auto-player presses the notes it is
 * told, so its keys pass as they are. What sounds or logs the keys listens to `source` itself.
 */
export class StandInKeyboard implements KeyboardInput {
  readonly id: string;
  private readonly keys = new StandInKeys();
  private readonly notes = new Emitter<NoteEvent>();
  private readonly unsubscribe: Unsubscribe;

  constructor(private readonly source: KeyboardInput) {
    this.id = source.id;
    this.unsubscribe = source.onNote((event) => {
      for (const heard of event.source === AUTOPLAY_SOURCE ? [event] : this.keys.heard(event)) this.notes.emit(heard);
    });
  }

  awaits(step: AwaitedStep | null): void {
    this.keys.awaits(step);
  }

  getStatus(): KeyboardStatus {
    return this.source.getStatus();
  }

  onNote(listener: (event: NoteEvent) => void): Unsubscribe {
    return this.notes.on(listener);
  }

  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe {
    return this.source.onStatus(listener);
  }

  /** The keyboard under it is not its own to dispose of. */
  dispose(): void {
    this.unsubscribe();
    this.notes.clear();
  }
}
