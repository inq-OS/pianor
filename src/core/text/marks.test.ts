import { describe, expect, it } from 'vitest';
import { MARK_TIP_KEYS, beatTempo, tempoNote, taughtMarkOf, barsMark, countMark, missesMark, rightMark, lapMark, missMark, nextTempoMark, notInMark, pitchMark, sectionLogChips, tempoMark, rightToMark, timeToMark, metronomeMarkText } from './marks';

describe('the marks said in play instead of words (d312)', () => {
  it('core_22.AC28 a number stands beside the one to reach: a time in seconds, and the right ones of all', () => {
    expect(rightToMark(16, 18, 20)).toBe('✓16 → 18/20');
    expect(timeToMark(3180, 1800)).toBe('3.2 → 1.8 s');
  });

  it('a count is a number pair', () => {
    expect(countMark(3, 5)).toBe('3/5');
    // a result carries its ✓ and mistakes their ✗: "4/4" and "4/4 ×2" read as time signatures
    expect(rightMark(4, 4)).toBe('✓4/4');
    expect(missesMark(2)).toBe('✗2');
  });

  it('a tempo about to change stands with the one that comes, a steady one alone', () => {
    expect(nextTempoMark(60, 64.8)).toBe('♩60→65');
    expect(nextTempoMark(60)).toBe('♩60');
    expect(nextTempoMark(60, 60.2)).toBe('♩60');
  });

  it('a wrong key names its reason as a mark with the way the played key lay', () => {
    expect(pitchMark('wrong-octave', 'higher')).toBe('8▲');
    expect(pitchMark('wrong-octave', 'lower')).toBe('8▼');
    expect(pitchMark('neighbour-key', 'higher')).toBe('½▲');
    expect(pitchMark('neighbour-key', 'lower')).toBe('½▼');
    expect(pitchMark('wrong-letter', 'lower')).toBe('▼');
  });

  it('with no staff a wrong key names the awaited note and the played one, so the arrow is never read alone', () => {
    expect(missMark({ midi: 65, expectedMidi: 64, reason: 'neighbour-key', direction: 'higher' }, 'B')).toBe('E✓ F✗ ½▲');
    expect(missMark({ midi: 55, expectedMidi: 64, reason: 'wrong-letter', direction: 'lower' }, 'B')).toBe('E✓ G✗ ▼');
    // an octave off has one letter: the mark says the rest
    expect(missMark({ midi: 72, expectedMidi: 60, reason: 'wrong-octave', direction: 'higher' }, 'B')).toBe('C✓ 8▲');
    // the letter naming of the player
    expect(missMark({ midi: 71, expectedMidi: 72, reason: 'neighbour-key', direction: 'lower' }, 'H')).toBe('C✓ H✗ ½▼');
  });

  it('a key not in the answer is crossed', () => {
    expect(notInMark('C#')).toBe('C#✗');
  });

  it('laps, tempo and a section log are marks and numbers, a tempo change with an arrow, never the play sign', () => {
    expect(lapMark(2)).toBe('↻2');
    expect(tempoMark(77)).toBe('♩77');
    expect(tempoMark(77, true)).toBe('♩77▲');
    expect(sectionLogChips({ laps: 4, clean: 2, from: 60, to: 66 })).toEqual(['↻4', '✓2', '♩60→66']);
    expect(barsMark(3, 6)).toBe('3-6');
    expect(barsMark(3, 3)).toBe('3');
  });

  it('core_09.AC74 marks a tempo in the note of the beat: a dotted quarter in 6/8, a half in 2/2, an eighth in 3/8', () => {
    expect([tempoNote(1), tempoNote(1.5), tempoNote(2), tempoNote(0.5)]).toEqual(['♩', '♩·', '\u{1D15E}', '♪']);
    // the tempo is kept in quarters: 90 quarters a minute are 60 dotted quarters
    expect(beatTempo(90, 1.5)).toBe(60);
    expect(beatTempo(100, 1.5)).toBe(67);
    expect(tempoMark(90, false, 1.5)).toBe('♩·60');
    expect(tempoMark(120, true, 2)).toBe('\u{1D15E}60▲'); // a half note
    expect(tempoMark(60, false, 0.5)).toBe('♪120');
    expect(tempoMark('-', false, 1.5)).toBe('♩·-');
    expect(sectionLogChips({ laps: 4, clean: 2, from: 90, to: 99 }, 1.5)).toEqual(['↻4', '✓2', '♩·60→66']);
    expect(tempoMark(77, false, 1)).toBe('♩77');
  });

  it('d312 the 8 and the ½ are taught once by a tip in words, a wrong letter needs none', () => {
    expect(taughtMarkOf('wrong-octave')).toBe('octave');
    expect(taughtMarkOf('neighbour-key')).toBe('half');
    expect(taughtMarkOf('wrong-letter')).toBeNull();
    expect(MARK_TIP_KEYS).toEqual({ octave: 'marks.octaveTip', half: 'marks.halfTip', shift: 'marks.shiftTip' });
  });

  it('ft_1_35 rule 15 writes the pass tempo as a metronome mark, in the beat\'s note', () => {
    expect(metronomeMarkText(84)).toBe('♩ = 84');
    expect(metronomeMarkText(90, 1.5)).toBe('♩· = 60');
  });
});
