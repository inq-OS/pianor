/**
 * The language and letter case the game shows (ft_0_18, d081). Pure module state: the page's language is set once when it
 * loads (`?lang=en` for the English catalog, used by the end-to-end tests), and a player who chose otherwise in the settings
 * has their own while they are open (`showTextOf`). The default is Estonian, the game's first language.
 */
export type Language = 'et' | 'en';

export const DEFAULT_LANGUAGE: Language = 'et';

/**
 * `smallCaps`: capitals where the text has them, small capitals for its lowercase letters (the students's default, d086).
 * `upper`: every letter in capitals. `normal`: the text as written in the catalog.
 */
export type LetterCase = 'smallCaps' | 'upper' | 'normal';

/** What a player chose for the game's texts; what is absent is as the page has it. */
export interface TextChoice {
  readonly language?: Language | undefined;
  readonly letterCase?: LetterCaseChoice | undefined;
}

/** The two cases a player chooses between: small capitals, or the text as written. */
export const LETTER_CASES = ['smallCaps', 'normal'] as const;
export type LetterCaseChoice = (typeof LETTER_CASES)[number];

let ofPage: Language = DEFAULT_LANGUAGE;
let current: Language = DEFAULT_LANGUAGE;
let chosenCase: LetterCaseChoice | undefined;

export function language(): Language {
  return current;
}

/** The page's language, for every player who chose none. */
export function setLanguage(next: Language): void {
  ofPage = next;
  current = next;
  chosenCase = undefined;
}

/** The language of the page itself, whoever plays: what a new player starts from. */
export const pageLanguage = (): Language => ofPage;

/** From now on the game shows its texts as the open player chose; with nothing chosen, as the page has it. */
export function showTextOf(choice: TextChoice | undefined): void {
  current = choice?.language ?? ofPage;
  chosenCase = choice?.letterCase;
}

/** The case the game's texts are drawn in now: the open player's choice, else the language's own. */
export const letterCase = (): LetterCase => chosenCase ?? defaultLetterCase(current);

/** The case a language shows by default: Estonian in small capitals (d086), English as written (today's game). */
export function defaultLetterCase(lang: Language): LetterCase {
  return lang === 'et' ? 'smallCaps' : 'normal';
}

/**
 * The text as it is drawn. Catalogs keep normal sentence case; the case is applied once, here, at the render boundary,
 * so piece titles, player names and parameters follow it too. `toLocaleUpperCase` takes the language, so Estonian
 * capitals are right in every locale. `smallCaps` keeps the text as written: the font draws its lowercase letters as small
 * capitals (`smallCaps` in the pixel font).
 */
export function displayText(text: string, letterCase?: LetterCase, lang: Language = current): string {
  const shown = letterCase ?? defaultLetterCase(lang);
  return shown === 'upper' ? text.toLocaleUpperCase(lang) : text;
}

/** Parse a language from a URL switch or a stored value; anything unknown is the default. */
export function parseLanguage(value: string | null | undefined): Language {
  return value === 'en' || value === 'et' ? value : DEFAULT_LANGUAGE;
}
