import type { HandShare } from '../../core/curriculum/pieceStatistics';
import { t } from '../../core/text/strings';

/** How each hand does, on one line: the notes right the first time, then those on time from Tempo mode, each said once with a number a hand; empty without a number. */
export function handsLine(hands: { readonly right?: HandShare | undefined; readonly left?: HandShare | undefined }): string {
  const row = (key: 'teacher.stats.share' | 'teacher.stats.onTime', value: (share: HandShare) => number | null): string[] => {
    const said = (['right', 'left'] as const).flatMap((hand) => {
      const share = hands[hand], n = share === undefined ? null : value(share);
      return n === null ? [] : [t(`teacher.stats.${hand}`, { n })];
    });
    return said.length === 0 ? [] : [t(key, { hands: said.join(', ') })];
  };
  return [...row('teacher.stats.share', (s) => s.right), ...row('teacher.stats.onTime', (s) => s.onTime)].join('   ');
}
