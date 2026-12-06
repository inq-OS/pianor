/**
 * What the studio's start page shows (ft_1_43 rule 1): the teacher's lessons and the shipped lessons to copy, each as its
 * name and its steps in order, a symbol for each step's kind before its word (symbols lead, words follow, d312's spirit on a
 * page for the teacher). Pure: no DOM.
 */
import type { LessonSource, StepKind } from '../core/lessons/source';
import type { Studio } from '../core/studio/studio';

/** One symbol per step kind, the same in every lesson. */
export const STEP_SYMBOL: Readonly<Record<StepKind, string>> = {
  show: '👁', copy: '⧉', pitfall: '⚠', try: '🎹', playAlong: '▶', check: '✓', recap: '↻', listen: '🔊', explain: '💬',
};

export interface LessonRow {
  id: string;
  /** The topic the lesson teaches: its name is the lesson's name. */
  topic: string;
  version: number;
  steps: StepKind[];
  /** A copy: the shipped lesson and version it came from. */
  from?: { lesson: string; version: number };
}

const row = (source: LessonSource): LessonRow => ({ id: source.id, topic: source.topic, version: source.version, steps: source.steps.map((s) => s.kind) });

/** The teacher's lessons, in the order they were made. */
export function myRows(studio: Studio): LessonRow[] {
  return studio.lessons.map((l) => (l.from ? { ...row(l.source), from: l.from } : row(l.source)));
}

/** The shipped lessons, each with the number of copies the studio already holds. */
export function shippedRows(studio: Studio, shipped: readonly LessonSource[]): (LessonRow & { copies: number })[] {
  return shipped.map((s) => ({ ...row(s), copies: studio.lessons.filter((l) => l.from?.lesson === s.id).length }));
}

/** Undo and redo over whole studios (ft_1_43 rule 8): every edit pushes the studio before it. */
export class History {
  private readonly back: Studio[] = [];
  private readonly forward: Studio[] = [];
  constructor(public current: Studio) {}
  get canUndo(): boolean { return this.back.length > 0; }
  get canRedo(): boolean { return this.forward.length > 0; }
  edit(next: Studio): void { this.back.push(this.current); this.forward.length = 0; this.current = next; }
  undo(): void { const prev = this.back.pop(); if (prev) { this.forward.push(this.current); this.current = prev; } }
  redo(): void { const next = this.forward.pop(); if (next) { this.back.push(this.current); this.current = next; } }
}
