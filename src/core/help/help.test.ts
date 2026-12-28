// Covers ft_1_97.AC2 (every topic has its words, in both languages and short enough) and the finding of buttons for AC3.
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../text/language';
import { NOTE_PALETTES } from '../layout/noteColours';
import { colourWords } from '../text/colourWords';
import { t } from '../text/strings';
import { helpText } from '../text/help';
import { helpTextEt } from '../text/help.et';
import { HELP_ROWS, helpPartKey, helpPartKeys, helpParts, helpRowKey, helpTitleKey, isLabelOf } from './help';
import { HELP_COLOURS, HELP_LEADS, HELP_TOPIC_NAMES, HELP_WAITS } from './topics';

/** What two or three lines of the card and of a note hold, in characters. */
const LIMITS = { title: 32, row: 116, part: 90 } as const;

afterEach(() => setLanguage('en'));

describe('the words of the help', () => {
  const asked = HELP_TOPIC_NAMES.flatMap((topic) => [
    [helpTitleKey(topic), LIMITS.title] as const,
    ...HELP_ROWS.map((row) => [helpRowKey(topic, row), LIMITS.row] as const),
    ...helpParts(topic).map((part) => [helpPartKey(topic, part.id), LIMITS.part] as const),
  ]).concat(Object.values(HELP_COLOURS).map((key) => [key, LIMITS.row] as const));

  it('ft_1_97.AC2 every topic has a title, its three rows and a line for each thing it points at, in both languages', () => {
    for (const [key, limit] of asked) for (const words of [helpText, helpTextEt]) {
      setLanguage(words === helpText ? 'en' : 'et');
      expect((words as Record<string, string>)[key]?.length, key).toBeGreaterThan(0);
      // as it is read, with the colours' names in the palette with the longest ones
      for (const palette of NOTE_PALETTES) {
        const line = t(key, colourWords(palette));
        expect(line, key).not.toMatch(/\{\w+\}/);
        expect(line.length, `${key}: ${line}`).toBeLessThanOrEqual(limit);
      }
    }
  });

  it('ft_1_97.AC2 no words are left over from a topic or a thing that is gone', () => {
    const known = new Set<string>(asked.map(([key]) => key));
    expect(Object.keys(helpText).filter((key) => key.split('.').length > 2 && !known.has(key))).toEqual([]);
  });

  it('ft_1_97.AC2 a topic says more than its title', () => {
    for (const topic of HELP_TOPIC_NAMES) expect(new Set(HELP_ROWS.map((row) => (helpText as Record<string, string>)[helpRowKey(topic, row)])).size, topic).toBe(HELP_ROWS.length);
  });
});

describe('what is said of one thing', () => {
  it('ft_1_97.AC3 a thing with a screen of its own is told with what to do there and how it ends, another in one line', () => {
    expect(helpPartKeys('exercises', 'ear')).toEqual(['help.exercises.at.ear', 'help.earTrainer.do', 'help.earTrainer.end']);
    expect(helpPartKeys('earTrainer', 'listen')).toEqual(['help.earTrainer.at.listen']);
  });

  it('ft_1_97.AC7 every exercise and every main stage of the map is told that way', () => {
    expect(Object.keys(HELP_LEADS.exercises ?? {}).sort()).toEqual(helpParts('exercises').map((p) => p.id).sort());
    for (const stage of ['notes', 'pulse', 'tempo', 'performance']) expect(helpPartKeys('pieceMap', stage)).toHaveLength(3);
  });
});

describe('what the colours of the notes mean', () => {
  it('ft_1_97.AC3 every topic told of them points at its staff, which the words stand with', () => {
    for (const topic of HELP_WAITS) expect(helpParts(topic).some((part) => part.marks.includes('#staff')), topic).toBe(true);
  });
});

describe('a button found by its words', () => {
  it('ft_1_97.AC3 in either language, also in capitals', () => {
    expect(isLabelOf('Save', 'teacher.save')).toBe(true);
    setLanguage('et');
    expect(isLabelOf('SALVESTA', 'teacher.save')).toBe(true);
    expect(isLabelOf('Salvesta', 'teacher.save')).toBe(true);
    expect(isLabelOf('Lisa', 'teacher.save')).toBe(false);
  });

  it('ft_1_97.AC3 whatever number stands in it, but not a longer text around it', () => {
    expect(isLabelOf('Add 12', 'teacher.notes.add')).toBe(true);
    expect(isLabelOf('Please add 12', 'teacher.notes.add')).toBe(false);
    expect(isLabelOf('Save as', 'teacher.save')).toBe(false);
  });
});
