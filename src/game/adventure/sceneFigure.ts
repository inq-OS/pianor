import { ART_DETAIL } from '../../core/layout/frame';
import type { Rect } from '../../core/layout/rect';
import type { ActorDef, ActorState } from '../../core/scene/actor';
import { actorFrame, actorStateOf, placeActor } from '../../core/scene/actorRuntime';
import type { Stance } from '../../core/scene/sceneWalkers';
import type { SkyPhase } from '../../core/sky/skyPhase';
import { motionAllowed } from '../motion';
import type { Bitmap } from '../ui/pixel/bitmap';
import { byFirelight } from '../ui/pixel/actors/firelight';
import type { PixelImage, RgbaArt } from '../ui/pixel/PixelObjects';
import { actorPose, castSize } from './actorSheets';

/** What a figure needs of its scene. */
export interface FigureStage {
  /** Where the figures stand, back to front by their feet. */
  readonly layer: Phaser.GameObjects.Container;
  /** The picture's box on the screen (art pixels): a figure is cut at its edges. */
  readonly area: Rect;
  readonly hour: SkyPhase;
  /** A fire that burns high in the picture: where it is and how far its light reaches (fine pixels), and how strong it is at the hour. */
  readonly fire?: () => { readonly x: number; readonly y: number; readonly reach: number; readonly strength: number };
  readonly image: (art: Bitmap | RgbaArt) => PixelImage;
  /** What stands for an actor with no art yet. */
  readonly box: (actor: ActorDef) => Bitmap;
}

/** One person in a scene (ft_1_24.AC3, AC10): shown in a state where its stance says, its frames made as they are first seen. */
export class SceneFigure {
  private readonly images = new Map<string, PixelImage>();
  private shown: PixelImage | null = null;

  constructor(private readonly stage: FigureStage, readonly actor: ActorDef) {}

  /** Its box on the screen as it stands at `stance` (art pixels). */
  box(stance: Stance): Rect {
    const { actor, stage: { area, hour } } = this, cast = castSize(actor, stance.scale);
    // one who sits is lower than its standing frame
    const sits = stance.seat && actorPose(actor, 'idle', hour, 0, cast, 'side', stance.seat);
    const { size, anchor, scale } = sits ? { size: { w: sits.art.width, h: sits.art.height }, anchor: sits.anchor, scale: stance.scale / cast } : { ...actor, scale: stance.scale };
    const at = placeActor({ ...actor, size, anchor }, { ...stance, scale, id: actor.id });
    return { x: area.x + at.x / ART_DETAIL, y: area.y + at.y / ART_DETAIL, w: (size.w * at.scale) / ART_DETAIL, h: (size.h * at.scale) / ART_DETAIL };
  }

  /** The fire's light on it where it stands: from which side of its art, and how strong, in quarters. */
  private litAt(stance: Stance, mirrored: boolean): { fromRight: boolean; strength: number } | null {
    const fire = this.stage.fire?.();
    if (!fire || fire.strength <= 0) return null;
    const away = Math.hypot(stance.x - fire.x, (stance.y - fire.y) * 1.6) / fire.reach, strength = Math.round(Math.min(1, 1.25 - away) * fire.strength * 4) / 4;
    return strength <= 0 ? null : { fromRight: (fire.x > stance.x) !== mirrored, strength };
  }

  /** Shows it at `stance` in `state` at `time`; nowhere without a stance. */
  show(stance: Stance | null, state: ActorState, time: number): void {
    this.shown?.setVisible(false);
    this.shown = null;
    if (!stance) return;
    const { actor, stage: { area, hour, layer } } = this;
    const frame = motionAllowed() ? actorFrame(actor, state, time) : 0, cast = castSize(actor, stance.scale);
    const seen = state === 'walk' ? stance.seen : 'side', of = actorStateOf(actor, state), seat = state === 'walk' ? undefined : stance.seat;
    const facing = seen === 'side' ? stance.facing : 'right', lit = this.litAt(stance, facing === 'left'), key = [of, frame, cast, seen, seat, lit?.fromRight, lit?.strength].join();
    const pose = actorPose(actor, of, hour, frame, cast, seen, seat) ?? { art: this.stage.box(actor), anchor: actor.anchor };
    let image = this.images.get(key);
    if (!image) {
      image = this.stage.image(lit ? byFirelight(pose.art, lit.fromRight, lit.strength) : pose.art).setName(`actor:${actor.id}`);
      layer.add(image);
      this.images.set(key, image);
    }
    const { width: w, height: h } = pose.art, scale = stance.scale / cast;
    const at = placeActor({ ...actor, size: { w, h }, anchor: pose.anchor }, { id: actor.id, x: stance.x, y: stance.y, facing, scale });
    image.setPosition(area.x + at.x / ART_DETAIL, area.y + at.y / ART_DETAIL).setScale(at.scale / ART_DETAIL).setFlipX(at.mirrored).setDepth(at.depth).setVisible(true);
    // cut at the picture's edges, on whole pixels of its own
    const left = Math.max(0, Math.ceil(-at.x / scale)), top = Math.max(0, Math.ceil(-at.y / scale));
    const right = Math.min(w, Math.floor((area.w * ART_DETAIL - at.x) / scale)), bottom = Math.min(h, Math.floor((area.h * ART_DETAIL - at.y) / scale));
    if (left > 0 || top > 0 || right < w || bottom < h) image.setCrop(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
    else if (image.isCropped) image.setCrop();
    layer.sort('depth');
    this.shown = image;
  }
}
