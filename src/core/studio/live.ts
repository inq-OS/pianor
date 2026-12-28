/**
 * Live mode of the lesson studio (ft_1_43 rule 7): the teacher's window and the student's lesson screen tell each other the
 * step, and what the pen drew over it. This holds the drawings and reads the messages; the windows send and draw them. A
 * stroke's points are parts of the picture's width and height, so both windows draw it at the same place whatever their size.
 * Never saved. Pure: no DOM.
 */
import { z } from 'zod';
import { keptStrokeSchema, PEN_INKS, type KeptStroke, type LessonSource } from '../lessons/source';
import { addBlock, removeBlock, setBlock } from './edit';

const strokeSchema = z.object({ ink: z.enum(PEN_INKS), points: z.array(z.tuple([z.number(), z.number()])).min(1) }).strict();
export type PenStroke = z.infer<typeof strokeSchema>;

/** The drawing over one step; `cleared`, what the last Clear took, until the next stroke. */
const drawingSchema = z.object({ strokes: z.array(strokeSchema), cleared: z.array(strokeSchema).nullable() }).strict();
export type Drawing = z.infer<typeof drawingSchema>;
const NOTHING: Drawing = { strokes: [], cleared: null };

/** Points nearer to each other than this part of the picture's width say nothing more of a line that is kept. */
const NEAR = 0.003;
/** A stroke with only the points its line needs, as it is kept in a lesson. */
export function thinned({ ink, points }: PenStroke): PenStroke {
  const kept: PenStroke['points'] = [];
  points.forEach((p, i) => {
    const last = kept.at(-1);
    if (!last || i === points.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) >= NEAR) kept.push(p);
  });
  return { ink, points: kept };
}

const at = z.number().int().min(0);
const messageSchema = z.discriminatedUnion('type', [
  /** The lesson screen opened, or was loaded again: it is sent the step and the drawings. */
  z.object({ type: z.literal('hello') }).strict(),
  /** Whether the teacher's window is in sight, and so wants pictures. */
  z.object({ type: z.literal('watching'), on: z.boolean() }).strict(),
  /** Go to a step (from the teacher's window). */
  z.object({ type: z.literal('step'), step: at }).strict(),
  /** Where the lesson screen is; `step` = `count` when the lesson is done. `shape`: its height by its width. */
  z.object({ type: z.literal('screen'), step: at, count: at, shape: z.number().positive() }).strict(),
  /** The drawing over a step, from either window. */
  z.object({ type: z.literal('drawing'), step: at, drawing: drawingSchema }).strict(),
  /** The teacher keeps the drawing over a step in the lesson: the lesson screen, which knows where its notes and keys stand, says how. */
  z.object({ type: z.literal('keep'), step: at }).strict(),
  z.object({ type: z.literal('kept'), step: at, strokes: z.array(keptStrokeSchema) }).strict(),
  /** How the lesson screen holds what is drawn over a step: the teacher's window can keep it when that step, or the screen itself, is gone. */
  z.object({ type: z.literal('held'), step: at, held: z.array(z.tuple([z.string(), keptStrokeSchema])) }).strict(),
  /** The teacher ended the lesson: the lesson screen closes. */
  z.object({ type: z.literal('end') }).strict(),
  /** The lesson screen was closed. */
  z.object({ type: z.literal('left') }).strict(),
]);
export type LiveMessage = z.infer<typeof messageSchema>;

/** A message from the other window, or null for anything else. */
export function liveMessage(data: unknown): LiveMessage | null {
  const read = messageSchema.safeParse(data);
  return read.success ? read.data : null;
}

/** What a stroke is known by in both windows. */
const nameOf = (stroke: PenStroke): string => JSON.stringify(stroke);

/** What the pen drew over each step. */
export class LiveBoard {
  private readonly drawings = new Map<number, Drawing>();
  /** The strokes over each step as last kept in the lesson. */
  private readonly kept = new Map<number, string>();

  on(step: number): Drawing {
    return this.drawings.get(step) ?? NOTHING;
  }

  /** The steps drawn over. */
  steps(): number[] {
    return [...this.drawings.keys()];
  }

  add(step: number, stroke: PenStroke): void {
    this.drawings.set(step, { strokes: [...this.on(step).strokes, stroke], cleared: null });
  }

  clear(step: number): void {
    const { strokes } = this.on(step);
    if (strokes.length > 0) this.drawings.set(step, { strokes: [], cleared: strokes });
  }

  canUndo(step: number): boolean {
    const { strokes, cleared } = this.on(step);
    return strokes.length > 0 || cleared !== null;
  }

  /** Brings a cleared drawing back, else takes the last stroke away. */
  undo(step: number): void {
    const { strokes, cleared } = this.on(step);
    this.drawings.set(step, { strokes: cleared ?? strokes.slice(0, -1), cleared: null });
  }

  /** Whether the drawing over `step` has something the lesson has not: a stroke not kept yet, or one kept and taken back. */
  canKeep(step: number): boolean {
    return JSON.stringify(this.on(step).strokes) !== (this.kept.get(step) ?? '[]');
  }

  /** The steps of a lesson of `count` with a stroke that ending it now would lose; one kept and taken back is in the lesson still. */
  unkept(count: number): number[] {
    const lost = (step: number) => {
      const kept = new Set((JSON.parse(this.kept.get(step) ?? '[]') as PenStroke[]).map(nameOf));
      return this.on(step).strokes.some((stroke) => !kept.has(nameOf(stroke)));
    };
    return this.steps().filter((step) => step < count && lost(step)).sort((a, b) => a - b);
  }

  /** Whether a drawing over `step` was kept, whatever was done to it since. */
  wasKept(step: number): boolean {
    return (this.kept.get(step) ?? '[]') !== '[]';
  }

  /** The drawing over `step` is in the lesson as it stands. */
  keep(step: number): void {
    this.kept.set(step, JSON.stringify(this.on(step).strokes));
  }

  /** The other window's drawing over `step`, in place of this one's. */
  take(step: number, drawing: Drawing): void {
    this.drawings.set(step, drawing);
  }
}

/** How strokes are held to the notes and keys of the picture in sight; null while there is none. */
export type HoldStrokes = (strokes: readonly PenStroke[]) => KeptStroke[] | null;

/**
 * The strokes over each step as they were held to its notes when they were drawn: by the time the drawing is kept the step may
 * show another root or another page.
 */
export class HeldStrokes {
  private readonly steps = new Map<number, Map<string, KeptStroke>>();
  /** What holds each stroke of a step, by its place in the drawing and its start: a stroke stays with the notes it was begun on. */
  private readonly begun = new Map<number, Map<string, HoldStrokes>>();

  /** Holds what was just drawn over the step in sight, and forgets what was taken away for good. */
  drawn(step: number, { strokes, cleared }: Drawing, hold: HoldStrokes): void {
    const was = this.steps.get(step), now = new Map<string, KeptStroke>(), wasBy = this.begun.get(step), nowBy = new Map<string, HoldStrokes>();
    [...strokes, ...(cleared ?? [])].forEach((stroke, i) => {
      const name = nameOf(stroke), start = `${i} ${nameOf({ ink: stroke.ink, points: stroke.points.slice(0, 1) })}`, by = wasBy?.get(start) ?? hold;
      const held = was?.get(name) ?? by([thinned(stroke)])?.[0];
      nowBy.set(start, by);
      if (held) now.set(name, held);
    });
    this.steps.set(step, now);
    this.begun.set(step, nowBy);
  }

  /** The strokes over `step` with how each is held, for the other window. */
  of(step: number): [string, KeptStroke][] {
    return [...this.steps.get(step) ?? []];
  }

  /** The other window's strokes over `step`; one held before stays as it was, since a screen opened again may show another root. */
  take(step: number, held: readonly [string, KeptStroke][]): void {
    const was = this.steps.get(step);
    this.steps.set(step, new Map(held.map(([name, stroke]) => [name, was?.get(name) ?? stroke])));
  }

  /** The drawing as the lesson keeps it; null when a stroke of it is held to nothing yet. */
  kept(step: number, drawing: Drawing, hold: HoldStrokes): KeptStroke[] | null {
    this.drawn(step, drawing, hold);
    const held = drawing.strokes.flatMap((stroke) => this.steps.get(step)!.get(nameOf(stroke)) ?? []);
    return held.length === drawing.strokes.length ? held : null;
  }
}

/** The notes and words of a step meant for the teacher alone, without the empty ones. */
export function notesFor(lesson: LessonSource, step: number): string[] {
  return (lesson.steps[step]?.blocks ?? []).flatMap((b) => ((b.type === 'note' || (b.type === 'say' && b.teacherOnly)) && b.text !== '…' ? [b.text] : []));
}

/** The strokes kept in step `step`. */
export const keptIn = (lesson: LessonSource, step: number): readonly KeptStroke[] => lesson.steps[step]?.blocks.flatMap((b) => (b.type === 'drawing' && !b.teacherOnly ? b.strokes : [])) ?? [];

/** The lesson with `strokes` as the drawing of step `step`; none takes it out. */
export function keepDrawing(lesson: LessonSource, step: number, strokes: readonly KeptStroke[]): LessonSource {
  if (!lesson.steps[step]) return lesson;
  const { blocks } = lesson.steps[step], held = blocks.findIndex((b) => b.type === 'drawing' && !b.teacherOnly), block = blocks[held];
  if (strokes.length === 0) return block ? removeBlock(lesson, step, held) : lesson;
  return block?.type === 'drawing' ? setBlock(lesson, step, held, { ...block, strokes: [...strokes] }) : addBlock(lesson, step, { type: 'drawing', strokes: [...strokes] });
}
