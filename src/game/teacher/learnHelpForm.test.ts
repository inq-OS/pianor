// Covers ft_1_64.AC9, ft_1_65.AC10, ft_1_35.AC8: the teacher's switches for Pulse's help click, the book's tidy card and the Tempo layer's aids and numbers.
import { afterEach, describe, expect, it } from 'vitest';
import { PULSE_RULES } from '../../core/learn/pulse';
import { setLanguage } from '../../core/text/language';
import { t } from '../../core/text/strings';
import { CONCEPT_RULES } from '../../core/exchange/concept';
import { DEFAULT_LEARN_SETTINGS, learnSettingsSchema } from '../../core/learn/progress';
import { AUTOTRAIN_AIDS, AUTOTRAIN_BOUNDS, AUTOTRAIN_RULES, autotrainRulesFor } from '../../core/autotrain/rules';
import {
  canStepLapNumber, clearLapNumber, LAP_NUMBERS, stepLapNumber, canStepTempoNumber, clearTempoNumber, helpChanged, helpOn, learnHelpChanged, learnHelpNote, learnHelpPages, LEARN_HELP_LINES, shownTempoNumber, setLearnHelp,
  clearNavKeys, navKeysOf, setNavKeys, PIANO_STAVES, pianoStavesOf, setPianoStaves, setTeacherCounts, stepTempoNumber, TEACHER_COUNTS, teacherCountsOf, TEMPO_NUMBERS, tempoNumberShown, tempoNumberText,
} from './learnHelpForm';

const HELP_AFTER = PULSE_RULES.helpAfter;
const LIVE = { ...AUTOTRAIN_RULES };
afterEach(() => { PULSE_RULES.helpAfter = HELP_AFTER; Object.assign(AUTOTRAIN_RULES, LIVE); setLanguage('en'); });

describe('the teacher\'s Learn help page', () => {
  it('ft_1_64.AC9 has the help click on unless the teacher turns it off, and an on leaves it out of the save', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'pulseClick')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pulseClick', false);
    expect(off.pulseHelp).toBe(false);
    expect(helpOn(off, 'pulseClick')).toBe(false);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, off)).toBe(true);
    const on = setLearnHelp(off, 'pulseClick', true);
    expect('pulseHelp' in on).toBe(false);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, on)).toBe(false);
    // the player's other learning settings stay as they were
    expect(setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pulseLoop', false)).toEqual({ ...DEFAULT_LEARN_SETTINGS, pulseLoop: false });
    expect(setLearnHelp({ ...DEFAULT_LEARN_SETTINGS, stepBars: 2 }, 'pulseClick', false).stepBars).toBe(2);
  });

  it('ft_1_64.AC9 says under the help click how many uneven runs bring it, as the rules have it now, in both languages', () => {
    PULSE_RULES.helpAfter = 5;
    expect(learnHelpNote('pulseClick')).toContain('After 5 uneven runs');
    PULSE_RULES.helpAfter = 1;
    expect(learnHelpNote('pulseClick')).toContain('After 1 uneven run,');
    setLanguage('et');
    PULSE_RULES.helpAfter = 4;
    expect(learnHelpNote('pulseClick')).toContain('Pärast 4 ebaühtlast katset');
  });

  it('ft_1_32.AC29 loops a missed note unless the teacher turns it off for the player, with its numbers as the rules have them', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'noteLoop')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'noteLoop', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, noteLoop: false });
    expect(setLearnHelp(off, 'noteLoop', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    expect(learnHelpNote('noteLoop')).toContain('missed 2 times in a row repeats until right 2 times, 6 tries at most');
    expect(learnHelpNote('noteLoop')).toContain('hardest bar after 5 fails (long: 3)'); // ft_1_32.AC33
    setLanguage('et');
    expect(learnHelpNote('noteLoop')).toContain('2 korda järjest vale noot');
  });

  it.each(['en', 'et'] as const)('ft_1_64.AC17 the pages of the loops have room for each line\'s name and for what it does, %s', (language) => {
    setLanguage(language);
    // a page holds 7 lines of 25 letters down its left and as many down its right, the switches' rows among them
    const room = 25, rows = 7;
    const wrapped = (text: string) => text.split(' ').reduce<string[]>((lines, word) => {
      const last = lines.at(-1);
      return last !== undefined && last.length + 1 + word.length <= room ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word];
    }, []).length;
    for (const { entries } of learnHelpPages(rows).filter((page) => page.part === 'notes' || page.part === 'learn')) {
      const aids = entries.flatMap((e) => ('aid' in e ? [e.aid] : []));
      for (const aid of aids) expect(t(`teacher.learnHelp.line.${aid}`).length, aid).toBeLessThanOrEqual(room);
      const notes = aids.map((aid) => wrapped(learnHelpNote(aid)!)), left = rows - entries.length;
      expect(notes).toHaveLength(2);
      expect(Math.max(...notes)).toBeLessThanOrEqual(left);
    }
  });

  it('core_22.AC28 the note trainer shows what the next level waits for unless the teacher turns it off for the player', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'waitSign')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'waitSign', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, waitSign: false });
    expect(setLearnHelp(off, 'waitSign', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('core_21.AC48 made tunes carry slurs and swells unless the teacher turns them off for the player', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'madeSigns')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'madeSigns', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, madeSigns: false });
    expect(setLearnHelp(off, 'madeSigns', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_32.AC31 a new piece is heard once unless the teacher turns it off for the player', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'hearFirst')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'hearFirst', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, hearFirst: false });
    expect([helpChanged(off, 'hearFirst'), learnHelpChanged(DEFAULT_LEARN_SETTINGS, off)]).toEqual([true, true]);
    expect(setLearnHelp(off, 'hearFirst', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    expect(learnHelpNote('hearFirst')).toContain('played whole');
  });

  it('ft_1_65.AC10 has the tidy card on unless the teacher turns it off for the player, the other aid kept', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'tidyCard')).toBe(true);
    const off = setLearnHelp(setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pulseClick', false), 'tidyCard', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, pulseHelp: false, tidyCard: false });
    expect(setLearnHelp(off, 'tidyCard', true)).toEqual({ ...DEFAULT_LEARN_SETTINGS, pulseHelp: false });
    expect(learnHelpNote('tidyCard')).toContain('Over 20 pieces');
  });

  it('ft_1_90.AC20 the way round by the piano is on, on as many staves as the student reads, unless the teacher sets it', () => {
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'pianoKeys'), pianoStavesOf(DEFAULT_LEARN_SETTINGS)]).toEqual([true, null]);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pianoKeys', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, pianoKeys: false });
    expect(setLearnHelp(off, 'pianoKeys', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    expect(PIANO_STAVES).toEqual([null, 1, 2, 3, 4]);
    const two = setPianoStaves(DEFAULT_LEARN_SETTINGS, 2);
    expect(two).toEqual({ ...DEFAULT_LEARN_SETTINGS, pianoStaves: 2 });
    expect([learnHelpChanged(DEFAULT_LEARN_SETTINGS, two), setPianoStaves(two, null)]).toEqual([true, DEFAULT_LEARN_SETTINGS]);
  });

  it('ft_1_90.AC26 the keys for the menus are the standard ones until the teacher sets others, and can be the standard ones again', () => {
    const ez = { low: 36, high: 96 };
    expect((['call', 'back', 'next'] as const).map((key) => navKeysOf(DEFAULT_LEARN_SETTINGS, key, ez))).toEqual([[36, 38], [36], [96]]);
    const own = setNavKeys(setNavKeys(DEFAULT_LEARN_SETTINGS, 'call', ez, [39, 37])!, 'back', ez, [96])!;
    expect(own).toEqual({ ...DEFAULT_LEARN_SETTINGS, navKeys: { call: [37, 39], back: 96, next: 36 } });
    expect(learnSettingsSchema.parse(own)).toEqual(own);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, own)).toBe(true);
    expect(setNavKeys(own, 'call', ez, [60])).toBeNull();
    expect(clearNavKeys(clearNavKeys(own, 'back', ez), 'call', ez)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('core_26.AC6 the next piece is suggested unless the teacher turns it off for the player', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'suggest')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'suggest', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, suggest: false });
    expect(setLearnHelp(off, 'suggest', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_52.AC6 the oak spirit\'s new questions are switched per player: only a choice unlike the System config\'s value is kept', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'conceptExchange', false);
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'conceptExchange'), helpOn(off, 'conceptExchange'), helpChanged(off, 'conceptExchange')]).toEqual([true, false, true]);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, conceptExchange: false });
    expect(setLearnHelp(off, 'conceptExchange', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    CONCEPT_RULES.on = 0;
    try {
      expect(setLearnHelp(DEFAULT_LEARN_SETTINGS, 'conceptExchange', true)).toEqual({ ...DEFAULT_LEARN_SETTINGS, conceptExchange: true });
      expect([helpOn(DEFAULT_LEARN_SETTINGS, 'conceptExchange'), helpChanged(DEFAULT_LEARN_SETTINGS, 'conceptExchange')]).toEqual([false, false]);
    } finally {
      CONCEPT_RULES.on = 1;
    }
  });

  it('ft_1_72.AC10 the transposing trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'transpose', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, transpose: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'transpose'), helpOn(off, 'transpose')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'transpose', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_75.AC6 the endings trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'ending', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, ending: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'ending'), helpOn(off, 'ending')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'ending', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_76.AC6 the major and minor trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'modes', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, modes: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'modes'), helpOn(off, 'modes')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'modes', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_81.AC17 the backing tracks are there unless the teacher turns them off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'backing', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, backing: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'backing'), helpOn(off, 'backing')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'backing', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_77.AC6 the steady-beat trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'steady', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, steady: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'steady'), helpOn(off, 'steady')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'steady', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_92.AC6 the notes-by-ear trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'byEar', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, byEar: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'byEar'), helpOn(off, 'byEar')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'byEar', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_91.AC6 the joining-notes trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'joined', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, joined: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'joined'), helpOn(off, 'joined')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'joined', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_96.AC6 the slow-pace trainer stands among the exercises unless the teacher turns it off for the player', () => {
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'slow', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, slow: false });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'slow'), helpOn(off, 'slow')]).toEqual([true, false]);
    expect(setLearnHelp(off, 'slow', true)).toEqual(DEFAULT_LEARN_SETTINGS);
  });

  it('ft_1_78.AC7 the rhythm trainer, and the numbers of its beats, are switched off for the player one by one', () => {
    for (const line of ['rhythm', 'rhythmCount'] as const) {
      const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, line, false);
      expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, [line]: false });
      expect([helpOn(DEFAULT_LEARN_SETTINGS, line), helpOn(off, line)]).toEqual([true, false]);
      expect(setLearnHelp(off, line, true)).toEqual(DEFAULT_LEARN_SETTINGS);
    }
  });

  it('core_03.AC7 the laps of marked bars: the count and the slower offer switched, and their numbers set, for one player only', () => {
    const off = setLearnHelp(setLearnHelp(DEFAULT_LEARN_SETTINGS, 'lapCount', false), 'lapSlower', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, laps: { count: false, slower: false } });
    expect([helpOn(DEFAULT_LEARN_SETTINGS, 'lapCount'), helpOn(off, 'lapCount'), helpOn(off, 'lapSlower')]).toEqual([true, false, false]);
    const mine = stepLapNumber(off, 'inRow', 1);
    expect(mine.laps).toEqual({ count: false, slower: false, inRow: 4 });
    expect(learnHelpChanged(off, mine)).toBe(true);
    // back to on and blank leaves nothing in the save
    expect(setLearnHelp(setLearnHelp(clearLapNumber(mine, 'inRow'), 'lapCount', true), 'lapSlower', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    // the ends of the range
    expect([canStepLapNumber({ ...mine, laps: { inRow: 2 } }, 'inRow', -1), canStepLapNumber({ ...mine, laps: { slowerAfter: 10 } }, 'slowerAfter', 1)]).toEqual([false, false]);
    expect(learnHelpPages(8).find((page) => page.part === 'laps')?.entries).toHaveLength(2 + LAP_NUMBERS.length);
  });

  it('ft_1_67.AC4 sets the player\'s lowest counting medal over the student\'s, or leaves it to the student, and says it changed', () => {
    expect(TEACHER_COUNTS).toEqual([null, 'gold', 'silver', 'bronze']);
    expect(teacherCountsOf(DEFAULT_LEARN_SETTINGS)).toBeNull();
    const set = setTeacherCounts({ ...DEFAULT_LEARN_SETTINGS, performanceCounts: 'bronze' }, 'gold');
    expect([teacherCountsOf(set), set.performanceCounts]).toEqual(['gold', 'bronze']);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, set)).toBe(true);
    const back = setTeacherCounts(set, null);
    expect('teacherCounts' in back).toBe(false);
  });
});

describe('the Tempo layer on the teacher\'s Learn help page (ft_1_35 rule 18)', () => {
  it('ft_1_35.AC8 has a Yes and No line for every aid of the layer, on unless the teacher turns it off for that player only', () => {
    for (const aid of AUTOTRAIN_AIDS) expect(LEARN_HELP_LINES).toContain(aid);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'walk', false);
    expect(off.autotrain).toEqual({ aids: { walk: false } });
    expect(helpOn(off, 'walk')).toBe(false);
    expect(autotrainRulesFor(off).aids.walk).toBe(false);
    expect(autotrainRulesFor(DEFAULT_LEARN_SETTINGS).aids.walk).toBe(true);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, off)).toBe(true);
    // on again leaves nothing of the Tempo map in the save
    expect(setLearnHelp(off, 'walk', true)).toEqual(DEFAULT_LEARN_SETTINGS);
    expect(learnHelpNote('walk')).toBeNull();
  });

  it('ft_1_35.AC8 a number set for one player changes the rules for that player only; blank shows the live System config value', () => {
    AUTOTRAIN_RULES.fixLaps = 3;
    expect(shownTempoNumber(DEFAULT_LEARN_SETTINGS, 'fixLaps')).toBe(3);
    const mine = stepTempoNumber(DEFAULT_LEARN_SETTINGS, 'fixLaps', 1);
    expect(mine.autotrain).toEqual({ numbers: { fixLaps: 4 } });
    expect(autotrainRulesFor(mine).fixLaps).toBe(4);
    expect(autotrainRulesFor(DEFAULT_LEARN_SETTINGS).fixLaps).toBe(3);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, mine)).toBe(true);
    // back to blank: the live value again, nothing kept
    expect(clearTempoNumber(mine, 'fixLaps')).toEqual(DEFAULT_LEARN_SETTINGS);
    // a share steps on its grid
    expect(stepTempoNumber(DEFAULT_LEARN_SETTINGS, 'walkStart', -1).autotrain?.numbers?.walkStart).toBe(0.75);
  });

  it('ft_1_35.AC8 a number is kept within its tunable\'s bounds and its order', () => {
    let s = DEFAULT_LEARN_SETTINGS;
    for (let i = 0; i < 40; i++) s = stepTempoNumber(s, 'struggleBars', 1);
    expect(s.autotrain?.numbers?.struggleBars).toBe(AUTOTRAIN_BOUNDS.struggleBars.max);
    expect(canStepTempoNumber(s, 'struggleBars', 1)).toBe(false);
    for (let i = 0; i < 40; i++) s = stepTempoNumber(s, 'tempoStep', -1);
    expect(s.autotrain?.numbers?.tempoStep).toBe(AUTOTRAIN_BOUNDS.tempoStep.min);
    // silver stays above bronze: bronze cannot pass it
    let m = DEFAULT_LEARN_SETTINGS;
    for (let i = 0; i < 40; i++) m = stepTempoNumber(m, 'bronzeFrom', 1);
    expect(m.autotrain?.numbers?.bronzeFrom).toBeCloseTo(AUTOTRAIN_RULES.silverFrom - 0.01);
    expect(autotrainRulesFor(m).bronzeFrom).toBeLessThan(autotrainRulesFor(m).silverFrom);
    // a number out of its bounds in a save reads within them
    expect(autotrainRulesFor({ autotrain: { numbers: { fixLaps: 99 } } }).fixLaps).toBe(AUTOTRAIN_BOUNDS.fixLaps.max);
  });

  it('ft_1_35.AC8 writes shares and the step in percent, and lays out a page for each part, the numbers on as many as they take', () => {
    expect(tempoNumberText('slowBy', 0.05)).toBe('5%');
    expect(tempoNumberText('tempoStep', 5)).toBe('5%');
    expect(tempoNumberText('fixLaps', 2)).toBe('2');
    expect(tempoNumberShown('fixLaps', 2)).toBe('2 laps');
    expect(tempoNumberShown('holdPasses', 1)).toBe('1 pass');
    expect(tempoNumberShown('struggleBars', 3)).toBe('3 bars');
    expect(tempoNumberShown('slowBy', 0.05)).toBe('5%');
    expect(helpChanged({} as never, 'walk')).toBe(false);
    expect(helpChanged(setLearnHelp({} as never, 'walk', false), 'walk')).toBe(true);
    expect(learnHelpPages(20).map((p) => p.part)).toEqual(['notes', 'learn', 'counts', 'book', 'made', 'stand', 'playing', 'rhythm', 'band', 'laps', 'piano', 'keys', 'tempo', 'numbers']);
    // Performance's lowest counting medal has a page of its own, as Pulse's two aids leave no room for its words (ft_1_67 rule 5)
    expect(learnHelpPages(20)[2]!.entries).toContainEqual({ counts: true });
    const short = learnHelpPages(8);
    expect(short.map((p) => p.part)).toEqual(['notes', 'learn', 'counts', 'book', 'made', 'stand', 'playing', 'rhythm', 'band', 'laps', 'piano', 'keys', 'tempo', 'numbers', 'numbers']);
    expect(short.slice(13).map((p) => p.entries.length)).toEqual([6, 6]);
    expect(short.flatMap((p) => p.entries).filter((e) => 'number' in e)).toHaveLength(TEMPO_NUMBERS.length);
  });
});
