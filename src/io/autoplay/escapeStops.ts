/** What Esc needs of the auto-player: whether it plays, and stopping it. */
export interface EscapeStoppable {
  grade(): unknown;
  setGrade(grade: null): void;
}

/**
 * Esc stops the power user's auto-player (ft_1_57 rule 5): while it plays, an Esc stops it and goes no further, so the screen
 * stays where it is; with it stopped, Esc does what it always does (Back). Listens in the capture phase on `target` (the
 * window), ahead of the game's own keys. Returns the way to stop listening.
 */
export function stopOnEscape(target: EventTarget, autoPlay: EscapeStoppable): () => void {
  const onKey = (event: Event) => {
    if ((event as KeyboardEvent).key !== 'Escape' || autoPlay.grade() === null) return;
    autoPlay.setGrade(null);
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  target.addEventListener('keydown', onKey, { capture: true });
  return () => target.removeEventListener('keydown', onKey, { capture: true });
}
