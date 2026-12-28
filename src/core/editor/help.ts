import type { StringKey } from '../text/strings';
import type { ClickOutcome } from './mouse';

/**
 * The piece maker's help as pictures (ft_1_33): each simple mouse action as a card, a small mouse with
 * what is pressed, the staff before and the staff after (every simple action: the mouse, what is pressed, what comes
 * of it), and the steps of Kiur's tour of the keys. Plain data; the scene draws it. Every card that
 * is a press names it, and a test holds it to `clickOutcome`, so the pictures say what the buttons do.
 */

/** What the small mouse shows: a button lit, the wheel lit and turned up, or the left button held and dragged. */
export type MouseGesture = 'left' | 'middle' | 'right' | 'wheelUp' | 'drag';

/** A key held with it, drawn as a key cap. */
export type HeldKey = 'ctrl' | 'alt';

/** A note on a sketched staff: its bar (0 or 1), its place (0 the bottom line, each step a line or a space up), its length; `lit` when selected. */
export interface SketchNote {
  readonly bar: 0 | 1;
  readonly place: number;
  readonly length: 'quarter' | 'half';
  readonly lit?: boolean;
}

/** A few bars of staff, drawn small: the notes on it, where the pointer is (before the press), and a box round both bars (drawn with a left drag). */
export interface StaffSketch {
  readonly notes: readonly SketchNote[];
  readonly pointer?: { readonly bar: 0 | 1; readonly place: number };
  readonly boxed?: boolean;
  /** Not a staff but a cell of the strip with this note on it, the pointer over it. */
  readonly cell?: 'quarter' | 'dottedQuarter';
}

export interface HelpCard {
  readonly gesture: MouseGesture;
  readonly key?: HeldKey;
  readonly before: StaffSketch;
  readonly after: StaffSketch;
  /** The press it shows (a DOM `MouseEvent.button` with its keys), where (an empty place or a note) and what `clickOutcome` makes of it; none for the wheel. */
  readonly press?: { readonly button: number; readonly altKey: boolean; readonly shiftKey: boolean; readonly ctrlKey?: boolean; readonly on: 'place' | 'note'; readonly outcome: ClickOutcome };
}

const B = 4; // the middle line
const quarter = (place = B, lit = false): SketchNote => ({ bar: 0, place, length: 'quarter', ...(lit ? { lit } : {}) });
const pointer = { bar: 0, place: B } as const;
const press = (button: number, on: 'place' | 'note', outcome: ClickOutcome, altKey = false) => ({ button, altKey, shiftKey: false, on, outcome });

/** The cards, in reading order (two columns, row by row). */
export const HELP_CARDS: readonly HelpCard[] = [
  // a left click on the staff writes a note (ft_1_02d.AC50); on a note it selects it
  { gesture: 'left', before: { notes: [], pointer }, after: { notes: [quarter()] }, press: press(0, 'place', 'write') },
  { gesture: 'left', before: { notes: [quarter()], pointer }, after: { notes: [quarter(B, true)] }, press: press(0, 'note', 'select') },
  // the wheel on a note moves it a step; with Ctrl it changes its length
  { gesture: 'wheelUp', before: { notes: [quarter()], pointer }, after: { notes: [quarter(B + 1)] } },
  { gesture: 'wheelUp', key: 'ctrl', before: { notes: [quarter()], pointer }, after: { notes: [{ ...quarter(), length: 'half' }] } },
  // the middle button on a note makes it longer; on a touchpad Alt + left does the same
  { gesture: 'middle', before: { notes: [quarter()], pointer }, after: { notes: [{ ...quarter(), length: 'half' }] }, press: press(1, 'note', 'lengthen') },
  { gesture: 'left', key: 'alt', before: { notes: [quarter()], pointer }, after: { notes: [{ ...quarter(), length: 'half' }] }, press: press(0, 'note', 'lengthen', true) },
  // a box picks the notes inside it (ft_1_02g.AC2)
  {
    gesture: 'drag',
    before: { notes: [quarter(), { bar: 1, place: B + 2, length: 'quarter' }], pointer },
    after: { notes: [quarter(B, true), { bar: 1, place: B + 2, length: 'quarter', lit: true }], boxed: true },
    press: press(0, 'place', 'select'),
  },
  // Ctrl + click picks one note more (ft_1_02g.AC1)
  {
    gesture: 'left',
    key: 'ctrl',
    before: { notes: [quarter(), { bar: 1, place: B + 2, length: 'quarter', lit: true }], pointer },
    after: { notes: [quarter(B, true), { bar: 1, place: B + 2, length: 'quarter', lit: true }] },
    press: { ...press(0, 'note', 'join'), ctrlKey: true },
  },
  // the wheel over a strip cell with choices takes the next one up its list (ft_1_20.AC16)
  { gesture: 'wheelUp', before: { notes: [], cell: 'quarter' }, after: { notes: [], cell: 'dottedQuarter' } },
];

/** The words on a held key's cap. */
export const KEY_CAP: Readonly<Record<HeldKey, StringKey>> = { ctrl: 'editor.help.key.ctrl', alt: 'editor.help.key.alt' };

/** What one step of the keys tour shows: the cursor on the staff, the cursor's bar, or the band of tools. */
export type KeyTourSpot = 'cursor' | 'bar' | 'band';

/** Kiur's tour of the keys (ft_1_33.AC3), in order. */
export const KEY_TOUR: readonly { readonly spot: KeyTourSpot; readonly line: StringKey }[] = [
  { spot: 'cursor', line: 'editor.tour.arrows' },
  { spot: 'cursor', line: 'editor.tour.enter' },
  { spot: 'cursor', line: 'editor.tour.shift' },
  { spot: 'bar', line: 'editor.tour.bars' },
  { spot: 'bar', line: 'editor.tour.pick' },
  { spot: 'bar', line: 'editor.tour.move' },
  { spot: 'band', line: 'editor.tour.band' },
];
