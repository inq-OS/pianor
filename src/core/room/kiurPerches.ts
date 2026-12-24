/** A point of the living room in metres, on the plan's axes (`src/core/layout/room.ts`): right, up, toward the viewer. */
export interface RoomPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type PerchId = 'bed' | 'sill' | 'post' | 'chair' | 'piano' | 'stool' | 'easel' | 'chandelier' | 'pile' | 'rug';

/** A place Kiur sits or stands in the living room (ft_1_66 rule 8): the point under his feet, and how he likes to sit there. */
export interface Perch extends RoomPoint {
  /** The ways his body faces there (degrees, `KiurPose.yaw`): 0 the viewer, 90 the screen's right, below 0 its left. */
  readonly faces: readonly number[];
  /** How often he picks it as his next place, beside the others. */
  readonly weight: number;
  /** High and open, as a tree pipit's song post: he sings there. */
  readonly high?: boolean;
  /** Level ground to walk on and pick crumbs from, this many metres each way round the point. */
  readonly ground?: { readonly x: number; readonly z: number };
}

/**
 * His perches. The points were read off the painted room (its depth) and lie on what they are named for;
 * `roomPicture.test.ts` holds each against the painting, so a room painted anew that moves the furniture tells which to move.
 */
export const PERCHES: Readonly<Record<PerchId, Perch>> = {
  bed: { x: -1.9, y: 0.66, z: 2.59, faces: [62, 24, -30], weight: 0.6 },
  sill: { x: -3.06, y: 0.9, z: 1.23, faces: [60, 30, 110], weight: 1.2, high: true },
  post: { x: -1.59, y: 0.79, z: 3.59, faces: [40, 70, -50], weight: 1 },
  chair: { x: -1.51, y: 0.93, z: 1.05, faces: [30, -40, 75], weight: 1 },
  piano: { x: 0.21, y: 1.21, z: 0.56, faces: [20, -30, -60], weight: 0.9 },
  stool: { x: 0.02, y: 0.55, z: 1.33, faces: [-150, 30, -30], weight: 0.9 },
  easel: { x: 1.34, y: 1.19, z: 0.69, faces: [-35, -70, 30], weight: 1.2, high: true },
  chandelier: { x: 0.78, y: 1.86, z: 3.03, faces: [-60, 40, 0], weight: 1.1, high: true },
  pile: { x: 1.63, y: 0.46, z: 3.76, faces: [-50, -20, -80], weight: 0.9 },
  rug: { x: 0.25, y: 0, z: 2.25, faces: [70, -70, 30, -30], weight: 1.2, ground: { x: 0.75, z: 0.3 } },
};

export const PERCH_IDS = Object.keys(PERCHES) as PerchId[];
