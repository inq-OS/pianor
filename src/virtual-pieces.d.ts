/**
 * Provided by `tools/vite-pieces.ts`: every piece in content/pieces/ that compiles and passes the linter. A production
 * build leaves the drafts out of the default list and gives their ids in `omittedIds`.
 */
declare module 'virtual:pieces' {
  // An ambient module cannot `import` a relative path (TypeScript resolves it to an error type, which turns every field
  // into `any`), so the types come in through `import()` type queries.
  type Chart = import('./core/chart').Chart;
  type PieceMeta = import('./core/chart').PieceMeta;
  type LessonTies = readonly import('./core/books/lessonTies').LessonTie[];
  /** `lessons`: the lessons a number of an old teaching book leads to (ft_1_59 rule 12). `difficulty` is in points 0 to 100 (d157): from the meta file's confirmed half stars, else the estimator's proposal joined with outside grades (core_08 rule 26). */
  const pieces: { meta: PieceMeta; chart: Chart; difficulty?: number; drawn: boolean; lessons?: LessonTies }[];
  /** Ids of the pieces this build left out (the drafts, in a production build). */
  export const omittedIds: string[];
  /** The approved numbers of the old teaching books that `content/pieces` does not hold (ft_1_59 rule 7), for the shelf: no list of pieces has them. */
  export const bookNumbers: { meta: PieceMeta; chart: Chart; difficulty: number; drawn: boolean; lessons: LessonTies }[];
  export default pieces;
}
