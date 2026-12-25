/** The characters' own moves in the exchange (ft_1_21.AC37), by name: what a character's file and a saved turn hold. Their rules are in `moves.ts`. */

/**
 * - `lead`: the student begins: reads and plays the question, unheard, and the character answers.
 * - `whole`: the student reads and plays the question and the answer as one, unheard, and the character plays them back.
 * - `known`: two answers are written, one of them the question's own; the student plays that one.
 * - `heard`: two answers are written and the character plays one of them; the student plays the one heard.
 * - `ahead`: the note to play goes dark as its turn comes, so the student reads the notes after it in time.
 * - `onward`: the character breaks off after the question's first bar; the student reads on from there to the answer's end.
 * - `closing`: the student begins and reads the question and the answer, unheard, up to the last bar; the character plays that one.
 */
export const MOVES = ['lead', 'whole', 'known', 'heard', 'ahead', 'onward', 'closing'] as const;
export type Move = (typeof MOVES)[number];

/** Whether the character plays the end of the pair, or all of its answer, so that the student has not answered it. */
export const characterEnds = (move: Move | undefined): boolean => move === 'lead' || move === 'closing';
