import { STORM_RULES } from '../../core/island/stormEvening';
import type { ActorDef, ActorState } from '../../core/scene/actor';
import type { Seat } from '../../core/scene/scene';
import type { Seen } from '../../core/scene/sceneWalkers';
import type { SkyPhase } from '../../core/sky/skyPhase';
import type { Bitmap } from '../ui/pixel/bitmap';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { figureFrames } from '../ui/pixel/actors/figure';
import { KIUR_MOODS } from '../ui/pixel/kiur/kiurFrames';
import { puuvaimFrames } from '../ui/pixel/keri/puuvaim';

/**
 * The hand-made figures' frames by sheet id and state (contract A.4, `ActorDef.sheet`), on the fine grid (d110), facing
 * right. A sheet that is not here, or a state it lacks, is drawn as the actor's labelled box (d137), so code never
 * waits for the painter.
 */
const SHEETS: Readonly<Record<string, Partial<Record<ActorState, readonly Bitmap[]>>>> = {
  // Kiur (d114): at rest; talking, his bill opening to sing and closing
  kiur: { idle: [KIUR_MOODS.idle], talk: [KIUR_MOODS.idle, KIUR_MOODS.cheer] },
};

/**
 * The hand-made figures that are part of a painted picture and so lit by its hour, by sheet id: Puuvaim's face in the
 * knoll's tree, painted with the picture's own strokes and palette (`keri/puuvaim.ts`).
 */
const LIT_SHEETS: Readonly<Record<string, (state: ActorState, hour: SkyPhase) => readonly RgbaArt[] | null>> = {
  puuvaim: puuvaimFrames,
};

/** The frames of `state` on sheet `sheet`, or null when the game has no such sheet or state. */
export function sheetFrames(sheet: string | undefined, state: ActorState): readonly Bitmap[] | null {
  if (sheet === undefined) return null;
  return SHEETS[sheet]?.[state] ?? null;
}

/** A frame of an actor and where its feet are in it, on its own pixels. */
export interface ActorPose { readonly art: Bitmap | RgbaArt; readonly anchor: { readonly x: number; readonly y: number } }

/** The size a template character is cast at to be shown at `scale`: one near the viewer is cast larger, by halves, so its pixels stay about as fine as the picture's. */
export function castSize(actor: ActorDef, scale: number): number {
  return actor.template === undefined || scale <= 1 ? 1 : Math.ceil(scale * 2) / 2;
}

/** The template character's poses, each cast once per actor, state, hour, size and side: casting one takes 10 ms or more. */
const poses = new Map<string, ActorPose>();
const poseKey = (actor: ActorDef, state: ActorState, hour: SkyPhase, frame: number, cast: number, seen: Seen, seat?: Seat) => [actor.id, state, hour, frame, cast, seen, seat].join();

/** Seated on a log by the fire one roasts a herring on a stick there, in place of the rod it carries (ft_1_24.AC11; AX-3 provisional). */
const byTheFire = (features: Readonly<Record<string, string>>) => (features.held === 'rod' ? { ...features, held: 'fish' } : features);

/** On a ledge the traveler has put the lantern down for the guitar: only the places of an evening's music have one there for it (ft_1_82 rules 23 and 24; AX-3 provisional). */
const inShelter = (id: string, features: Readonly<Record<string, string>>) => (id === STORM_RULES.who ? { ...features, held: 'guitar', heldColour: 'tan' } : features);

/**
 * Frame `frame` of an actor in `state` at `hour`, on the fine grid and facing right: its sheet's, or the template
 * character's cast from its features (d142, `figureFrames`), lit by the hour as the pictures are. Null when the game has no
 * art for it, and the actor is drawn as its labelled box. `cast` is the size a template character is cast at (`castSize`),
 * `seen` the side it is seen from as it walks, `seat` what it sits on: the anchor is then the seat's place.
 */
export function actorPose(actor: ActorDef, state: ActorState, hour: SkyPhase, frame: number, cast = 1, seen: Seen = 'side', seat?: Seat): ActorPose | null {
  if (actor.template === undefined) {
    const lit = actor.sheet !== undefined ? LIT_SHEETS[actor.sheet] : undefined;
    const art = (lit ? lit(state, hour) : sheetFrames(actor.sheet, state))?.[frame];
    return art ? { art, anchor: actor.anchor } : null;
  }
  const key = poseKey(actor, state, hour, frame, cast, seen, seat);
  let pose = poses.get(key);
  if (pose === undefined) {
    const { w, h, rgba, anchor } = figureFrames(seat === 'log' ? byTheFire(actor.template.features) : seat === 'ledge' ? inShelter(actor.id, actor.template.features) : actor.template.features, state, { hour, scale: cast, pose: frame, ...(seen === 'side' ? {} : { facing: seen }), ...(seat && { seat }) })[0]!;
    pose = { art: { width: w, height: h, rgba }, anchor };
    poses.set(key, pose);
  }
  return pose;
}

/** Casts one frame of `actor` walking, listening or playing not cast yet, up to the size `largest`; false once it has them all. A scene calls it now and then before one walks. */
export function castAhead(actor: ActorDef, hour: SkyPhase, largest: number): boolean {
  if (actor.template === undefined) return false;
  const wanted = [['walk', 'side'], ['walk', 'toward'], ['walk', 'away'], ['listen', 'side'], ['play', 'side']] as const;
  for (let cast = 1; cast <= castSize(actor, largest); cast += 0.5) for (const [state, seen] of wanted) for (let frame = 0; frame < (actor.states[state]?.frames ?? 0); frame++) {
    if (poses.has(poseKey(actor, state, hour, frame, cast, seen))) continue;
    actorPose(actor, state, hour, frame, cast, seen);
    return true;
  }
  return false;
}

/** Every frame an actor shows in `state` at `hour` at life size (`actorPose`), or null when the game has no art for it. */
export function actorFrames(actor: ActorDef, state: ActorState, hour: SkyPhase): readonly (Bitmap | RgbaArt)[] | null {
  if (actor.template === undefined) {
    const lit = actor.sheet !== undefined ? LIT_SHEETS[actor.sheet] : undefined;
    return lit ? lit(state, hour) : sheetFrames(actor.sheet, state);
  }
  return Array.from({ length: actor.states[state]?.frames ?? actor.states.idle!.frames }, (_, frame) => actorPose(actor, state, hour, frame)!.art);
}
