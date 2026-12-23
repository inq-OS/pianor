/** The numbers of the voices a page may change (ft_1_70), apart from the engine, whose door loads the phrase generator. */
export interface VoiceRules {
  /** How strongly a character's voice is mixed into the books' counts: 0 the books alone, near 1 almost the voice alone. */
  share: number;
}

/**
 * The number in force: a tunable on the System config page (ft_1_63, the exchange group), read at call time. `AX-3
 * provisional:` the books keep a quarter of the say, so a small set of tunes cannot narrow a level to a few bars; every made
 * question an exchange keeps says the voice and the share it was drawn with, so play can judge it (core_24).
 */
export const VOICE_RULES: VoiceRules = { share: 0.75 };
