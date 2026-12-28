// Covers core_09.AC116: a printed bar cut in two by a repeat sign, as MusicXML writers put it.
import { describe, expect, it } from 'vitest';
import { unrollRepeats } from '../chart';
import { musicXmlToChart } from './musicxml';
import { chartToAbc } from './toAbc';

const note = (step: string, beats: number) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${beats}</duration><voice>1</voice></note>`;
const time = (beats: number) => `<attributes><time print-object="no"><beats>${beats}</beats><beat-type>4</beat-type></time></attributes>`;
const start = '<barline location="left"><repeat direction="forward"/></barline>', end = '<barline location="right"><repeat direction="backward"/></barline>';

/** A piece in 3/4 of these measures. */
const read = (measures: readonly string[], attrs = '') => {
  const body = measures.map((m, i) => `<measure number="${i}"${attrs}>${i === 0 ? '<attributes><divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>' : ''}${m}</measure>`).join('');
  const r = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>p</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`, 'cut');
  if (!r.ok) throw new Error(JSON.stringify(r));
  const { chart } = r;
  return { chart, beats: chart.bars.map((b) => (b.endTick - b.startTick) / 480), heard: unrollRepeats(chart).chart.notes.map((n) => n.spelling.step).join(''), written: chartToAbc(chart) };
};
const minuet = [`${start}${note('G', 1)}`, note('C', 3), `${note('D', 2)}${end}`, `${start}${note('A', 1)}`, note('E', 3), `${note('F', 2)}${end}`];

describe('core_09.AC116 repeat signs inside a printed bar, from MusicXML', () => {
  it('keeps the two halves short, whether the score says they are or not', () => {
    for (const attrs of ['', ' implicit="yes"']) {
      const { beats, heard, written } = read(minuet, attrs);
      expect(beats).toEqual([1, 3, 2, 1, 3, 2]);
      expect(heard).toBe('GCDGCDAEFAEF');
      expect(written).toMatchObject({ ok: true, warnings: [] });
    }
  });

  it('takes halves written with time signatures of their own as parts of one bar', () => {
    const { chart, beats } = read([minuet[0]!, minuet[1]!, `${time(2)}${minuet[2]!}`, `${time(1)}${minuet[3]!}`, `${time(3)}${minuet[4]!}`, minuet[5]!]);
    expect(chart.meterMap).toHaveLength(1);
    expect(beats).toEqual([1, 3, 2, 1, 3, 2]);
  });

  it('keeps a pick-up of the second part only', () => {
    const { beats, heard } = read([`${start}${note('C', 3)}`, `${note('D', 3)}${end}`, `${start}${note('A', 1)}`, note('E', 3), `${note('F', 2)}${end}`]);
    expect([beats, heard]).toEqual([[3, 3, 1, 3, 2], 'CDCDAEFAEF']);
  });

  it('still fills a bar read short that no other completes', () => {
    expect(read([note('C', 3), `${note('D', 2)}${end}`, note('E', 3), note('F', 3)]).beats).toEqual([3, 3, 3, 3]);
    expect(read([note('C', 3), note('D', 2), note('A', 1), note('F', 3)]).beats).toEqual([3, 3, 3, 3]);
  });
});
