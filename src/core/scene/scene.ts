/**
 * `SceneData` (ft_1_24; d137; contract A.3): a scene as data, run by one `AdventureScene`. File:
 * `content/scenes/<id>.json`, one per scene; its id is the world model's scene id (`content/world/keri.json`). Positions are
 * fine-grid pixels of the 640 x 360 canvas (d110). A scene with a `ground` has characters walking in it (ft_1_24.AC10).
 */
import { z } from 'zod';
import {
  facingSchema, idSchema, rectSchema, stringKeySchema,
  type Facing, type PlaceId, type Rect, type SceneId, type StringKey,
} from '../contracts';

export interface SceneData {
  readonly schemaVersion: 1;
  readonly id: SceneId;
  /** The painted picture's id in `tools/art/pictures.ts`; the hour comes from the sky (ft_1_14). */
  readonly picture: string;
  readonly hotspots: readonly Hotspot[];
  /** Where actors stand. */
  readonly places: readonly StandingPlace[];
  /** Where one walks between the places (ft_1_24.AC10); absent, everybody stays where they stand. */
  readonly ground?: Ground;
  readonly exits: readonly Exit[];
  /** What the place has to do with music (d132), shown on looking. */
  readonly musicTie?: StringKey;
}
/** @public */
export interface Hotspot { readonly id: string; readonly area: Rect; readonly name: StringKey; readonly look: StringKey; readonly place?: PlaceId; /** The game it opens while a character is there (ft_1_87). */ readonly game?: 'ember'; /** Where one must stand to see it, in a place one walks round (ft_1_19.AC17); absent, it is always seen. */ readonly stand?: string }
/** @public */
export interface StandingPlace { readonly id: PlaceId; readonly x: number; readonly y: number; readonly facing: Facing; /** default 1 */ readonly scale?: number; /** who is here sits: on a log, or on a ledge with the legs over it, seen from the side */ readonly seat?: Seat; /** who is here is seen through the picture: all that stands before its sky covers them */ readonly beyond?: true }
/** The ground of a scene as its picture shows it: the lines one walks on, how large one is at a height of the picture, and where the ways out leave it. */
export interface Ground {
  /** Each a line of points (x, y) for the feet; one whose end touches another line meets it. */
  readonly ways: readonly (readonly (readonly [number, number])[])[];
  /** The size of a figure whose feet are at `y`, from the farthest to the nearest; between two, in proportion. */
  readonly sizes: readonly { readonly y: number; readonly scale: number }[];
  /** Where one who leaves by an exit is out of sight, or too far to follow: beyond the picture's edge or far off on a path. */
  readonly outs: readonly { readonly exit: string; readonly x: number; readonly y: number }[];
}
/** @public */
export interface Exit {
  readonly id: string;
  readonly area: Rect;
  /** `SceneId | 'map' | 'room'` in the contract; written as `SceneId` alone, which already holds the two words (lint). */
  readonly to: SceneId;
  readonly name: StringKey;
  /** Which way its arrow points (ft_1_24.AC9): the way the path leaves the picture. */
  readonly arrow: ExitWay;
  /** As a hotspot's `stand`. */
  readonly stand?: string;
}

/** What a person on a place may sit on; the place's point is then the seat, a log's the ground before it. */
export const SEATS = ['log', 'ledge'] as const;
export type Seat = (typeof SEATS)[number];

/** The eight ways an exit's arrow can point, the slanting ones named up or down first. */
export const EXIT_WAYS = ['left', 'right', 'up', 'down', 'up-left', 'up-right', 'down-left', 'down-right'] as const;
export type ExitWay = (typeof EXIT_WAYS)[number];

const hotspotSchema = z.strictObject({
  id: idSchema,
  area: rectSchema,
  name: stringKeySchema,
  look: stringKeySchema,
  place: z.exactOptional(idSchema),
  game: z.exactOptional(z.literal('ember')),
  stand: z.exactOptional(idSchema),
});

const standingPlaceSchema = z.strictObject({
  id: idSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  facing: facingSchema,
  scale: z.exactOptional(z.number().positive()),
  seat: z.exactOptional(z.enum(SEATS)),
  beyond: z.exactOptional(z.literal(true)),
});

const groundSchema = z.strictObject({
  ways: z.array(z.array(z.tuple([z.number().int(), z.number().int()])).min(2)).min(1),
  sizes: z.array(z.strictObject({ y: z.number().int(), scale: z.number().positive() })).min(1)
    .refine((sizes) => sizes.every((s, i) => i === 0 || s.y > sizes[i - 1]!.y), 'the sizes go down the picture'),
  outs: z.array(z.strictObject({ exit: idSchema, x: z.number().int(), y: z.number().int() })),
});

/** `to` is a scene id or one of the two places every scene can lead to; both are kebab ids. */
const exitSchema = z.strictObject({ id: idSchema, area: rectSchema, to: idSchema, name: stringKeySchema, arrow: z.enum(EXIT_WAYS), stand: z.exactOptional(idSchema) });

export const sceneDataSchema: z.ZodType<SceneData> = z.strictObject({
  schemaVersion: z.literal(1),
  id: idSchema,
  picture: idSchema,
  hotspots: z.array(hotspotSchema),
  places: z.array(standingPlaceSchema),
  ground: z.exactOptional(groundSchema),
  exits: z.array(exitSchema),
  musicTie: z.exactOptional(stringKeySchema),
});
