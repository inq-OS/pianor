/**
 * Her hands round the chalice's stem, as they are seen from the sea (`pierStatue.ts`): posed after a model of a real hand, laid in
 * the carver's flat planes and drawn for this one view. The letters are the carver's tones (`CARVED`); a hash is the dark
 * between two fingers. `x` and `y` are the upper left corner in the picture.
 */
export const NEAR_HAND = { x: 334, y: 132, rows: [
  '.............ffecc',
  '.........ffffffdbbbaa',
  '........efffff#######',
  '.......eee####ffcbcbb',
  '......eeeff###febbbbaa',
  '.....eeeefff##########',
  '......dddde#####edcba',
  '.......ddf#ffffcdcbba',
  '........cf##ffecccbaa',
  '.........c##########',
  '..........#ffffddcab',
  '...........eed',
] } as const;
export const FAR_HAND = { x: 342, y: 149, rows: [
  '...#',
  '..##ffffffecbaa',
  '...##fffefdcaaab',
  '....###########bb',
  '...fffffffdbaaabb',
  '..fefffedecbaaaa',
  '...###########a',
  '...ffffffeedba',
  '...fffffecdcb',
  '.....##ddbcba',
  '.....ff#aaaa',
  '.......edbc',
] } as const;
