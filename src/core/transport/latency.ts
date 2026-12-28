/**
 * How late a MIDI keyboard's key reaches the game against what the student hears (core_01 slice d): taken off every MIDI
 * key's time at the input, so Tempo mode judges the press the student meant. 0 until set on the System config page (d368);
 * the timing lab proposes it (ft_Y_27: 76 to 91 ms judged late on the reference laptop). Never applied to the virtual
 * keyboard, whose keys carry their exact time. Mutable on purpose: read it at call time, never copy it at load.
 */
export const MIDI_LATENCY = {
  /** While the click comes from the computer's speakers. */
  lateMs: 0,
  /** While the click comes from the keyboard itself (ft_0_07.AC7), which sounds sooner than the speakers: only MIDI there and back. */
  keyboardClickLateMs: 0,
};

/** Where the click is heard now, set by the sound output (`RoutedPiano`): it decides which of the two delays counts. */
export const CLICK_FROM = { keyboard: false };

/**
 * The delay the tap test found for the piano attached now (ft_1_89), by where the click sounded; it goes before `MIDI_LATENCY`,
 * which is for any keyboard of this computer. Null: not measured. Set by the record of the pianos set up.
 */
export const PIANO_DELAY: { keyboardClick: number | null; computerClick: number | null } = { keyboardClick: null, computerClick: null };

/** The delay taken off every key of a real keyboard now. */
export function keysLateMs(): number {
  const measured = CLICK_FROM.keyboard ? PIANO_DELAY.keyboardClick : PIANO_DELAY.computerClick;
  if (measured !== null) return measured;
  return CLICK_FROM.keyboard ? MIDI_LATENCY.keyboardClickLateMs : MIDI_LATENCY.lateMs;
}

/** A MIDI key's song time with the keyboard's delay (`keysLateMs`) taken off; the virtual keyboard's is exact. */
export function midiKeyTime(songMs: number, virtual: boolean): number {
  return virtual ? songMs : songMs - keysLateMs();
}

/** The song time at which a key arrived, its delay put back on (the inverse of `midiKeyTime`): for a test that measures all of it. */
export function keyArrivedAt(keyMs: number, virtual: boolean): number {
  return virtual ? keyMs : keyMs + keysLateMs();
}
