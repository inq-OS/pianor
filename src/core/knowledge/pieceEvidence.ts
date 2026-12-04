/**
 * Evidence from a piece play (core_14 rule 2): one record per whole play or section play, its topics those of the bars played
 * (`pieceTopics.ts`), its items the notes asked and its first tries the notes right the first time. A piece's notes have no
 * answer time, so a piece record has none. Rhythm topics come only from Tempo plays (Wait mode does not judge rhythm,
 * program-curriculum section 5). The first whole play kept while core_12 says the piece is retained ends its ref in
 * `RETAINED_MARK`, which the ladder's proficient and the repertoire axis read. Pure: no DOM, no engine.
 */
import type { Curriculum } from '../curriculum/curriculum';
import { pieceStatus, type EvaluationRules } from '../curriculum/evaluate';
import type { PlayResult } from '../curriculum/play';
import type { PieceId } from '../contracts';
import type { BarPlay } from '../progression/practiceLog';
import type { Evidence } from './evidence';
import type { Knowledge } from './knowledge';
import { byTopic, tempoOnly, type PieceTopicTable } from './pieceTopics';
import type { TopicId } from './topics';

/** The end of a piece record's ref when the play first makes the piece retained; `knowledge.json` names the same. */
export const RETAINED_MARK = '#retained';

/**
 * One play's record (core_14.AC3): `bars` are the bars of one play of one piece, as the practice log keeps them (by written
 * bar); `barTopics` the piece version's topics by bar. A whole play's ref is the piece id, a section's adds its first and
 * last bar (0-based, as the log keeps them). null when nothing was asked or no bar has a topic.
 */
export function pieceEvidence(
  bars: readonly BarPlay[],
  barTopics: readonly (readonly TopicId[])[],
  table: PieceTopicTable,
  options: { readonly retained?: boolean } = {},
): Evidence | null {
  const last = bars.at(-1);
  if (!last) return null;
  const tempo = bars.every((b) => b.mode === 'tempo');
  const topics = [...new Set(bars.flatMap((b) => barTopics[b.bar] ?? []))].filter((t) => tempo || !tempoOnly(table, t)).sort(byTopic);
  const items = bars.reduce((n, b) => n + b.notes, 0);
  const firstTry = bars.reduce((n, b) => n + Math.min(b.firstTry, b.notes), 0);
  if (items === 0 || topics.length === 0) return null;
  const section = last.section;
  const ref = section ? `${last.pieceId}:${section.first}-${section.last}` : `${last.pieceId}${options.retained ? RETAINED_MARK : ''}`;
  return { at: last.at, topics, source: 'piece', ref, items, firstTry };
}

/** Whether core_12 says the piece is retained over these plays (oldest first), on the day of the last. */
function retainedOver(plays: readonly PlayResult[], piece: PieceId, rules: EvaluationRules, curriculum: Pick<Curriculum, 'base' | 'pieces'> | null): boolean {
  const today = plays.at(-1)?.day;
  if (today === undefined) return false;
  const cp = curriculum?.pieces.find((p) => p.piece === piece) ?? { piece, deadline: today, priority: 0 };
  return pieceStatus(cp, plays, today, { base: curriculum?.base ?? rules.base }, rules).retained;
}

/**
 * Whether a whole play kept now, the last of `plays` (one piece's whole plays, oldest first, as `playResultsFromLog` gives
 * them), takes the retained mark: core_12 says the piece is retained over these plays and the player's knowledge keeps no
 * record with the mark yet. So the first play kept while the piece is retained is marked, also when the play that first made
 * it retained wrote no record (note names shown, a failed save). The expected level is the piece's in the player's
 * curriculum; `AX-3 provisional:` a piece not in it is measured at core_12's base with no priority, as the consistency bonus is.
 */
export function marksRetained(
  plays: readonly PlayResult[],
  piece: PieceId,
  rules: EvaluationRules,
  knowledge: Pick<Knowledge, 'evidence'>,
  curriculum: Pick<Curriculum, 'base' | 'pieces'> | null = null,
): boolean {
  const mark = `${piece}${RETAINED_MARK}`;
  if (knowledge.evidence.some((e) => e.ref === mark)) return false;
  return retainedOver(plays.filter((p) => p.piece === piece), piece, rules, curriculum);
}
