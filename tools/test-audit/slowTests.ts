/**
 * Test files left out of the weekly mutation run because they are slow and reach most of the code (docs/testing.md
 * section 12): simulated players, the phrase generator over its whole ladders, every bundled piece or phrase, painted
 * pictures and scanned pages. StrykerJS runs every test that reaches a change again for each change, so these few files
 * took over nine tenths of the time and most areas never finished. They run as always in CI. A new test file of a second
 * or more that plays, makes or reads the whole library belongs here, also when the time goes into loading the file (work
 * outside the tests, which the test times do not show).
 */
export const SLOW_UNDER_MUTATION: readonly string[] = [
  // simulated players and the generators, over whole ladders
  'src/core/autoplay/autotrain.sweep.test.ts', // plays every piece while the file loads
  'src/core/autoplay/sweep.test.ts',
  'src/core/autoplay/validation.test.ts',
  'src/core/autoplay/views.test.ts',
  'src/core/judge/humanPlay.test.ts',
  'src/core/sight/passage.test.ts',
  'src/core/templates/bench.test.ts',
  'src/core/templates/instantiate.property.test.ts',
  'src/core/templates/instantiate.test.ts',
  'src/core/trainer/rhythmMeasure.test.ts',
  'tools/analysis/madePairSheet.test.ts',
  'tools/generate/generate.test.ts',
  // every bundled piece, phrase or doc
  'tests/content/corpus.test.ts', // reads every book piece while the file loads
  'tests/content/exchange.test.ts',
  'tests/content/phrases.test.ts',
  'tests/content/pieceDifficulty.test.ts', // grades every piece while the file loads
  'tests/content/pieceFeatures.test.ts',
  'tests/content/pieceTopics.test.ts',
  'tests/content/pieces.test.ts',
  'tools/docs/lint.test.ts',
  'tools/piece/songs.test.ts',
  'tools/vite-pieces.test.ts',
  // painted pictures and scanned pages, left out of the coverage runs too (package.json)
  'src/game/ui/pixel/keri/*Picture.test.ts',
  'src/game/ui/pixel/keri/puuvaim.test.ts',
  'tools/art/pictureRules.test.ts',
  'tools/import/clean.test.ts',
  'tools/import/clean.realScans.test.ts',
  'tools/import/clean.regression.test.ts',
];
