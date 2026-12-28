/**
 * The colours of played notes (d384) in the palettes a player chooses between (ft_0_05 rule 1): what each colour means never changes,
 * only which colour says it. Pure module state, as the language of the texts is: the open player's choice is set when their
 * save opens or changes (`showNotePalette`), and every screen reads the colours as it draws.
 */
export const NOTE_PALETTES = ['standard', 'redGreen', 'blueYellow', 'lightDark'] as const;
/**
 * `redGreen` for eyes that mix red and green (protan and deutan, by far the most common), `blueYellow` for those that mix blue with
 * green and yellow with pink (tritan), `lightDark` told apart by how dark each is, for eyes that see no colour, and readable for all.
 */
export type NotePalette = (typeof NOTE_PALETTES)[number];

export interface NoteColours {
  /** Right: on the beat, where a clock runs. It also ticks off what is done right that is no note: a hold as asked, a play of a song. */
  readonly right: number;
  /** Right only after a wrong key. */
  readonly retried: number;
  /** Early or late, from a little to a lot. */
  readonly mistimed: number;
  readonly mistimedWorst: number;
  /** Wrong or missed. */
  readonly wrong: number;
  /** The part of a touch bar in which the key should come up (ft_1_60): a light tint of `right`. */
  readonly band: number;
}

/**
 * Chosen by simulating each kind of colour blindness (`noteColours.test.ts` holds them apart) against the staff's ink, the parchment,
 * and the student's blue and the visitor's violet on the island's staves. Every `right` stays green or blue-green and every `wrong` red.
 */
export const NOTE_COLOURS: Readonly<Record<NotePalette, NoteColours>> = {
  standard: { right: 0x1f9d55, retried: 0x84c79a, mistimed: 0xffc83d, mistimedWorst: 0xff7a00, wrong: 0xd7263d, band: 0x9ccfae },
  redGreen: { right: 0x1f9a90, retried: 0x7db8e0, mistimed: 0xf0c010, mistimedWorst: 0xe88500, wrong: 0x92201c, band: 0x9fd0ca },
  blueYellow: { right: 0x0c6b14, retried: 0x93d47c, mistimed: 0xeeb010, mistimedWorst: 0xf08a08, wrong: 0xa01232, band: 0x9cc79c },
  lightDark: { right: 0x186c7a, retried: 0x90c4d4, mistimed: 0xc88c08, mistimedWorst: 0xbe7a08, wrong: 0x7c1018, band: 0xa8cfd4 },
};

let shown: NotePalette = 'standard';

/** From now on notes are drawn in `palette`; with none chosen, in the standard one. */
export function showNotePalette(palette: NotePalette | undefined): void {
  shown = palette ?? 'standard';
}

export const notePalette = (): NotePalette => shown;

/** The colours notes are drawn in now. Read them while drawing, never into a constant. */
export const noteColours = (): NoteColours => NOTE_COLOURS[shown];

/** Box `i` of a lesson's clean run: won with `clean` items in a row, or among the `lost` ones a wrong key has just emptied; null while it is empty. */
export const cleanRunColour = (i: number, clean: number, lost: number): number | null => (i < clean ? noteColours().right : i < lost ? noteColours().wrong : null);
