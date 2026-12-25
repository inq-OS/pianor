import keriJson from '../../content/world/keri.json';
import { openScenes } from '../core/world/openScenes';
import { seesAllOfKeri } from './fullAccess';
import { FOCUS_LAYOUT, type FocusLayout } from '../core/layout/focus';
import { ART_DETAIL } from '../core/layout/frame';
import { keriMapPlan, keriMapView } from '../core/layout/keriMap';
import { rectCentre, type Rect } from '../core/layout/rect';
import type { SceneLook } from '../core/sky/sceneLook';
import { t } from '../core/text/strings';
import { loadWorld, type World, type WorldPoint } from '../core/world/world';
import { wayLength } from '../core/world/ways';
import { feetOnMap, mapWay, wayFromQuay } from '../core/layout/mapWalk';
import { boatOnMap, landingAt, QUAY_HEAD } from '../core/layout/mapBoat';
import { DEFAULT_PRESENCE_RULES } from '../core/island/presenceRules';
import { teacherToday, type TeacherToday } from '../core/island/teacherToday';
import type { SkyPhase } from '../core/sky/skyPhase';
import { teacherStatuses } from './teacher/teacherStatuses';
import { BOAT_WATERLINE, teacherBoatArt } from './ui/pixel/keri/teacherBoat';
import { spokenLine, spokenPages, talkColour } from './ui/pixel/talkArt';
import { walkMs, type Walk } from '../core/island/walks';
import { dayString } from '../io/teacher/teacherDesk';
import { ACTORS, CHARACTERS, WANDERER_RULES } from './adventure/scenesData';
import type { Out } from '../core/island/outings';
import { forgetCastChanges, leaveWalkers, outOnMap, walksHere } from './visit/castHere';
import { mapWalkerFrames } from './ui/pixel/actors/mapWalker';
import { contextOf } from './context';
import type { WorldState } from '../core/island/worldState';
import { openOverlay, startScene } from './scenes';
import { AFTER_MAP, type MapSpot } from '../core/intro/intro';
import { INTRO } from './intro/introContent';
import type { StringKey } from '../core/text/strings';
import { SCENE_SCREENS } from './visit/islandVisit';
import { blit, createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { LiveImage, PixelButton, PixelImage } from './ui/pixel/PixelObjects';
import { drawBeam, type MapBeam } from './ui/pixel/keri/beam';
import { motionAllowed } from './motion';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { backpackOf, tunePages } from './adventure/backpack';
import { PAINTED } from './ui/pixel/keri/keriPictures';
import { inWeather } from './ui/pixel/rain';
import { currentLook } from './ui/pixel/sky/skyLooks';
import { cloudCourses, daySky } from './ui/pixel/windMotion';
import { airOf } from './ui/pixel/windField';
import { glowAt } from './ui/pixel/flicker';
import { Flock, gullLooks } from './ui/pixel/flock';
import { GULL_FLIGHT } from './adventure/sceneAir';

/** The island as shipped (content/world/keri.json, d108), validated once. */
const KERI: World = loadWorld(keriJson);
const PLAN = keriMapPlan(KERI);

/** What the map is opened with: the first-run intro's tour of it (ft_1_31.AC6), from the room. */
export interface MapData {
  intro?: boolean;
  /** The teacher lands now (ft_1_27.AC2): her boat sails in, she walks to the house, and the room opens. */
  landing?: boolean;
}

/** The gulls over the map: how many, their wings' span (fine pixels), and how steeply they may turn up or down the picture (seen from above they wheel freely). */
const MAP_GULLS = { n: 4, span: 3, climb: 0.8 } as const;

/** The palest and the darkest colour of a palette, as their places: a gull's white, and the line under it that keeps it seen over the pale lighthouse. */
function extremes(palette: readonly number[]): { palest: number; darkest: number } {
  const light = (rgb: number): number => ((rgb >> 16) & 0xff) + ((rgb >> 8) & 0xff) + (rgb & 0xff);
  let palest = 1, darkest = 1;
  for (let i = 1; i < palette.length; i++) {
    if (light(palette[i]!) > light(palette[palest]!)) palest = i;
    if (light(palette[i]!) < light(palette[darkest]!)) darkest = i;
  }
  return { palest, darkest };
}
/** How often the lamp's beam is drawn afresh as it turns (`beam.ts`): about 30 times a second, so it sweeps. */
const BEAM_STEP_MS = 33;
/**
 * Where each cloud is painted (a share of the screen's width), its row (fine pixels from the top of the picture's
 * middle) and how near it is (0 far, 1 near: the nearer drift faster). They drift with the day's wind and sky
 * (`windMotion.ts`), east, which on a map with north up is to the right.
 */
const CLOUDS = [{ start: 0.08, row: 12, near: 0.7 }, { start: 0.7, row: 244, near: 0.35 }, { start: 0.55, row: 2, near: 1 }] as const;
const WAY = 1;
/** How long a walker shows each of its two looks. */
const STEP_MS = 220;
/** A press this soon after the map opened is still the double tap that opened the room (ms). */
const DOUBLE_TAP_MS = 600;
/** How long the teacher's boat shows each look of its foam, and the row Kiur's line stands on as she lands (layout cells). */
const FOAM_MS = 400, LINE_TOP = 24;
/** The teacher's boat's button, square, in fine pixels. */
const BOAT_HIT = 36;

/** What the teacher's boat says of itself: the days until she comes. */
function boatLabel({ progress, days }: NonNullable<TeacherToday['boat']>): string {
  if (progress >= 1) return t('map.boat.landed');
  return days === 0 ? t('map.boat.today') : days === 1 ? t('map.boat.oneDay') : t('map.boat', { days });
}
/** The views a walker is drawn in, as `feetOnMap` names them. */
const SEEN = ['side', 'toward', 'away'] as const;

/** The part of `source` inside `box` (the source's own pixels), as a picture of the box's size. */
function cut(source: Bitmap, box: Rect): Bitmap {
  const out = createBitmap(box.w, box.h);
  blit(out, source, -box.x, -box.y);
  return out;
}

/**
 * The map of Keri (ft_1_18.AC2, AC4): the island as one painted picture (d111, `virtual:keri-pictures`, made when the game
 * is built) seen at a slant in its sea, with what moves laid over it: the sea's second look, the lamp's turning beam and
 * drifting clouds. The room's door opens it; the warden's house and Back return to the room. Each open scene is a button on its painted place (ft_1_19.AC2). The map is painted for the sky phase of the hour, like the room.
 */
export class KeriMapScene extends PixelScene {
  protected override keyboardNavigation = true;
  protected override focusLayout: FocusLayout = FOCUS_LAYOUT.picture;
  protected override pianoSign = true;
  protected override onAsStudent = (turn: () => void): void => {
    turn();
    forgetCastChanges();
    this.redraw();
  };
  private look: SceneLook | null = null;
  /** The intro's tour of the map is still to run on this visit (`MapData.intro`). */
  private introDue = false;
  /** What the intro's spotlight can show, as drawn now: in art pixels of the main area. */
  private spots: Partial<Record<MapSpot, Rect>> = {};

  constructor() {
    super('keriMap');
  }

  init(data?: MapData): void {
    this.introDue = data?.intro === true;
    this.landing = data?.landing === true;
  }

  protected override back(): void {
    startScene(this, 'profile');
  }

  /**
   * The intro's tour of the map (ft_1_31.AC6): Kiur under the spotlight shows the island, the first open place
   * and the house; then back to the room for the teacher's knock. Esc skips the rest of the intro there.
   */
  private showIntro(): void {
    if (!this.introDue || !this.sys.isActive()) return;
    this.introDue = false;
    const top = this.mainTopRows;
    const steps = INTRO.map.map((step) => {
      const spot = step.spot ? this.spots[step.spot] ?? null : null;
      return { spot: spot ? { ...spot, y: spot.y + top } : null, text: t(step.line as StringKey) };
    });
    void openOverlay(this, 'intro', { steps }).then((outcome) => startScene(this, 'profile', { intro: outcome === 'read' ? AFTER_MAP : 'skip' }));
  }

  /** Whether the intro's tour of the map is still to run, for the tests. */
  get introPending(): boolean {
    return this.introDue;
  }

  /** A scene object is reused on every visit: each visit decides its sky again. */
  override create(): void {
    this.look = null;
    this.kept = null;
    const context = contextOf(this);
    this.walks = [];
    this.walkLayer = null;
    const { profiles } = context, player = profiles.profile.id, visit = ++this.mapVisit, last = outOnMap();
    void profiles.worldOf(player).then((world) => {
      if (visit !== this.mapVisit) return;
      this.kept = world;
      if (world) void this.readWalks(player, world, last, visit);
      if (world) void this.readBoat(player, world, visit);
    });
    this.boat = null;
    this.landingSince = null;
    this.watchLanding();
    super.create();
  }

  /** The teacher's boat on this visit (ft_1_25.AC4); null while none is on its way, or before the curriculum is read. */
  private boat: TeacherToday['boat'] = null;
  /** This visit shows the teacher's landing (`MapData.landing`) and nothing else. */
  private landing = false;
  private landingSince: number | null = null;

  /** The boat now and whether it is landing before the student's eyes, for the tests. */
  get boatState(): { readonly progress: number; readonly days: number; readonly landing: boolean } | null {
    return this.landing ? { progress: 1, days: 0, landing: true } : this.boat && { ...this.boat, landing: false };
  }

  /** Reads where the teacher's boat is today, as the room reads it, and lays it on the sea. */
  private async readBoat(player: string, world: WorldState, visit: number): Promise<void> {
    if (this.introDue || this.landing) return;
    const { profiles, flags, pieces } = contextOf(this), now = new Date(flags.sky.now ?? Date.now()), day = dayString(now);
    const [curriculum, log] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]);
    if (!curriculum || !log || visit !== this.mapVisit || !this.sys.isActive()) return;
    const statuses = teacherStatuses(curriculum, log, (id) => pieces.find(id)?.chart.bars.length, day, (iso) => dayString(new Date(iso)));
    this.boat = teacherToday({ day, minutes: now.getHours() * 60 + now.getMinutes(), curriculum, statuses, world }, DEFAULT_PRESENCE_RULES).boat;
    if (this.boat) this.redraw();
  }

  /** What can be pressed on the map: the house, the teacher's boat and the scenes, over their places in the picture. */
  private drawPlaces(crop: Rect, at: { readonly x: number; readonly y: number }): void {
    /** A box of the picture (fine pixels) in the screen's layout cells. */
    const cells = (r: Rect): Rect => ({ x: (at.x + r.x - crop.x) / ART_DETAIL, y: (at.y + r.y - crop.y) / ART_DETAIL, w: r.w / ART_DETAIL, h: r.h / ART_DETAIL });
    const fromCells = (r: Rect): Rect => cells({ x: r.x * ART_DETAIL, y: r.y * ART_DETAIL, w: r.w * ART_DETAIL, h: r.h * ART_DETAIL });
    // the warden's house (ft_1_18.AC4): a clear button over its place in the picture
    const house = fromCells(PLAN.house);
    this.button({ ...rectCentre(house), label: t('map.house'), picture: createBitmap(house.w, house.h), onClick: () => this.back() });
    this.spots = { house };
    // her boat says when she comes, on hover and on a press (ft_1_25.AC4)
    if (this.boat) {
      const { x, y } = boatOnMap(this.boat.progress), box = cells({ x: x - BOAT_HIT / 2, y: y - BOAT_HIT + 4, w: BOAT_HIT, h: BOAT_HIT });
      const ship: PixelButton = this.button({ ...rectCentre(box), label: boatLabel(this.boat), picture: createBitmap(Math.round(box.w), Math.round(box.h)), onClick: () => ship.sayName() });
    }
    // the open scenes (ft_1_19.AC2, d113: every one built and not closed): a clear button over each one's painted place;
    // a shut one is a button too, whose name says it is not open yet, on hover and on a press (d113)
    const open = openScenes(KERI.scenes ?? [], seesAllOfKeri(this));
    for (const scene of PLAN.scenes) {
      const target = SCENE_SCREENS[scene.id];
      const place = KERI.scenes?.find((s) => s.id === scene.id);
      if (!target || !place) continue;
      const box = fromCells(scene.at);
      if (open.includes(scene.id)) {
        this.spots.place ??= box;
        this.button({ ...rectCentre(box), label: target.label(), picture: createBitmap(box.w, box.h), onClick: () => { leaveWalkers(this.underWay); startScene(this, target.scene); } });
        continue;
      }
      const label = t('map.notOpenYet', { place: target.label() });
      const shut: PixelButton = this.button({ ...rectCentre(box), label, picture: createBitmap(box.w, box.h), onClick: () => shut.sayName() });
    }
  }

  /** The teacher's boat on the sea, `at` a moment of the landing or where the day has it; the foam runs along it. */
  private drawBoat(place: (time: number) => { readonly x: number; readonly y: number }): void {
    const layer = this.walkLayer, hour = this.look?.phase;
    if (!layer || !hour) return;
    const looks = [...teacherBoatArt(hour), ...teacherBoatArt(hour, true)].map((art) => new PixelImage(this, 0, 0, art).setScale(1 / ART_DETAIL).setOrigin(0.5, BOAT_WATERLINE / art.height).setName('teacherBoat'));
    layer.under.add(looks);
    const show = (time: number): void => {
      const at = place(time), quay = boatOnMap(1), moored = at.x === quay.x && at.y === quay.y;
      const shown = (motionAllowed() ? Math.floor(time / FOAM_MS) % 2 : 0) + (moored ? 2 : 0);
      looks.forEach((look, i) => look.setVisible(i === shown).setPosition(Math.round(layer.x + at.x) / ART_DETAIL, Math.round(layer.y + at.y) / ART_DETAIL));
    };
    show(this.time.now);
    if (motionAllowed()) this.animators.push(show);
  }

  /**
   * The teacher's landing (ft_1_27.AC2), without a button: Kiur tells of the boat as it sails in, she steps ashore and walks
   * to the house; then the room opens, where she stands in the doorway. A press, a key or a note on the piano ends it at once.
   */
  private drawLanding(): void {
    const hour = this.look?.phase, layer = this.walkLayer;
    if (!hour || !layer) return;
    const since = (time: number): number => time - (this.landingSince ??= time);
    this.drawBoat((time) => landingAt(since(time)).boat);
    const way = wayFromQuay(PLAN, QUAY_HEAD), looks = this.walkerLooks(ACTORS.get('teacher')?.template?.features ?? {}, hour);
    layer.under.add(looks);
    const words = spokenLine(spokenPages(t('kiur.headsUp.teacher.boat'))[0] ?? [], talkColour('kiur'));
    const line = new PixelImage(this, Math.floor((this.px.width - words.width) / 2), LINE_TOP, words).setName('landingLine');
    this.root.add(line);
    this.animators.push((time) => {
      const { walked, over } = landingAt(since(time));
      line.setVisible(walked === null);
      this.placeWalker(looks, way, walked, time);
      if (over) this.back();
    });
  }

  /**
   * Any press, key or note ends the landing; not the second half of the double tap that opened the room, and a press ends it
   * as it is let go, so the room never takes its release.
   */
  private watchLanding(): void {
    if (!this.landing) return;
    const from = performance.now();
    let pressed = false;
    const skip = (): void => { if (this.sys.isActive() && performance.now() - from >= DOUBLE_TAP_MS) this.back(); };
    this.input.on('pointerdown', () => { pressed = true; });
    this.input.on('pointerup', () => { if (pressed) skip(); });
    this.onWindowKey((e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(Tab|Shift|Control|Alt|AltGraph|Meta|F\d+)$/.test(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      skip();
    });
    this.events.once('shutdown', contextOf(this).keyboard.onNote((event) => { if (event.kind === 'on' && event.velocity > 0) skip(); }));
  }

  /** The world read for the backpack; null until it is read. */
  private kept: WorldState | null = null;

  /** Counts the visits, so a read that ends after the map was left changes nothing. */
  private mapVisit = 0;
  /** Who walks over the map on this visit, each way and the time it takes (ft_1_24.AC5). */
  private walks: (Walk & { readonly features: Readonly<Record<string, string>>; readonly way: readonly WorldPoint[]; readonly ms: number })[] = [];
  /** When the walks began (the scene's clock); null before the first is shown. */
  private walkingSince: number | null = null;
  /** Where the walkers are drawn, under the clouds, and the picture's corner in it. */
  private walkLayer: { readonly under: Phaser.GameObjects.Container; readonly x: number; readonly y: number } | null = null;

  /** Those who moved since the student last saw the map (ft_1_25.AC8) walk to their new places. */
  private async readWalks(player: string, world: WorldState, last: Out | null, visit: number): Promise<void> {
    if (last === null || this.introDue || this.landing || !motionAllowed()) return;
    const { profiles, flags } = contextOf(this), now = new Date(flags.sky.now ?? Date.now());
    const [curriculum, log] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]);
    if (!curriculum || !log || visit !== this.mapVisit || !this.sys.isActive()) return;
    const walks = await walksHere(this, { player, day: dayString(now), minute: now.getHours() * 60 + now.getMinutes(), world, curriculum, log }, last).catch(() => []);
    if (visit !== this.mapVisit || !this.sys.isActive()) return;
    this.walkingSince = null;
    this.walks = walks.flatMap(({ who, from, to }) => {
      const way = mapWay(PLAN, from, to), actor = ACTORS.get(CHARACTERS.get(who)?.actor ?? WANDERER_RULES.wanderers.find((w) => w.id === who)?.actor ?? '');
      // who is no person (the oak spirit) is not seen walking
      return way && actor?.template ? [{ who, from, to, features: actor.template.features, way, ms: walkMs(wayLength(way)) }] : [];
    });
    this.drawWalkers();
  }

  /** The walkers on their ways: small figures along the paths, gone once they are where they go. */
  private drawWalkers(): void {
    const layer = this.walkLayer, hour = this.look?.phase;
    if (!layer || !hour) return;
    for (const { features, way, ms } of this.walks) {
      const looks = this.walkerLooks(features, hour);
      layer.under.add(looks);
      this.animators.push((time) => {
        this.walkingSince ??= time;
        const part = (time - this.walkingSince) / ms;
        this.placeWalker(looks, way, part >= 1 ? null : part, time);
      });
    }
  }

  /** A walker's looks, in every view it is seen in; hidden until placed. */
  private walkerLooks(features: Readonly<Record<string, string>>, hour: SkyPhase): PixelImage[] {
    return SEEN.flatMap((seen) => mapWalkerFrames(features, hour, seen)).map((art) => new PixelImage(this, 0, 0, art).setScale(1 / ART_DETAIL).setOrigin(Math.floor(art.width / 2) / art.width, 1).setVisible(false));
  }

  /** The walker `part` of its way along, stepping; not seen with null. */
  private placeWalker(looks: readonly PixelImage[], way: readonly WorldPoint[], part: number | null, time: number): void {
    const layer = this.walkLayer;
    if (!layer) return;
    const feet = feetOnMap(PLAN, way, part ?? 0), steps = looks.length / SEEN.length;
    const shown = part === null ? -1 : SEEN.indexOf(feet.seen) * steps + (Math.floor(time / STEP_MS) % steps);
    looks.forEach((look, i) => look.setVisible(i === shown).setFlipX(feet.seen === 'side' && !feet.right).setPosition(Math.round(layer.x + feet.x) / ART_DETAIL, Math.round(layer.y + feet.y) / ART_DETAIL));
  }

  private get underWay(): typeof this.walks {
    return this.walks.filter(({ ms }) => this.walkingSince === null || this.time.now - this.walkingSince < ms);
  }

  /** Who walks over the map now, for the tests. */
  get walking(): string[] {
    return this.underWay.map(({ who }) => who);
  }

  /** The student's items, in the backpack in the top right corner (ft_1_21.AC15, ft_1_20, d282). */
  protected override backpackItems(): ToolbarItem[] {
    return [...tunePages(contextOf(this).profiles.profile.rounds), ...backpackOf(this.kept)];
  }

  /**
   * The lamp's beam over the map, drawn as the game runs (`beam.ts`; the lighthouse's cycle should
   * be smooth): only the part the screen shows of its box. With reduced motion it stands as at its first moment.
   */
  private beam(beam: MapBeam, crop: Rect, at: { x: number; y: number }, palette: readonly number[]): void {
    const x0 = Math.max(beam.x, crop.x), y0 = Math.max(beam.y, crop.y);
    const x1 = Math.min(beam.x + beam.w, crop.x + crop.w), y1 = Math.min(beam.y + beam.h, crop.y + crop.h);
    if (x1 <= x0 || y1 <= y0) return;
    // only the part the screen shows is laid: drawn whole, then that part copied out
    const w = x1 - x0, h = y1 - y0;
    const image = new LiveImage(this, (at.x + x0 - crop.x) / ART_DETAIL, (at.y + y0 - crop.y) / ART_DETAIL, w, h, palette).setScale(1 / ART_DETAIL);
    this.root.add(image);
    const whole = new Uint8Array(beam.w * beam.h), part = new Uint8Array(w * h);
    let shown = -1;
    const turn = (time: number): void => {
      const step = Math.floor(time / BEAM_STEP_MS);
      if (step === shown) return;
      shown = step;
      drawBeam(beam, step * BEAM_STEP_MS, whole);
      for (let y = 0; y < h; y++) part.set(whole.subarray((y + y0 - beam.y) * beam.w + x0 - beam.x, (y + y0 - beam.y) * beam.w + x0 - beam.x + w), y * w);
      image.show(part);
    };
    turn(0);
    if (motionAllowed()) this.animators.push(turn);
  }

  protected draw(): void {
    const { width, height } = this.px;
    const sky = contextOf(this).flags.sky;
    this.look ??= currentLook(sky.now ?? Date.now(), sky.phase, sky.wind, sky.weather);
    const dry = this.loaded(PAINTED.map, this.look.phase);
    if (!dry) return;
    // a day of rain dulls the island and lets the lighthouse's lamp glow, as in every place (ft_1_14.AC10)
    const { picture, lit } = inWeather(dry, this.look.weather), { palette } = picture;
    const { crop, at } = keriMapView({ w: width, h: height });
    // a window larger than the picture shows more of the deep sea its rim ends in
    const deep = palette[picture.frames[0]!.pixels[0]!]!;
    this.root.add(this.add.graphics().fillStyle(deep, 1).fillRect(0, 0, width, height));
    /** A part of the picture (a box in the picture's fine pixels) on the screen: only what the screen shows of it. */
    const laid = (bitmap: Bitmap, x: number, y: number): PixelImage | null => {
      const x0 = Math.max(x, crop.x), y0 = Math.max(y, crop.y);
      const x1 = Math.min(x + bitmap.width, crop.x + crop.w), y1 = Math.min(y + bitmap.height, crop.y + crop.h);
      if (x1 <= x0 || y1 <= y0) return null;
      return this.fineImage(at.x + x0 - crop.x, at.y + y0 - crop.y, cut(bitmap, { x: x0 - x, y: y0 - y, w: x1 - x0, h: y1 - y0 }), palette);
    };
    const all = (images: (PixelImage | null)[]): PixelImage[] => images.filter((image): image is PixelImage => image !== null);
    // one wind over the map, as over every place (`windField.ts`): the clouds, the sea and the gulls read it
    const now = sky.now ?? Date.now(), seed = daySky(now, this.look.wind).seed % 1000;
    const air = airOf(this.look.wind, WAY, seed);
    // the sea's two looks melt into each other in no set rhythm, quicker as a gust crosses (`flicker.ts`), not on a beat
    const sea = all(picture.frames.map((frame) => laid(frame, 0, 0)));
    this.blend(sea, (time) => glowAt(air.time(time, crop.x + crop.w / 2) * 0.45, sea.length, seed + 3));
    this.beam(picture.beam, crop, at, lit.palette);
    // gulls wheel over the island as a flock (`flock.ts`), by day and in the half light
    if (this.look.phase !== 'night') {
      const room = { x: crop.x + 30, y: crop.y + 24, w: crop.w - 60, h: crop.h - 70 };
      const flock = new Flock(MAP_GULLS.n, { ...GULL_FLIGHT, climb: MAP_GULLS.climb, box: room }, seed, this.time.now);
      const { palest, darkest } = extremes(palette);
      const { looks, body } = gullLooks(MAP_GULLS.span, palest, darkest);
      this.gulls(flock, looks, body, { x: at.x - crop.x, y: at.y - crop.y }, palette, air);
    }

    const under = this.add.container(0, 0);
    this.root.add(under);
    this.walkLayer = { under, x: at.x - crop.x, y: at.y - crop.y };
    this.drawWalkers();
    const { boat } = this;
    if (boat) this.drawBoat(() => boatOnMap(boat.progress));
    if (this.landing) this.drawLanding();
    else this.drawPlaces(crop, at);
    // the rain falls from the clouds, so under them
    if (this.look.weather === 'rain') this.rain('far', { x: 0, y: 0, w: width * ART_DETAIL, h: height * ART_DETAIL }, air, this.look.phase, seed);

    // the map's few clouds all show, whatever the day's cover
    const screenWidth = width * ART_DETAIL, look = this.look;
    const painted = picture.clouds.map((cloud, i) => {
      const { start, row, near } = CLOUDS[i % CLOUDS.length]!;
      return { x: Math.floor(start * (screenWidth + cloud.width)) - cloud.width, y: row, width: cloud.width, height: cloud.height, near };
    });
    const courses = cloudCourses(painted, screenWidth, look.wind, daySky(now, look.wind), painted.length);
    if (this.introDue) this.time.delayedCall(0, () => this.showIntro());
    this.drift(picture.clouds.map((bitmap, i) => ({ bitmap, course: courses[i]! })), { x: 0, y: at.y + PLAN.middle.y - crop.y, w: screenWidth }, WAY, palette, air);
  }
}
