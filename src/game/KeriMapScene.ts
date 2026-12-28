import keriJson from '../../content/world/keri.json';
import { openScenes } from '../core/world/openScenes';
import { seesAllOfKeri } from './fullAccess';
import { FOCUS_LAYOUT, type FocusLayout } from '../core/layout/focus';
import { ART_DETAIL } from '../core/layout/frame';
import { keriMapView, MAP_BEAM, MAP_HOUSE, MAP_LAMP, MAP_NAME_AT, MAP_PLACES, MAP_ROOM, MAP_WAY, type MapPlace, type Point } from '../core/layout/keriMap';
import { around, rectCentre, type Rect } from '../core/layout/rect';
import type { SceneLook } from '../core/sky/sceneLook';
import { t } from '../core/text/strings';
import { loadWorld, type World } from '../core/world/world';
import { feetOnMap, mapWay, wayFromPier, wayMetres } from '../core/layout/mapWalk';
import { boatOnMap, fisherBerth, landingAt, PIER_HEAD } from '../core/layout/mapBoat';
import { DEFAULT_PRESENCE_RULES } from '../core/island/presenceRules';
import { teacherToday, type TeacherToday } from '../core/island/teacherToday';
import type { SkyPhase } from '../core/sky/skyPhase';
import { teacherStatuses } from './teacher/teacherStatuses';
import { FISHER_WATERLINE, fisherBoatArt } from './ui/pixel/keri/fisherBoat';
import { layMapFire, type MapFire } from './ui/pixel/keri/mapFire';
import type { MapTopPicture } from './ui/pixel/keri/mapTopPicture';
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
import { mapName, MAP_NAME } from './ui/lettering/mapName';
import { LetteringText } from './ui/lettering/LetteringText';
import { renderText } from './ui/pixel/font';
import { panelBitmap } from './ui/pixel/frames';
import { C } from './ui/pixel/palette';
import { PARCHMENT_SHADOW } from './ui/pixel/paint/parchmentScroll';
import { LiveImage, PixelButton, PixelImage } from './ui/pixel/PixelObjects';
import { BEAM_LEVELS, drawBeam, type MapBeam } from './ui/pixel/keri/beam';
import { motionAllowed } from './motion';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { backpackOf, tunePages } from './adventure/backpack';
import { PAINTED } from './ui/pixel/keri/keriPictures';
import { inWeather } from './ui/pixel/rain';
import { lookNow } from './visit/lookNow';
import { cloudCourses, daySky } from './ui/pixel/windMotion';
import { airOf } from './ui/pixel/windField';
import { glowAt } from './ui/pixel/flicker';
import { Flock, gullLooks } from './ui/pixel/flock';
import { GULL_FLIGHT } from './adventure/sceneAir';

/** The island as shipped (content/world/keri.json, d108), validated once. */
const KERI: World = loadWorld(keriJson);
const withinOf = (id: string): string | undefined => KERI.scenes?.find((s) => s.id === id)?.within;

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
/** The beam's one colour, and how strongly each of its levels pales what lies under it; the day's glint is all of it. */
const BEAM = { palette: [0, 0xfff0b8], alpha: 0.26, glint: 1 } as const;
/** The parchment dims a step with the hour, so it is not the brightest thing in the night. */
const SCROLL_TINT: Readonly<Record<SkyPhase, number>> = { dawn: 0xf0e4ec, day: 0xffffff, dusk: 0xf4dcd8, night: 0xb4bcdc };
/** How near each painted cloud is (0 far, 1 near: the nearer drift faster). They drift with the day's wind and sky (`windMotion.ts`). */
const CLOUDS_NEAR = [0.7, 1, 0.35] as const;
/** How often the open fires are drawn afresh. */
const FIRE_STEP_MS = 66;
/** A name tag: the room round its letters (fine pixels), and how clearly a place shows that is not open yet. */
const TAG = { side: 4, rows: 14, shut: 0.7 } as const;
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

/** A place's name on a small plate, its letters on single fine pixels. */
function nameTag(name: string, lit: boolean): Bitmap {
  const letters = renderText(name, { color: C.ink }), out = panelBitmap(letters.width + 2 * TAG.side, TAG.rows, lit ? 'cardHover' : 'bubble');
  blit(out, letters, TAG.side, 3);
  return out;
}

/** The part of `source` inside `box` (the source's own pixels), as a picture of the box's size. */
function cut(source: Bitmap, box: Rect): Bitmap {
  const out = createBitmap(box.w, box.h);
  blit(out, source, -box.x, -box.y);
  return out;
}

/**
 * The map of Keri (ft_1_18.AC2, AC4): the island's top half, from the warden's house to the pier, as one painted picture
 * (d111, `virtual:keri-pictures`, made when the game is built), with what moves laid over it: the sea's second state, the
 * lamp's turning beam, the open fires, the boats, whoever walks, gulls and clouds. The room's door opens it; the warden's
 * house and Back return to the room. Each open scene is a button on its painted place, under its name (ft_1_19.AC2).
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
    // her boat says when she comes, on hover and on a press (ft_1_25.AC4)
    if (this.boat) {
      const { x, y } = boatOnMap(this.boat.progress), box = cells({ x: x - BOAT_HIT / 2, y: y - BOAT_HIT + 4, w: BOAT_HIT, h: BOAT_HIT });
      const ship: PixelButton = this.button({ ...rectCentre(box), label: boatLabel(this.boat), picture: createBitmap(Math.round(box.w), Math.round(box.h)), onClick: () => ship.sayName() });
    }
    /** A place's name over it and a clear button round both, whose name needs no bubble; returns the place's box in cells. */
    const place = ({ box, tag }: MapPlace, name: string, press: { readonly label?: string; readonly onClick: (button: PixelButton) => void }): Rect => {
      const shut = press.label !== undefined, plain = nameTag(name, false);
      const plate: Rect = { x: tag.x - Math.floor(plain.width / 2), y: tag.y - plain.height, w: plain.width, h: plain.height };
      const [low, high] = [plain, nameTag(name, true)].map((look) => this.fineImage(at.x + plate.x - crop.x, at.y + plate.y - crop.y, look).setAlpha(shut ? TAG.shut : 1).setName('placeName')) as [PixelImage, PixelImage];
      const show = (over: boolean): void => { low.setVisible(!over); high.setVisible(over); };
      show(false);
      const both = around(box, plate), left = Math.floor(cells(both).x), top = Math.floor(cells(both).y);
      const whole = { x: left, y: top, w: Math.ceil(cells(both).x + cells(both).w) - left, h: Math.ceil(cells(both).y + cells(both).h) - top };
      const button: PixelButton = this.button({ ...rectCentre(whole), label: press.label ?? name, ...(shut ? {} : { tooltip: '' }), picture: createBitmap(whole.w, whole.h), onHover: show, onClick: () => press.onClick(button) });
      return whole;
    };
    // the warden's house (ft_1_18.AC4)
    this.spots = { house: place(MAP_HOUSE, t('map.house'), { onClick: () => this.back() }) };
    // the open scenes (ft_1_19.AC2, d113: every one built and not closed); a shut one is a button too, whose name says it is
    // not open yet, on hover and on a press (d113)
    const open = openScenes(KERI.scenes ?? [], seesAllOfKeri(this));
    for (const scene of KERI.scenes ?? []) {
      const target = SCENE_SCREENS[scene.id], on = MAP_PLACES[scene.id];
      if (!target || !on) continue;
      if (open.includes(scene.id)) {
        const box = place(on, target.label(), { onClick: () => { leaveWalkers(this.underWay); startScene(this, target.scene); } });
        this.spots.place ??= box;
        continue;
      }
      place(on, target.label(), { label: t('map.notOpenYet', { place: target.label() }), onClick: (button) => button.sayName() });
    }
  }

  /** The fisherman's rowing boat where he left it today: at the shore, or drawn up on it. */
  private drawFisherBoat(seed: number, wind: number): void {
    const layer = this.walkLayer, hour = this.look?.phase;
    if (!layer || !hour) return;
    const { x, y, ashore, right } = fisherBerth(seed, wind);
    const looks = fisherBoatArt(hour, ashore).map((art) => new PixelImage(this, Math.round(layer.x + x) / ART_DETAIL, Math.round(layer.y + y) / ART_DETAIL, art).setScale(1 / ART_DETAIL).setOrigin(0.5, FISHER_WATERLINE / art.height).setFlipX(!right).setName('fisherBoat'));
    layer.under.add(looks);
    const show = (time: number): void => looks.forEach((look, i) => look.setVisible(i === Math.floor(time / FOAM_MS / 2) % looks.length));
    show(0);
    if (motionAllowed() && looks.length > 1) this.animators.push(show);
  }

  /** The teacher's boat on the sea, bow to the pier, `at` a moment of the landing or where the day has it; the foam runs along it. */
  private drawBoat(place: (time: number) => { readonly x: number; readonly y: number }): void {
    const layer = this.walkLayer, hour = this.look?.phase;
    if (!layer || !hour) return;
    const looks = [...teacherBoatArt(hour), ...teacherBoatArt(hour, true)].map((art) => new PixelImage(this, 0, 0, art).setScale(1 / ART_DETAIL).setOrigin(0.5, BOAT_WATERLINE / art.height).setFlipX(true).setName('teacherBoat'));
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
    const way = wayFromPier(PIER_HEAD), looks = this.walkerLooks(ACTORS.get('teacher')?.template?.features ?? {}, hour);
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
  private walks: (Walk & { readonly features: Readonly<Record<string, string>>; readonly way: readonly Point[]; readonly ms: number })[] = [];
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
      const way = mapWay(from, to, withinOf), actor = ACTORS.get(CHARACTERS.get(who)?.actor ?? WANDERER_RULES.wanderers.find((w) => w.id === who)?.actor ?? '');
      // who is no person (the oak spirit) is not seen walking
      return way && actor?.template ? [{ who, from, to, features: actor.template.features, way, ms: walkMs(wayMetres(way)) }] : [];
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
  private placeWalker(looks: readonly PixelImage[], way: readonly Point[], part: number | null, time: number): void {
    const layer = this.walkLayer;
    if (!layer) return;
    const feet = feetOnMap(way, part ?? 0), steps = looks.length / SEEN.length;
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
  private beam(phase: SkyPhase, crop: Rect, at: { x: number; y: number }): void {
    const beam: MapBeam = { ...MAP_BEAM, lamp: MAP_LAMP, lit: phase !== 'day' };
    const x0 = Math.max(beam.x, crop.x), y0 = Math.max(beam.y, crop.y);
    const x1 = Math.min(beam.x + beam.w, crop.x + crop.w), y1 = Math.min(beam.y + beam.h, crop.y + crop.h);
    if (x1 <= x0 || y1 <= y0) return;
    // only the part the screen shows is laid: drawn whole, then that part copied out
    const w = x1 - x0, h = y1 - y0;
    const images = Array.from({ length: beam.lit ? BEAM_LEVELS : 1 }, () =>
      new LiveImage(this, (at.x + x0 - crop.x) / ART_DETAIL, (at.y + y0 - crop.y) / ART_DETAIL, w, h, BEAM.palette).setScale(1 / ART_DETAIL).setAlpha(beam.lit ? BEAM.alpha : BEAM.glint));
    this.root.add(images);
    const whole = new Uint8Array(beam.w * beam.h), part = new Uint8Array(w * h);
    let shown = -1;
    const turn = (time: number): void => {
      const step = Math.floor(time / BEAM_STEP_MS);
      if (step === shown) return;
      shown = step;
      drawBeam(beam, step * BEAM_STEP_MS, whole);
      images.forEach((image, level) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) part[y * w + x] = whole[(y + y0 - beam.y) * beam.w + x0 - beam.x + x]! > level ? 1 : 0;
        image.show(part);
      });
    };
    turn(0);
    if (motionAllowed()) this.animators.push(turn);
  }

  /** The open fires as the hour has them lit (`mapFire.ts`), each a small live picture. */
  private fires(fires: readonly MapFire[], corner: Point, wind: number, palette: readonly number[]): void {
    fires.forEach((fire, n) => {
      const image = new LiveImage(this, (corner.x + fire.x) / ART_DETAIL, (corner.y + fire.y) / ART_DETAIL, fire.w, fire.h, palette).setScale(1 / ART_DETAIL);
      this.root.add(image);
      const pixels = new Uint8Array(fire.w * fire.h);
      let shown = -1;
      const burn = (time: number): void => {
        const step = Math.floor(time / FIRE_STEP_MS);
        if (step === shown) return;
        shown = step;
        layMapFire(fire, step * FIRE_STEP_MS, { way: MAP_WAY, strength: wind }, n, pixels);
        image.show(pixels);
      };
      burn(0);
      if (motionAllowed()) this.animators.push(burn);
    });
  }

  /** The parchment with the island's name written on it at the screen's own sharpness (`mapName.ts`). */
  private scroll({ x, y, picture, shadow, palette }: MapTopPicture['scroll'], corner: Point, phase: SkyPhase): void {
    this.fineImage(corner.x + x, corner.y + y, shadow, PARCHMENT_SHADOW.palette).setAlpha(PARCHMENT_SHADOW.alpha);
    this.fineImage(corner.x + x, corner.y + y, picture, palette).setTint(SCROLL_TINT[phase]);
    const zoom = this.root.scaleX;
    this.root.add(new LetteringText(this, (corner.x + MAP_NAME_AT.x) / ART_DETAIL, (corner.y + MAP_NAME_AT.y) / ART_DETAIL, zoom, MAP_NAME, null).show(mapName(Math.round((MAP_NAME_AT.xHeight * zoom) / ART_DETAIL))));
  }

  /** The painted picture, or one state of it: what the screen shows of it, and in a window larger than it, itself again mirrored at its sides and its sky's top row above. */
  private laid(bitmap: Bitmap, crop: Rect, at: Point, palette: readonly number[]): PixelImage[] {
    const part: Rect = { ...crop, x: crop.x + MAP_ROOM.side, y: crop.y + MAP_ROOM.up }, width = Math.ceil(this.px.width * ART_DETAIL);
    const pieces = [this.fineImage(at.x, at.y, cut(bitmap, part), palette)];
    if (at.x > 0) pieces.push(this.fineImage(0, at.y, cut(bitmap, { ...part, w: at.x }), palette).setFlipX(true));
    const right = width - at.x - crop.w;
    if (right > 0) pieces.push(this.fineImage(at.x + crop.w, at.y, cut(bitmap, { ...part, x: part.x + crop.w - right, w: right }), palette).setFlipX(true));
    return pieces;
  }

  protected draw(): void {
    const { width, height } = this.px;
    const sky = contextOf(this).flags.sky;
    this.look ??= lookNow(this);
    const { phase, wind, weather } = this.look, dry = this.loaded(PAINTED.map, phase);
    if (!dry) return;
    // a day of rain dulls the island and lets what burns glow, as in every place (ft_1_14.AC10)
    const { picture, lit } = inWeather(dry, weather), { palette } = picture;
    const { crop, at } = keriMapView({ w: width, h: height }), corner: Point = { x: at.x - crop.x, y: at.y - crop.y };
    this.root.add(this.add.graphics().fillStyle(palette[picture.frames[0]!.pixels[0]!]!, 1).fillRect(0, 0, width, height));
    // one wind over the map, as over every place (`windField.ts`): the clouds, the sea and the gulls read it
    const now = sky.now ?? Date.now(), today = daySky(now, wind), seed = today.seed % 1000;
    const air = airOf(wind, MAP_WAY, seed);
    // the sea's two states melt into each other in no set rhythm, quicker as a gust crosses (`flicker.ts`), not on a beat
    const states = picture.frames.map((frame) => this.laid(frame, crop, at, palette));
    for (const piece of states[0]!.keys()) this.blend(states.map((pieces) => pieces[piece]!), (time) => glowAt(air.time(time, crop.w / 2) * 0.45, states.length, seed + 3));
    this.beam(phase, crop, at);
    this.fires(picture.fires, corner, wind, lit.palette);
    // gulls wheel over the island as a flock (`flock.ts`), by day and in the half light
    if (phase !== 'night') {
      const room = { x: crop.x + 30, y: crop.y + 24, w: crop.w - 60, h: crop.h - 70 };
      const flock = new Flock(MAP_GULLS.n, { ...GULL_FLIGHT, climb: MAP_GULLS.climb, box: room }, seed, this.time.now);
      const { palest, darkest } = extremes(palette);
      const { looks, body } = gullLooks(MAP_GULLS.span, palest, darkest);
      this.gulls(flock, looks, body, corner, palette, air);
    }

    const under = this.add.container(0, 0);
    this.root.add(under);
    this.walkLayer = { under, ...corner };
    this.drawFisherBoat(today.seed, wind);
    this.drawWalkers();
    const { boat } = this;
    if (boat) this.drawBoat(() => boatOnMap(boat.progress));

    // the rain falls from the clouds, so under them
    if (weather === 'rain') this.rain('far', { x: 0, y: 0, w: width * ART_DETAIL, h: height * ART_DETAIL }, air, phase, seed);
    // the map's few clouds all show, whatever the day's cover
    const screenWidth = width * ART_DETAIL;
    const painted = picture.clouds.map(({ x, y, bitmap }, i) => ({ x: corner.x + x, y, width: bitmap.width, height: bitmap.height, near: CLOUDS_NEAR[i % CLOUDS_NEAR.length]! }));
    const courses = cloudCourses(painted, screenWidth, wind, today, painted.length);
    this.drift(picture.clouds.map(({ bitmap }, i) => ({ bitmap, course: courses[i]! })), { x: 0, y: corner.y, w: screenWidth }, MAP_WAY, palette, air);
    // the scroll and the names lie on the map, over all that moves in it
    this.scroll(picture.scroll, corner, phase);
    if (this.landing) this.drawLanding();
    else this.drawPlaces(crop, at);
    if (this.introDue) this.time.delayedCall(0, () => this.showIntro());
  }
}
