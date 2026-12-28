/**
 * The topics a finished trainer round counts for, by the trainer and its setting (core_14 rule 2), from
 * `content/curriculum/trainer-topics.json`: the note-name trainer by its step, the ear trainer by one or two notes, the chord
 * from its name by its step, a scale or triad by its shape and mode, the scale switcher, and a passage of First sight by its
 * focus (ft_1_49 rule 11). Every id must be a catalog topic.
 * Pure: no DOM, no engine. Never saved.
 */
import { z } from 'zod';
import type { EarMode } from '../trainer/earTrainer';
import type { Shape, ShapeHand } from '../trainer/shapeTrainer';
import type { KeyMode } from '../editor/key';
import type { TopicId } from './topics';
import { focusId } from '../sight/focus';
import type { SightFocus } from '../sight/passage';

const ids = z.array(z.string().min(1)).min(1);
export const trainerTopicsSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  noteNames: z.record(z.string().min(1), ids),
  ear: z.object({ single: ids, two: ids }).strict(),
  chords: z.record(z.string().min(1), ids),
  shapes: z.object({ 'scale-major': ids, 'scale-minor': ids, 'triad-major': ids, 'triad-minor': ids }).strict(),
  switcher: ids,
  /** First sight: the topics of every passage, then those its focus adds. */
  sight: z.object({ every: ids, intervals: ids, rhythm: ids, sharps: ids, flats: ids, chromatic: ids, staves: ids, style: ids }).strict(),
}).strict();

export type TrainerTopics = z.infer<typeof trainerTopicsSchema>;

/** A trainer and its setting, as the scene that ends the round knows it. */
export type TrainerSetting =
  | { kind: 'noteNames'; step: string }
  | { kind: 'ear'; mode: EarMode }
  | { kind: 'chords'; step: string }
  | { kind: 'shape'; shape: Shape; mode: KeyMode; fifths: number; hand: ShapeHand }
  | { kind: 'switcher'; hand: ShapeHand }
  | { kind: 'sight'; focus: SightFocus };

/** Validate the table: its shape, and every id a known topic (the unknown ones named). */
export function loadTrainerTopics(json: unknown, topics: ReadonlySet<TopicId>): TrainerTopics {
  const table = trainerTopicsSchema.parse(json);
  const all = [...Object.values(table.noteNames), ...Object.values(table.ear), ...Object.values(table.chords), ...Object.values(table.shapes), table.switcher, ...Object.values(table.sight)].flat();
  const unknown = [...new Set(all.filter((id) => !topics.has(id)))];
  if (unknown.length > 0) throw new Error(`trainer topics: unknown topics: ${unknown.join(', ')}`);
  return table;
}

/** The topics a passage's focus adds: a piece's or any music's none, C major's none. */
function focusTopics(table: TrainerTopics['sight'], focus: SightFocus): readonly TopicId[] {
  switch (focus.kind) {
    case 'intervals': return table.intervals;
    case 'rhythm': return table.rhythm;
    case 'staves': return table.staves;
    case 'style': return table.style;
    case 'key': return [...(focus.fifths > 0 ? table.sharps : focus.fifths < 0 ? table.flats : []), ...(focus.chromatic ? table.chromatic : [])];
    default: return [];
  }
}

/** The ref and topics of a round in this setting, or null when the table has no row for it (the round writes nothing). */
export function trainerRound(table: TrainerTopics, setting: TrainerSetting): { ref: string; topics: readonly TopicId[] } | null {
  const of = (ref: string, topics: readonly TopicId[] | undefined) => (topics ? { ref, topics } : null);
  switch (setting.kind) {
    case 'noteNames': return of(`noteNames:${setting.step}`, table.noteNames[setting.step]);
    case 'ear': return of(`ear:${setting.mode}`, table.ear[setting.mode]);
    case 'chords': return of(`chords:${setting.step}`, table.chords[setting.step]);
    case 'shape': {
      const kind = `${setting.shape}-${setting.mode}` as const;
      return of(`shape:${kind}:${setting.fifths}:${setting.hand}`, table.shapes[kind]);
    }
    case 'switcher': return of(`switcher:${setting.hand}`, table.switcher);
    case 'sight': return of(`sight:${focusId(setting.focus)}`, [...table.sight.every, ...focusTopics(table.sight, setting.focus)]);
  }
}
