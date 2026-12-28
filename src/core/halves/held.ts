/** What a character has for a student who may carry half a tune (ft_1_88): its own half to teach (`none` is carried), the other half (`other`), or nothing new (`mine`). A file of its own, for the talks read no more of the game. */
export const HALF_HELD = ['none', 'mine', 'other'] as const;
export type HalfHeld = (typeof HALF_HELD)[number];
