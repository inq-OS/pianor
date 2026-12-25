/**
 * A part of the hidden board (core_25 rule 7) as a page for a person's ears (rule 8): it plays each piece and takes a mark, and
 * says no more of the pieces than an agent's sheet does. The copied picks are scored like an agent's marks.
 */
import type { BoardTune } from './judgeTest.ts';
import { renderEarBoard, soundOf } from './madePairSheet.ts';

export function judgePage(tunes: readonly BoardTune[], name: string, abcjsUrl?: string): string {
  return renderEarBoard(tunes.map(({ id, style, cut, abc, chart }) => ({ id, abc, notes: soundOf(chart), label: `${style === 'book' ? 'from an old piano book' : style}${cut ? '; it stops before its end' : ''}` })), name, {
    title: `${tunes.length} pieces by ear`,
    search: `A listening board of ${tunes.length} short piano pieces. Some are as their composer wrote them, some have a fault put in. Play each, mark it right or wrong, say where; the picks can be copied back.`,
    ask: `${tunes.length} short pieces. Some are as the composer wrote them, in some a few notes or a chord have been changed; how many is not told. Press Play, listen as you would to a student, and mark whether something in it is wrong. An old or plain piece is not wrong. A piece that stops before its end is cut there on purpose. When done, press Copy picks and paste them in the thread.`,
    fine: 'Sounds right', refuse: 'Something is wrong', maxRefused: null, note: 'Where, and what? (for example: bar 5, a wrong note)',
  }, abcjsUrl);
}
