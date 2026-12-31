/**
 * A part of the hidden board (core_25 rule 7) as a page for a person's ears (rule 8): it plays each piece and takes a mark, and
 * says nothing of what was done to it, in its data neither. The copied picks are scored like an agent's marks.
 */
import { createHash } from 'node:crypto';
import type { BoardTune } from './judgeTest.ts';
import { renderEarBoard, soundOf } from './madePairSheet.ts';

/** The sheet as a person needs it: the tempo it is played at, numbered bars, and whole-bar rests written out, so that the hands' bar lines meet. */
function staffOf({ abc, chart }: BoardTune): string {
  const unit = Number(/^L: *1\/(\d+)/m.exec(abc)![1]);
  const first = chart.meterMap[0]!;
  // each hand is written with its own meter changes, so the bar lasts what the last one before it says
  let bar = 0;
  const lines = abc.replace(/^Q:.*$/m, `Q:1/4=${Math.round(chart.tempoMap[0]!.bpm)}`).split('\n').map((line) => {
    if (line.startsWith('V:')) bar = (first.num * unit) / first.den;
    const meter = /^M: *(\d+)\/(\d+)/.exec(line);
    if (meter) bar = (Number(meter[1]) * unit) / Number(meter[2]);
    return /^[A-Za-z]:/.test(line) ? line : line.replace(/\bZ\b/g, `z${bar}`);
  });
  return `%%barnumbers 1\n${lines.join('\n')}`;
}

export function judgePage(tunes: readonly BoardTune[], name: string, abcjsUrl?: string): string {
  const pairs = tunes.map((t) => ({
    id: t.id, abc: staffOf(t), notes: soundOf(t.chart),
    label: [t.style === 'book' ? 'from an old piano book' : t.style, ...(t.cut ? ['it stops before its end'] : []), ...(t.chart.chords ? [`chords: ${t.chart.chords}`] : [])].join('; '),
  }));
  return renderEarBoard(pairs, name, {
    title: `${tunes.length} pieces by ear`,
    search: `A listening board of ${tunes.length} short piano pieces. Some are as their composer wrote them, some have a fault put in. Play each, mark it right or wrong, say where; the picks can be copied back.`,
    ask: `${tunes.length} short pieces. Some are as the composer wrote them, in some a few notes or a chord have been changed; how many is not told. Press Play, listen as you would to a student, and mark whether something in it is wrong. An old or plain piece is not wrong. A piece that stops before its end is cut there on purpose. When done, press Copy picks and send them back to whoever asked you.`,
    fine: 'Sounds right', refuse: 'Something is wrong', marked: ['right', 'wrong'], copied: 'send it back to whoever asked you', maxRefused: null, note: 'Where, and what? (for example: bar 5, a wrong note)',
    store: `judge-board:${name}:${createHash('sha256').update(JSON.stringify(pairs)).digest('hex').slice(0, 12)}`,
  }, abcjsUrl);
}
