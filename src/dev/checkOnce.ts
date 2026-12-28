/** A piece's texts as the preview page holds them; `folder` null for the scratch piece. */
export interface PieceTexts {
  readonly folder: string | null;
  readonly abc: string;
  readonly meta: string;
}

/**
 * `check` that remembers its last answer for each piece: the page lists every piece with its check at every edit, and only
 * the edited one has changed. Checking the whole book anew took longer with every piece that joined it.
 */
export function checkOnce<T>(check: (piece: PieceTexts) => T): (piece: PieceTexts) => T {
  const last = new Map<string | null, { abc: string; meta: string; answer: T }>();
  return ({ folder, abc, meta }) => {
    const known = last.get(folder);
    if (known && known.abc === abc && known.meta === meta) return known.answer;
    const answer = check({ folder, abc, meta });
    last.set(folder, { abc, meta, answer });
    return answer;
  };
}
