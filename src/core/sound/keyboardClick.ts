/**
 * The click played by the keyboard's own drums (ft_0_07.AC7): a drum note and how hard it is struck, for the bar's first beat
 * and for the others. The two notes are the ones heard on the EZ-220 (`docs/hardware-notes.md`); its manual lists a metronome
 * click and bell on 21 and 22, not tried yet. Set on the System config page, so they can be tried by ear at the keyboard.
 * `AX-3 provisional.` Mutable on purpose: read at call time. Pure.
 */
export const KEYBOARD_CLICK = { accentNote: 36, accentVelocity: 120, beatNote: 38, beatVelocity: 80 };
