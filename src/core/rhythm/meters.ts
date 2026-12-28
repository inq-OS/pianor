/** The meters a round of the rhythm trainer can be in, by their names, the first the one every level has bars in (ft_1_78 rule 2). */
export const RHYTHM_METERS = ['4/4', '3/4', '2/4', '6/8'] as const;
export type RhythmMeter = (typeof RHYTHM_METERS)[number];
