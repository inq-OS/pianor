/**
 * The keys of an 88-key piano as the listener hears them (ft_Y_25): the frequency of each key and of its partials. A piano
 * string is stiff, so partial n sits a little above n times the fundamental: `n * f0 * sqrt(1 + B n^2)`, with the
 * inharmonicity B growing towards the treble. Pure.
 */

/** A0 and C8, the ends of an 88-key piano. */
export const LOWEST_KEY = 21;
export const HIGHEST_KEY = 108;

/** The fundamental of a key in equal temperament, with A4 at `a4Hz`. */
export const keyHz = (midi: number, a4Hz = 440): number => a4Hz * 2 ** ((midi - 69) / 12);

/**
 * A typical inharmonicity for a key: about 0.00015 at middle C, rising about 0.7 of a doubling per octave towards the treble
 * and falling gently towards the bass. `AX-3 provisional:` a textbook curve, not this piano's (TODO(R3) in ft_Y_25: fit it per
 * key from the calibration's "every key once").
 */
export const inharmonicity = (midi: number): number => 0.000_15 * 2 ** ((0.7 * (midi - 60)) / 12);

/** The frequency of partial `n` (1 is the fundamental) of a key. */
export const partialHz = (midi: number, n: number, a4Hz = 440): number => n * keyHz(midi, a4Hz) * Math.sqrt(1 + inharmonicity(midi) * n * n);
