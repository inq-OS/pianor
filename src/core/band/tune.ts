/**
 * A tune of the student's band (ft_1_83): one file with the four jobs of a band, each written at two levels, which is cut into
 * one-hand pieces, a piece for each part. So a part is read, learned, judged and paid as any piece is. Pure.
 */
import { z } from 'zod';
import { pieceMetaSchema, pieceTitlesSchema, type PieceMeta } from '../chart/schema.ts';
import { strings } from '../text/strings.ts';
import { stringsEt } from '../text/strings.et.ts';

/** What there is to do in a band (ft_1_83 rule 2), from the highest to the lowest. */
export const JOBS = ['tune', 'second', 'chords', 'bass'] as const;
export type Job = (typeof JOBS)[number];
/** The first part of a job, and the one it grows into. */
export const FULLNESS = ['plain', 'full'] as const;
export type Fullness = (typeof FULLNESS)[number];

/** A part as its voice is called in a tune's file: `bass`, `bass-full`. */
export type PartId = Job | `${Job}-full`;
export const PARTS: readonly PartId[] = JOBS.flatMap((job): PartId[] => [job, `${job}-full`]);
export const partOf = (job: Job, fullness: Fullness): PartId => (fullness === 'full' ? `${job}-full` : job);
export const jobOf = (part: PartId): Job => part.replace(/-full$/, '') as Job;

/** The hand that plays a job, and the keys its part keeps to: the bass never crosses the chords, and the tune has the room over both. */
export const JOB_PLACE: Readonly<Record<Job, { readonly hand: 'RH' | 'LH'; readonly low: number; readonly high: number }>> = {
  tune: { hand: 'RH', low: 60, high: 84 },
  second: { hand: 'RH', low: 55, high: 79 },
  chords: { hand: 'LH', low: 48, high: 64 },
  bass: { hand: 'LH', low: 36, high: 55 },
};

export const bandTuneMetaSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: pieceMetaSchema.shape.id,
  title: z.string().min(1),
  titles: pieceTitlesSchema.optional(),
  composer: z.string().min(1).optional(),
  status: pieceMetaSchema.shape.status,
  /** The level each part is linted against, a piece's `level`. */
  levels: z.record(z.enum(PARTS as [PartId, ...PartId[]]), z.int().positive()),
  phrases: pieceMetaSchema.shape.phrases,
  /** The chords every part fits, bar by bar, as a piece's `chords`. */
  chords: z.string().min(1),
  styles: z.array(z.string()).min(1),
  source: z.string().min(1),
  license: z.string().min(1),
});
export type BandTuneMeta = z.infer<typeof bandTuneMetaSchema>;

/** The piece a part is. */
export const partPieceId = (tune: string, part: PartId): string => `${tune}-${part}`;

/** The ABC of one part alone: the header without its title and that voice, every other line left empty so an error keeps its line. */
export function partAbc(abc: string, part: PartId): string {
  let voice: string | null = null;
  return abc.split('\n').map((line) => {
    const field = /^\s*V:\s*(\S+)(.*)$/.exec(line);
    if (field) {
      voice = field[1]!;
      return voice === part ? `V:${JOB_PLACE[jobOf(part)].hand}${field[2]}` : '';
    }
    if (/^\s*T:/.test(line)) return '';
    // before the first voice stands the header, which every part shares
    return voice === null || voice === part ? line : '';
  }).join('\n');
}

/** A part as the two texts of a piece (`checkPiece`). */
export interface PartPiece {
  readonly part: PartId;
  readonly id: string;
  readonly abc: string;
  readonly meta: string;
}

/** Every part of a tune as a piece of its own. */
export function partPieces(meta: BandTuneMeta, abc: string): PartPiece[] {
  return PARTS.map((part) => {
    const job = jobOf(part), id = partPieceId(meta.id, part);
    const piece: Omit<z.input<typeof pieceMetaSchema>, 'schemaVersion'> = {
      id, title: `${meta.title}: ${strings[`band.job.${job}`]}`,
      ...(meta.titles?.et === undefined ? {} : { titles: { et: `${meta.titles.et}: ${stringsEt[`band.job.${job}`]}` } }),
      ...(meta.composer === undefined ? {} : { composer: meta.composer }),
      level: meta.levels[part], status: meta.status, hands: [JOB_PLACE[job].hand],
      // a part alone asks no question of an exchange
      phrases: meta.phrases, pairs: [], chords: meta.chords, styles: meta.styles, tags: ['band'],
      source: meta.source, license: meta.license, generator: { kind: 'band' },
    };
    return { part, id, abc: partAbc(abc, part), meta: JSON.stringify(piece) };
  });
}

/** Whether a piece is a part of a band's tune. */
export const isBandPart = (meta: Pick<PieceMeta, 'generator'>): boolean => (meta as Partial<typeof meta>).generator?.kind === 'band';
