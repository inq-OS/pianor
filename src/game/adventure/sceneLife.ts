import type { Rect } from '../../core/layout/rect';
import { crossroadsPlan, crossroadsView } from '../../core/layout/crossroads';
import { docksPlan, docksView } from '../../core/layout/docks';
import { DOCKS_HUT_HORIZON, DOCKS_HUT_INSIDE_HORIZON, DOCKS_HUT_MOON, DOCKS_HUT_WAY, docksHutView } from '../../core/layout/docksHut';
import { KNOLL_MOON, knollPlan, knollView } from '../../core/layout/knoll';
import { PLAZA_SMOKE, PLAZA_WAY, plazaPlan, plazaView } from '../../core/layout/plaza';
import { UNDER_WATER_FINE, underWaterView } from '../../core/layout/underWater';
import type { SceneLook } from '../../core/sky/sceneLook';
import type { SkyPhase } from '../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { layDeepLife } from '../ui/pixel/keri/deepLife';
import { DOCKS_WAY } from '../ui/pixel/keri/docksPicture';
import type { Lamp } from '../ui/pixel/keri/fireLight';
import { PAN } from '../ui/pixel/keri/hutFairy';
import { hutFireBox, hutFireBurns, hutGlow, layHutFire } from '../ui/pixel/keri/hutFire';
import { PAINTED } from '../ui/pixel/keri/keriPictures';
import type { LoadedPictures, Overlay } from '../ui/pixel/pack';
import type { LiveWater } from '../ui/pixel/paint/live';
import type { WindWay } from '../ui/pixel/paint/motion';
import type { Swimmers } from '../ui/pixel/swimMotion';
import { THREAD, smokeThread, type SmokeTones } from '../ui/pixel/paint/smoke';
import { glowAt } from '../ui/pixel/flicker';
import type { LiveLayer } from '../ui/pixel/PixelScene';
import { firefliesAt, mothsAt, sparksAt, type Mote } from '../ui/pixel/motes';
import type { Blown } from '../ui/pixel/sway';
import type { Air } from '../ui/pixel/windField';
import { SCENE_LIVING, type Living } from './sceneLiving';

/** What every painted place has: its palette, the picture in each look with its sky bare, the clouds, and what stands before the sky. */
export interface ScenePicture {
  readonly palette: readonly number[];
  readonly frames: readonly Bitmap[];
  readonly clouds: readonly { readonly x: number; readonly y: number; readonly bitmap: Bitmap }[];
  readonly fore: Overlay;
  /** What moves on its water, lit as the game runs (`paint/live.ts`), where it has some. */
  readonly water?: LiveWater;
  /** The gulls' colour, a place of the palette, where the place has gulls (`SceneLife.gulls`). */
  readonly gull?: number;
}

/** A layer laid over the picture, in order: its frames shown one at a time, `ms` each, in `order`. */
export interface LifeLayer {
  readonly overlay: { readonly x: number; readonly y: number; readonly frames: readonly Bitmap[] };
  readonly ms: number;
  /** True for a light that breathes: its looks dissolve into each other instead of stepping (`PixelScene.cycle`). */
  readonly fade?: boolean;
  readonly order?: readonly number[];
  /**
   * For a light that wanders (a fire's, a lantern's): how strong it is at a time, 0 its first look to its last
   * (`flicker.ts`); its looks are then blended at that strength (`PixelScene.blend`) instead of shown in `order`.
   */
  readonly level?: (time: number) => number;
  /** True for the layer a script's figures from the picture (`SceneLife.figures`) pass behind, such as a quay before the boats. */
  readonly cover?: boolean;
  /**
   * For a thing afloat (a moored boat): how far it rides up or down at a time, in fine pixels (`sway.ts` `bobAt`). The
   * game moves it by parts of a pixel, so it rises and settles smoothly.
   */
  readonly bob?: (time: number) => number;
  /** What the wind moves on it (a pennant, washing; `sway.ts`), in the overlay's own pixels: drawn afresh on the place's wind, riding with it. */
  readonly blown?: readonly Blown[];
}

/**
 * A second view of a place, under its picture (an underwater world, ft_1_19; clicking
 * on the water pans the view downwards and opens the underwater world): a press on `diveAt` pans the view down to it,
 * and a press on `riseAt` or Back pans up again. Its picture is a tall cut's lower part, `depth` fine pixels down.
 */
export interface SceneDive<P extends ScenePicture = ScenePicture> {
  /** Where a press dives and where one rises again, layout cells from the picture's corner. */
  readonly diveAt: Rect;
  readonly riseAt: Rect;
  /** How far down the deep view starts in the tall cut (fine pixels). */
  readonly depth: number;
  /** The deep view in its looks: what changes in tone from look to look, which the game blends. */
  deep(picture: P): readonly Bitmap[];
  /** What changes its place from look to look down there, laid over `deep` and stepped whole (a blend would show it twice). */
  things?(picture: P): Overlay;
  /** The view on top as it stands, every layer laid: where a dive's pan starts and a rise's ends. */
  still(picture: P): Bitmap;
  /** What swims down there, each on its own course (`swimMotion.ts`). */
  swimmers?(picture: P): Swimmers;
  /** What sways down there in the current (kelp; `sway.ts`), in the deep view's pixels. */
  blown?(picture: P): readonly Blown[];
}

/**
 * How one painted place lives (ft_1_24.AC1): what is the picture's and not the scene data's. Where the picture sits
 * on the screen, its wind and clouds, the layers that move over it (embers, smoke, a lamp).
 * `AdventureScene` draws any scene with its life; a new place adds one entry here and a `content/scenes/<id>.json`.
 */
export interface SceneLife<P extends ScenePicture = ScenePicture> {
  readonly pictures: LoadedPictures<SkyPhase, P>;
  /** The picture's box and the strip under it, in layout cells, for the screen and the strip's rows (0 under the band). */
  view(screen: { w: number; h: number }, stripRows: number): { picture: Rect; strip: Rect };
  /** The horizon's row (fine pixels): a cloud higher in the sky is nearer and goes faster. */
  readonly horizon: number;
  /** The way the wind blows in this view. */
  readonly way: WindWay;
  /** However little of the sky the day's cover leaves, at least this many clouds show. */
  readonly leastClouds: number;
  /** Boxes of the sky (fine pixels) the clouds start off at this hour, so something is not hidden the moment the scene opens. */
  clearAt?(phase: SkyPhase): { x: number; y: number; w: number; h: number }[];
  /**
   * What lives here, kind by kind (fire, water, wind, birds, small life), or `none:` and why (`sceneLiving.ts`): asked of
   * every place, so no new one is left a still picture.
   */
  readonly living: Living;
  /** The layers over what stands before the sky, back to front. */
  layers(picture: P, look: SceneLook, seed: number): LifeLayer[];
  /** What the scene draws afresh as it runs, over the layers (a thread of smoke the gusts bend), on the place's wind. */
  live?(picture: P, look: SceneLook, air: Air, seed: number): LiveLayer[];
  /** Motes that glow over the picture (`motes.ts`: sparks, fireflies), each source with the most it shows at once. */
  motes?(picture: P, look: SceneLook, air: Air, seed: number): { source: (time: number) => readonly Mote[]; most: number }[];
  /** The gulls over the sea by day (`flock.ts`): how many, how wide their wings, and the box of sky they keep to (fine pixels). */
  readonly gulls?: { readonly n: number; readonly span: number; readonly box: { x: number; y: number; w: number; h: number } };
  /** A second view under this one, where the place has one. */
  readonly dive?: SceneDive<P>;
  /**
   * The figures this picture paints for a script's actors, by the actor's sheet id (ft_1_24.AC6): its looks in the picture's
   * palette and lit for the hour, stepped `ms` each, laid behind the layer marked `cover`. The actor file's size and anchor
   * must match the looks (checked in `pictureFigures.test.ts`).
   */
  figures?(picture: P): Readonly<Record<string, PictureFigure>>;
}

/** A script's figure the picture paints (`SceneLife.figures`). */
export interface PictureFigure {
  readonly frames: readonly Bitmap[];
  readonly ms: number;
}

/** Off the moon at night: the clouds start clear of it. */
const offMoon = (moon: { x: number; y: number; r: number }) => (phase: SkyPhase) => (phase === 'night' ? [{ x: moon.x - moon.r - 3, y: moon.y - moon.r - 3, w: 2 * moon.r + 6, h: 2 * moon.r + 6 }] : []);

const knoll = knollPlan();
/** Where the fireflies of the knoll fly: over the long grass before the fire (fine pixels of the picture). */
/** The bed of glowing coals inside the knoll's fire ring, round its middle (fine pixels): where sparks leave from. */
const KNOLL_COALS = { rx: 26, ry: 5 } as const;
const KNOLL_FIREFLIES = { x: 170, y: 165, w: 420, h: 150 } as const;

/**
 * A fire's thread of smoke drawn as the game runs (`paint/smoke.ts`), on the place's wind (`windField.ts`): a gust bends
 * its top further over and hurries its waves, a lull lets it stand up again.
 */
function smokeLayer(air: Air, foot: { x: number; y: number }, tones: SmokeTones, rise: number = THREAD.rise): LiveLayer {
  // a gust bends it a little further than the day's wind alone, never so far that its top lies flat (art review 1)
  const bend = (t: number): number => Math.max(0, air.wind * (0.75 + 0.4 * air.gust(t, foot.x)) + 0.3 * (air.gust(t, foot.x) - 0.5));
  const most = Math.ceil((air.wind * 1.15 + 0.15) * THREAD.drift) + 16;
  const left = air.way < 0 ? most : 16, right = air.way < 0 ? 16 : most, top = rise + 4;
  const w = left + right, h = top + 1;
  return {
    x: foot.x - left, y: foot.y - top, w, h,
    draw: (time, out) => smokeThread(air.time(time, foot.x), bend(time), air.way, { x: left, y: top }, tones, (x, y, tone) => {
      if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = tone;
    }, rise),
  };
}

/** A lamp of a place is lit from dusk through the night. */
const lampLitAt = (phase: SkyPhase): boolean => phase === 'dusk' || phase === 'night';

/** The grassy knoll with the bonfire place (ft_1_19.AC9, d113): the embers' glow and the thread of smoke over the grass. */
const KNOLL_LIFE: SceneLife<NonNullable<ReturnType<typeof PAINTED.knoll.ready>>> = {
  pictures: PAINTED.knoll,
  living: SCENE_LIVING.knoll!,
  view: knollView,
  horizon: knoll.horizon,
  // the wind of this view blows east, to the viewer's left
  way: -1,
  leastClouds: 5,
  // at night the clouds start off the moon
  clearAt: offMoon(KNOLL_MOON),
  layers: (picture) => [
    // the embers glow up and down in no set rhythm (`flicker.ts`)
    { overlay: picture.embers, ms: 0, level: (time) => glowAt(time, picture.embers.frames.length, 3) },
  ],
  // the smoke shows by day and in the half light, not at night (no smoke at night)
  live: (picture, look, air) => (look.phase === 'night' ? [] : [smokeLayer(air, knoll.fire, picture.smoke)]),
  motes: (picture, look, air, seed) => [
    // sparks off the whole bed of embers, more when they flare, swirling up; steady, never a burst
    { source: (time) => sparksAt(time, knoll.fire, air, (t) => glowAt(t, picture.embers.frames.length, 3) / (picture.embers.frames.length - 1), seed, 48, KNOLL_COALS), most: 96 },
    // fireflies over the grass from dusk to dawn
    ...(look.phase === 'day' ? [] : [{ source: (time: number) => firefliesAt(time, KNOLL_FIREFLIES, 7, seed), most: 7 }]),
  ],
  gulls: { n: 3, span: 4, box: { x: 150, y: 28, w: 470, h: 46 } },
};

const docks = docksPlan();

/** The docks (ft_1_19, d113): the jetty on the north shore, the fire in the stone fairy's pan flickering at dusk and night. */
const DOCKS_LIFE: SceneLife<NonNullable<ReturnType<typeof PAINTED.docks.ready>>> = {
  pictures: PAINTED.docks,
  living: SCENE_LIVING.docks!,
  view: docksView,
  horizon: docks.horizon,
  way: DOCKS_WAY,
  leastClouds: 4,
  layers: (picture) => [{ overlay: picture.lamp, ms: 0, level: (time) => glowAt(time, picture.lamp.frames.length, 5) }],
  // moths round the firepan while it burns
  motes: (_picture, look, _air, seed) => (lampLitAt(look.phase) ? [{ source: (time) => mothsAt(time, docks.lamp, 4, seed), most: 4 }] : []),
  gulls: { n: 3, span: 3, box: { x: 60, y: 44, w: 500, h: 56 } },
};

/** The lamps the hut's fire was made of when it was last drawn, for its glow. */
let hutLamps: readonly Lamp[] = [];

/** The docks' hut from the sea (ft_1_19): the stone fairy's fire burns live at dusk and night and lights what is near; by day her pan hangs cold. */
const DOCKS_HUT_LIFE: SceneLife<NonNullable<ReturnType<(typeof PAINTED)['docks-hut']['ready']>>> = {
  pictures: PAINTED['docks-hut'],
  living: SCENE_LIVING['docks-hut']!,
  view: docksHutView,
  horizon: DOCKS_HUT_HORIZON,
  way: DOCKS_HUT_WAY,
  leastClouds: 3,
  clearAt: offMoon(DOCKS_HUT_MOON),
  layers: ({ fire }, look) => {
    if (hutFireBurns(look.phase)) return [];
    const box = hutFireBox(fire), cold = createBitmap(box.w, box.h);
    layHutFire(cold.pixels, box, fire, look.phase, 0);
    return [{ overlay: { x: box.x, y: box.y, frames: [cold] }, ms: 0 }];
  },
  live: ({ fire }, look) => {
    if (!hutFireBurns(look.phase)) return [];
    const box = hutFireBox(fire);
    return [{ ...box, draw: (time, out) => { hutLamps = layHutFire(out, box, fire, look.phase, time); } }];
  },
  motes: (_picture, look, _air, seed) => (hutFireBurns(look.phase) ? [{ source: () => hutGlow(hutLamps, look.phase), most: 3 }, { source: (time) => mothsAt(time, PAN, 4, seed), most: 4 }] : []),
  gulls: { n: 3, span: 5, box: { x: 30, y: 60, w: 560, h: 90 } },
};

/** The docks' hut from inside (ft_1_19): the sea, the sky and the gulls live between its posts. */
const DOCKS_HUT_INSIDE_LIFE: SceneLife<NonNullable<ReturnType<(typeof PAINTED)['docks-hut-inside']['ready']>>> = {
  pictures: PAINTED['docks-hut-inside'],
  living: SCENE_LIVING['docks-hut-inside']!,
  view: docksHutView,
  horizon: DOCKS_HUT_INSIDE_HORIZON,
  way: DOCKS_HUT_WAY,
  leastClouds: 2,
  clearAt: offMoon(DOCKS_HUT_MOON),
  layers: () => [],
  gulls: { n: 3, span: 3, box: { x: 90, y: 40, w: 440, h: 50 } },
};

const crossroads = crossroadsPlan();

/** The crossroads (d113): the concrete path's fork by the green hut; only the picture's own gust, sea and clouds move. */
const CROSSROADS_LIFE: SceneLife<NonNullable<ReturnType<typeof PAINTED.crossroads.ready>>> = {
  pictures: PAINTED.crossroads,
  living: SCENE_LIVING.crossroads!,
  view: crossroadsView,
  horizon: crossroads.horizon,
  // the wind of this view blows from the south-west, to the viewer's left
  way: -1,
  leastClouds: 4,
  layers: () => [],
  motes: (_picture, look, _air, seed) => (look.phase === 'day' ? [] : [{ source: (time) => firefliesAt(time, { x: 20, y: 180, w: 560, h: 110 }, 8, seed), most: 8 }]),
  gulls: { n: 2, span: 3, box: { x: 60, y: 44, w: 520, h: 64 } },
};

const plaza = plazaPlan();

/** The village plaza (ft_1_19): the flags on the ropes from roof to roof fly on the wind, the ropes hold still. */
const PLAZA_LIFE: SceneLife<NonNullable<ReturnType<typeof PAINTED.plaza.ready>>> = {
  pictures: PAINTED.plaza,
  living: SCENE_LIVING.plaza!,
  view: plazaView,
  horizon: plaza.horizon,
  way: PLAZA_WAY,
  leastClouds: 2,
  layers: (picture) => [
    { overlay: { x: 0, y: 0, frames: [createBitmap(1, 1)] }, ms: 0, blown: picture.flags.map((flag) => ({ kind: 'hang' as const, ...flag })) },
    { overlay: picture.ropes, ms: 0 },
  ],
  // as on the knoll itself, no smoke at night
  live: (picture, look, air) => (look.phase === 'night' ? [] : [smokeLayer(air, plaza.fire, picture.smoke, PLAZA_SMOKE)]),
  motes: (_picture, look, _air, seed) => (look.phase === 'day' ? [] : [{ source: (time) => firefliesAt(time, { x: 10, y: 262, w: 200, h: 50 }, 7, seed), most: 7 }]),
  gulls: { n: 4, span: 3, box: { x: 60, y: 52, w: 270, h: 46 } },
};

/** Down into the water beside the statue (ft_1_19): no sky and no wind; everything that moves is drawn live over the still picture. */
const UNDER_WATER_LIFE: SceneLife<NonNullable<ReturnType<(typeof PAINTED)['under-water']['ready']>>> = {
  pictures: PAINTED['under-water'],
  living: SCENE_LIVING['under-water']!,
  view: underWaterView,
  horizon: 1,
  way: -1,
  leastClouds: 0,
  layers: () => [],
  live: ({ still }, look) => [{ x: 0, y: 0, ...UNDER_WATER_FINE, draw: (time, out) => layDeepLife(out, still, look.phase, time) }],
};

/** Each painted place's life by its picture id (`SceneData.picture`). */
export const SCENE_LIVES: Readonly<Record<string, SceneLife>> = {
  knoll: KNOLL_LIFE,
  docks: DOCKS_LIFE,
  'docks-hut': DOCKS_HUT_LIFE,
  'docks-hut-inside': DOCKS_HUT_INSIDE_LIFE,
  crossroads: CROSSROADS_LIFE,
  plaza: PLAZA_LIFE,
  'under-water': UNDER_WATER_LIFE,
};
