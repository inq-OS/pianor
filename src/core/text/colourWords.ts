import { NOTE_PALETTES, notePalette, type NotePalette } from '../layout/noteColours';
import { t, type StringKey } from './strings';

type ColourWord = 'right' | 'retried' | 'wrong';

/** What the colours of each palette are called: yellow and orange are early or late in all of them, so texts name those outright. */
const WORDS: Readonly<Record<NotePalette, Readonly<Record<ColourWord, StringKey>>>> = {
  standard: { right: 'colour.green', retried: 'colour.paleGreen', wrong: 'colour.red' },
  redGreen: { right: 'colour.teal', retried: 'colour.lightBlue', wrong: 'colour.darkRed' },
  blueYellow: { right: 'colour.darkGreen', retried: 'colour.paleGreen', wrong: 'colour.darkRed' },
  lightDark: { right: 'colour.teal', retried: 'colour.lightBlue', wrong: 'colour.darkRed' },
};

/** The names of the played notes' colours in `palette` (the one shown now), for a text that speaks of them: `{Right}` begins a sentence, `{right}` does not. */
export function colourWords(palette: NotePalette = notePalette()): Record<string, string> {
  const words = Object.entries(WORDS[palette]).map(([role, key]) => [role, t(key)] as const);
  return Object.fromEntries(words.flatMap(([role, word]) => [[role, word], [role[0]!.toUpperCase() + role.slice(1), word[0]!.toUpperCase() + word.slice(1)]]));
}

/** The name of each palette, as the settings show it. */
const PALETTE_LABELS = { standard: 'settings.noteColoursStandard', redGreen: 'settings.noteColoursRedGreen', blueYellow: 'settings.noteColoursBlueYellow', lightDark: 'settings.noteColoursLightDark' } as const satisfies Readonly<Record<NotePalette, StringKey>>;

/** The choices of the note colours setting in their order. */
export const paletteChoices = (): { value: NotePalette; label: string }[] => NOTE_PALETTES.map((value) => ({ value, label: t(PALETTE_LABELS[value]) }));
