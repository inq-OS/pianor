import { ART_DETAIL } from '../../core/layout/frame';
import type { Rect } from '../../core/layout/rect';
import { ROOM_OBJECTS, ROOM_WAY, STRIP_ROWS, doorwayFigure, hallSpot, roomCamera, roomPlan, roomView, sunBeam, type RoomObject } from '../../core/layout/room';
import type { KiurAct, KiurWish } from '../../core/room/kiurLife';
import { beyondWindow, OUTSIDE } from '../../core/room/kiurFlight';
import { PERCHES, type PerchId } from '../../core/room/kiurPerches';
import type { Carrier } from '../../core/errands/errands';
import type { SceneLook } from '../../core/sky/sceneLook';
import { contextOf } from '../context';
import { motionAllowed } from '../motion';
import type { SkyPhase } from '../../core/sky/skyPhase';
import type { FigureFrame } from '../ui/pixel/actors/figure';
import { TEMPLATE_STATES } from '../ui/pixel/actors/states';
import { hallwayFrames, inHallway, VISITOR_IDS, type VisitorId } from '../ui/pixel/actors/visitors';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { flameAt, glowAt } from '../ui/pixel/flicker';
import { PAINTED } from '../ui/pixel/keri/keriPictures';
import { KIUR_ZZZ_FROM, plantStage } from '../ui/pixel/keri/roomLife';
import { ROOM_DEPTH } from '../ui/pixel/keri/roomLight';
import type { RoomPicture } from '../ui/pixel/keri/roomPicture';
import { stripArt } from '../ui/pixel/keri/stripArt';
import { drawKiur, KIUR_BOX, roomPlace } from '../ui/pixel/kiur/kiurInRoom';
import { kiurLook } from '../ui/pixel/kiur/kiurMotion';
import { rider, type Rider } from '../ui/pixel/kiur/rider';
import { ACTORS } from '../adventure/scenesData';
import { dustIn } from '../ui/pixel/motes';
import type { Overlay } from '../ui/pixel/pack';
import { lensPlace } from '../ui/pixel/paint/painter';
import { phoneRinging, RING_DROP } from '../ui/pixel/phoneArt';
import { LiveImage, PixelImage } from '../ui/pixel/PixelObjects';
import { PixelScene } from '../ui/pixel/PixelScene';
import { lookNow } from '../visit/lookNow';
import { inWeather, windowCut } from '../ui/pixel/rain';
import { airOf } from '../ui/pixel/windField';
import { daySky } from '../ui/pixel/windMotion';
import { BREATH_OUT, ZZZ_BOX, breathAt, steamAt, zzzAt } from '../ui/pixel/wisps';
import { CARRIER_BOB, carrierBox, hallwayPoses } from './errandsArt';
import { kiurAt } from './kiurHere';
import type { RoomShown } from './roomShown';
import { shieldName } from './shieldName';

/** The sun's beam from the left sea window down to the floor, in fine pixels of the room's picture: where dust shows (`sunBeam`). */
const ROOM_BEAM = sunBeam();
/** How long each look of a moving thing shows, in milliseconds. The metronome ticks at 60 beats per minute. */
const TICK_MS = 500;
/** How long the ringing telephone shows each look of its shaken bells (ft_1_34). */
const RING_MS = 120;
/** How often Kiur is drawn anew, in milliseconds: in the air (his wings beat fourteen times a second), walking, and sitting (as the room's other live things). */
const FLYING_STEP_MS = 16, WALKING_STEP_MS = 33, SITTING_STEP_MS = 66;
/** The room round Kiur that takes a press, in layout cells: a little more than the bird, for a small finger. */
const KIUR_PRESS = { w: 24, h: 21 } as const;
/** Sent out by the student, he is back this long before he touches the sill, in milliseconds. */
const BACK_MS = 200;
/** This far outside the wall, in metres, he and the student on his back are out of sight. */
const GONE = 0.85;

/** Kiur in the room as the scene over him needs him: all in layout cells of the main area. */
export interface LivingKiur {
  /** Where he is now, to be pressed. */
  readonly box: () => Rect;
  /** Over his head where he sits, or where he is about to land: where his lines are said. */
  readonly head: () => { x: number; y: number };
  /** The pointer came onto him or left him: he looks up and stays. */
  readonly wake: (over: boolean) => void;
  /** Told his new place, and whether he is in the air, whenever he is drawn anew. */
  readonly follow: (moved: (box: Rect, flying: boolean) => void) => void;
  /** His picture, which lies under every button of the room. */
  readonly picture: LiveImage;
}

/** The room as laid on the screen, and what a scene with its objects as buttons needs of it. */
export interface PaintedRoom {
  /** The picture's place, in layout cells. */
  readonly at: Rect;
  /** Wakes a thing into its second look while the pointer is on it, or lets it rest (ft_1_20.AC15). */
  readonly wake: (thing: RoomObject, over: boolean) => void;
  /** The contour round the shield, hidden at rest (ft_1_20.AC14). */
  readonly contour: PixelImage;
  /** Opens and shuts the top one of the old books, shut at rest (ft_1_59 rule 8). */
  readonly openBooks: (over: boolean) => void;
  /** Kiur, who moves about (ft_1_66). */
  readonly kiur: LivingKiur;
  /** Where who waits in the doorway stands, in layout cells; null with nobody drawn there. */
  readonly door: Rect | null;
  /** Where the teacher stands in the doorway, in layout cells; null while she is not here. */
  readonly teacher: Rect | null;
}

/** Kiur as he stands with reduced motion: turned to the student on `perch`, or asleep. */
function sittingStill(perch: PerchId, awake: boolean): KiurAct {
  const { faces: [yaw = 0], ...at } = PERCHES[perch];
  return { doing: awake ? 'attend' : 'asleep', from: -1000, until: Infinity, start: at, end: at, perch, yaw, toYaw: yaw, seed: 1 };
}

/** How much nearer the door's edge the teacher stands than a visitor (fine pixels), so the picture's edge does not cut her bun. */
const TEACHER_NEARER = 6;
/** The teacher's looks in the hallway by the hour, cast once: waiting and speaking. */
const TEACHER_LOOKS = new Map<SkyPhase, { readonly idle: readonly FigureFrame[]; readonly talk: readonly FigureFrame[] }>();
function teacherLooks(hour: SkyPhase): { readonly idle: readonly FigureFrame[]; readonly talk: readonly FigureFrame[] } {
  const known = TEACHER_LOOKS.get(hour);
  if (known) return known;
  const features = ACTORS.get('teacher')?.template?.features ?? {};
  const looks = { idle: inHallway(features, hour, 'idle'), talk: inHallway(features, hour, 'talk') };
  TEACHER_LOOKS.set(hour, looks);
  return looks;
}

/** The painted visitor `who` is, or null: Kiur and a wanderer have no hallway figure yet. */
function paintedVisitor(who: Carrier | null): VisitorId | null {
  return who?.kind === 'visitor' && (VISITOR_IDS as readonly string[]).includes(who.id) ? (who.id as VisitorId) : null;
}

/**
 * A screen that shows the warden's living room: the room itself and the piece's map over it (ft_1_62.AC10). Both paint the
 * same room from the same facts (`RoomShown`), and all that moves in it is read from the game's one clock, so nothing in it
 * jumps or stops as one screen gives way to the other. It also lives on under an overlay that pauses the screen (d070).
 */
export abstract class RoomPictureScene extends PixelScene {
  /** The sky's look in the windows, decided once a visit (ft_1_14 AC8). */
  protected look: SceneLook | null = null;
  /** How many of the scene's first objects are the ground and the room, for the tests. */
  roomParts = 0;

  override create(): void {
    this.look = null;
    const live = (time: number): void => {
      if (this.sys.isPaused()) for (const animate of this.animators) animate(time);
    };
    this.game.events.on('step', live);
    this.events.once('shutdown', () => this.game.events.off('step', live));
    super.create();
  }

  /**
   * Paints the living room as `shown`; null while its picture loads (the loading view stands in). `doorKept`: the
   * intro runs, so who waits at the door is not drawn.
   */
  protected paintRoom(shown: RoomShown, doorKept = false): PaintedRoom | null {
    // under the band the band itself is the strip kept free (ft_1_20)
    const { picture: at, strip } = roomView({ w: this.px.width, h: this.px.height }, this.bandShown ? 0 : STRIP_ROWS);
    const sky = contextOf(this).flags.sky;
    const look = (this.look ??= lookNow(this));
    // the room is painted for the sky phase of the hour (ft_1_14.AC8): the same switches as the map of Keri
    const picture = this.loaded(PAINTED.room, look.phase);
    if (!picture) return null;
    const palette = picture.palette;
    const fine = { x: at.x * ART_DETAIL, y: at.y * ART_DETAIL };

    // the room in the fire's light, which breathes; the flames; the sea's glints in the windows
    // the light dissolves from one strength into the next: stepped, the whole room jumped (the jump looked glitchy)
    // and it wanders up and down in no set rhythm (smoother, with randomness where it makes sense)
    const seed = daySky(sky.now ?? Date.now(), look.wind).seed % 1000;
    const glow = (time: number): number => glowAt(time, picture.looks.length, seed);
    // on a day of rain the windows are cut out of the room, and behind it lies the wet sea view with the rain falling over it (ft_1_14.AC10)
    const wet = look.weather === 'rain', outdoors = inWeather(picture, look.weather).picture.palette;
    const looks = wet ? this.rainBehind(picture, fine, outdoors, look, seed) : picture.looks;
    this.blend(looks.map((light) => this.fineImage(fine.x, fine.y, light, palette)), glow);
    // the lighthouse window open while a character stands in a scene (ft_1_66): the curtains blow in and out with the gusts
    if (shown.windowOpen) {
      const air = airOf(look.wind, ROOM_WAY, seed);
      this.blend(this.laid(picture.windowOpen, at, palette).map((frame, i) => frame.setName(`window:${i}`)), (time) => air.gust(time, 0));
    }
    // the desk at work while a list from home lies on it (ft_Y_17 step 6), under the objects' second looks, in the fire's light
    if (shown.errands.busy) this.blend(this.laid(picture.busy, at, palette).map((frame, i) => frame.setName(`busy:${i}`)), glow);
    const wake = this.secondLooks(picture, at, glow, shown.teacher || paintedVisitor(shown.errands.door) !== null);
    // the flames jump from drawing to drawing in no set order (`flicker.ts`)
    this.flames(this.laid(picture.flames, at, palette), seed);
    const glint = this.laid(picture.shimmer, at, outdoors)[0]!;
    // the sea's glint in the windows comes and goes softly in no set rhythm, as a light's strength wanders (`flicker.ts`)
    this.blend([this.fineImage(0, 0, createBitmap(1, 1)), glint], (time) => glowAt(time * 0.6, 2, seed + 31));
    // the contour round the shield, which has no second look, shown while the pointer is on it (ft_1_20.AC14)
    const contour = this.laid(picture.hover, at, palette)[0]!.setVisible(false).setName('hover:shield');
    const books = this.laid(picture.booksOpen, at, palette);
    let open = false;
    books.forEach((frame, i) => frame.setAlpha(0).setName(`awake:books:${i}`));
    this.blend(books, glow, () => (open ? 1 : 0));
    const openBooks = (over: boolean): void => {
      open = over;
      books.forEach((frame) => frame.setAlpha(over ? 1 : 0));
    };
    // the rank shield of the level earned from XP (ft_1_09), over the piano beside the portrait
    const progress = contextOf(this).profiles.progress;
    const shields = this.laid(picture.shield, at, palette);
    const worn = Math.min(shields.length, Math.max(1, Math.floor(progress.level.level))) - 1;
    shields.forEach((shield, i) => shield.setVisible(i === worn));
    // the note plant on the sill grows as the level's XP fills, in place of an XP bar
    const plants = this.laid(picture.plant, at, palette);
    const grown = plantStage(progress.level.progress);
    plants.forEach((plant, i) => plant.setVisible(i === grown));
    // the metronome ticks on the piano, the tea steams, Kiur breathes in its sleep on the bed
    this.cycle(this.laid(picture.metronome, at, palette), TICK_MS);
    // dust drifts in the window's light while the sun is up (`motes.ts`)
    if (!wet && (look.phase === 'day' || look.phase === 'dawn')) this.motes((time) => dustIn(time, ROOM_BEAM, 24, seed), fine, 24);
    // the steam is drawn afresh as the room runs (`wisps.ts`): wisps leave the mug in their own time, in the box over it;
    // at work the big mug stands on the sill over the desk
    const mug = shown.errands.busy ? picture.steamBusy : picture.steam;
    const steam = mug.frames[0]!, mouth = (steam.height - 1) * steam.width + Math.floor(steam.width / 2) - 1;
    const steamTones = { light: steam.pixels[mouth]!, mid: steam.pixels[mouth - 3 * steam.width]! };
    this.liveLayer({ x: mug.x, y: mug.y, w: steam.width, h: steam.height, draw: (time, out) => steamAt(time, { w: steam.width, h: steam.height }, steamTones, seed, (x, y, tone) => { out[y * steam.width + x] = tone; }) }, fine, palette);
    const kiur = this.kiurLaid(picture, shown, doorKept || contextOf(this).flags.kiurAbed === true, at, look, seed);
    // the strip under the picture, kept free for the verb buttons and the inventory to come
    if (strip.h > 0) this.root.add(new PixelImage(this, strip.x, strip.y, stripArt(strip.w, strip.h)));
    const plan = roomPlan();
    // under the band alone the player's name is written into the shield (ft_1_20.AC13)
    if (!this.toolbarShown) {
      const shield = { x: fine.x + plan.shield.x, y: fine.y + plan.shield.y, w: plan.shield.w, h: plan.shield.h };
      for (const part of shieldName(contextOf(this).profiles.profile.name, shield, this.px.width * ART_DETAIL)) this.fineImage(part.x, part.y, part.picture).setName(part.name);
    }
    if (shown.call || shown.errands.ringing) this.ringingPhone(at, plan.phone);
    const teacher = shown.teacher ? this.teacherStands(at, picture.hall, look) : null;
    const door = shown.errands.door && !teacher && !doorKept ? this.waiting(shown.errands.door, at, plan.objects.door, picture.hall, look) : null;
    this.roomParts = this.root.length;
    return { at, wake, contour, openBooks, kiur, door, teacher };
  }

  /** An overlay of the picture as images, one per frame, at its place. */
  private laid(overlay: Overlay, origin: Rect, palette: readonly number[]): PixelImage[] {
    return overlay.frames.map((frame) => this.fineImage(origin.x * ART_DETAIL + overlay.x, origin.y * ART_DETAIL + overlay.y, frame, palette));
  }

  /** The wet view and the rain in the room's windows, laid under the room's own looks, which it returns with their windows open to it. */
  private rainBehind(picture: RoomPicture, fine: { x: number; y: number }, palette: readonly number[], look: SceneLook, seed: number): readonly Bitmap[] {
    const { room, air } = windowCut(picture.looks, picture.depth.frames[0]!, ROOM_DEPTH.far);
    if (!air) return room;
    const { bitmap } = air, x = fine.x + air.x, y = fine.y + air.y;
    this.root.add(this.fineImage(x, y, bitmap, palette));
    this.rain('window', { x, y, w: bitmap.width, h: bitmap.height }, airOf(look.wind, ROOM_WAY, seed), look.phase, seed);
    return room;
  }

  /**
   * Each object's second look, laid on the room while the pointer is on it (ft_1_20.AC15; the piano lid is normally closed
   * and opens on hover): its frames breathe with the fire as the room's do, and all are clear until the object wakes. The
   * door stands open while a visitor or the teacher waits in the hallway behind it (`doorOpen`, ft_Y_17.AC3).
   */
  private secondLooks(picture: RoomPicture, at: Rect, glow: (time: number) => number, doorOpen: boolean): (thing: RoomObject, over: boolean) => void {
    const woken = new Set<RoomObject>();
    const held = (thing: RoomObject): boolean => thing === 'door' && doorOpen;
    const second = Object.fromEntries(ROOM_OBJECTS.map((thing) => {
      const frames = this.laid(picture.awake[thing], at, picture.palette);
      frames.forEach((frame, i) => frame.setAlpha(held(thing) ? 1 : 0).setName(`awake:${thing}:${i}`));
      this.blend(frames, glow, () => (woken.has(thing) || held(thing) ? 1 : 0));
      return [thing, frames];
    })) as Record<RoomObject, PixelImage[]>;
    // the fire's light sets each look's opacity while the room moves; with reduced motion the object's one look is shown as it is
    return (thing, over) => {
      if (over) woken.add(thing);
      else woken.delete(thing);
      second[thing].forEach((frame) => frame.setAlpha(over || held(thing) ? 1 : 0));
    };
  }

  /**
   * The fire's flames going round their loop (`flameAt`): the drawing it is at shows whole and the next one fades in
   * over it, so the tongues lick up smoothly instead of jumping; with reduced motion the first stands.
   */
  private flames(images: readonly PixelImage[], seed: number): void {
    const n = images.length;
    const show = (time: number): void => {
      const at = flameAt(time, n, seed), low = Math.floor(at) % n, next = (low + 1) % n, part = at - Math.floor(at);
      // the later image lies over the earlier; where the loop wraps, the first lies under the last, so the last fades out
      const over = next > low;
      images.forEach((image, i) => {
        const weight = i === low ? (over ? 1 : 1 - part) : i === next ? (over ? part : 1) : 0;
        image.setVisible(weight > 0).setAlpha(weight);
      });
    };
    images.forEach((image, i) => image.setVisible(i === 0));
    if (motionAllowed() && images.length > 1) this.animators.push(show);
  }

  /** Whether Kiur is to keep still and turn to the student: while he speaks, is asked, or something else goes on in the room. */
  protected get kiurHeld(): boolean {
    return false;
  }

  /** The student sent Kiur out through the open window (ft_1_66 rule 14); `kiurIsBack` is called once he is. */
  protected get kiurSent(): boolean {
    return false;
  }

  protected kiurIsBack(): void {
    // a screen that never sends him has nothing to do
  }

  /** Kiur takes the student along on his back, out through the window (ft_1_66 rule 14); `kiurHasLeft` is called once they are out of sight. */
  protected get kiurCarries(): boolean {
    return false;
  }

  protected kiurHasLeft(): void {
    // a screen that never sends the student along has nothing to do
  }

  /** Perches with something else to press where he would sit. */
  protected get kiurWithout(): readonly PerchId[] {
    return [];
  }

  /**
   * Kiur, alive in the room (ft_1_66): what he does is `kiurHere.ts`'s to say, on the game's one clock. Asleep he lies on the bed in
   * his painted frames, breathing in breaths of uneven length with a letter of his sleep floating up at each breath out; awake he
   * is drawn afresh as he moves (`drawKiur`), smoothly while he flies and calmly while he sits. With `abed` he keeps to the bed.
   * With reduced motion he sleeps there, or stands on the open window's sill.
   */
  private kiurLaid(picture: RoomPicture, shown: RoomShown, abed: boolean, at: Rect, look: SceneLook, seed: number): PaintedRoom['kiur'] {
    const palette = picture.palette, camera = roomCamera(), sounds = contextOf(this).placeSounds;
    let over = false, rode = false, now: KiurAct | null = null;
    const wish = (): KiurWish => ({
      phase: look.phase, window: shown.windowOpen, hold: this.kiurHeld || (over && now?.doing !== 'asleep'), abed, hush: !(sounds?.birdMaySing ?? false),
      fetch: this.kiurSent, ride: this.kiurCarries, without: [...(shown.errands.busy ? ['chair' as const] : []), ...this.kiurWithout],
    });
    const side = (now: KiurAct): number => (roomPlace(camera, now.start).x / (picture.looks[0]!.width / 2) - 1) * 0.7;
    const still: KiurAct | null = motionAllowed() ? null : sittingStill(shown.windowOpen && !abed ? 'sill' : 'bed', shown.windowOpen && !abed);
    const doing = (time: number): KiurAct => still ?? kiurAt(time, wish(), sounds, side);
    let act = now = doing(this.game.loop.time);

    const asleep = this.laid(picture.kiur, at, palette);
    const card = picture.zzz.frames[0]!, first = KIUR_ZZZ_FROM.y * card.width + KIUR_ZZZ_FROM.x;
    const zzzTones = { light: card.pixels[first]!, mid: card.pixels[first + 1]! };
    const fine = { x: at.x * ART_DETAIL, y: at.y * ART_DETAIL };
    const letters = this.liveLayer({
      x: picture.zzz.x + KIUR_ZZZ_FROM.x - ZZZ_BOX.from.x, y: picture.zzz.y + KIUR_ZZZ_FROM.y - ZZZ_BOX.from.y, w: ZZZ_BOX.w, h: ZZZ_BOX.h,
      draw: (time, out) => zzzAt(time, zzzTones, seed, (x, y, tone) => { out[y * ZZZ_BOX.w + x] = tone; }),
    }, fine, palette);
    // Kiur woken while the pointer is on him: clear (alpha 0) at rest, as the objects' second looks are (ft_1_20.AC15)
    const awake = this.laid(picture.kiurAwake, at, palette)[0]!.setAlpha(0).setName('awake:kiur');
    const bird = new LiveImage(this, 0, 0, KIUR_BOX.w, KIUR_BOX.h, palette).setScale(1 / ART_DETAIL).setName('kiur');
    this.root.add(bird);
    const pixels = new Uint8Array(KIUR_BOX.w * KIUR_BOX.h);
    // the student on his back, cast when they first ride
    let student: Rider | undefined;
    const riding = (): Rider | undefined => (act.doing === 'ride' ? (student ??= rider(ACTORS.get('student')?.template?.features ?? {}, look.phase, palette)) : undefined);

    let drawn = -1;
    let moved: (box: Rect, flying: boolean) => void = () => undefined;
    const box = (): Rect => {
      // out of sight outside he is pressed, by the keyboard, at the window he comes back to
      const feet = roomPlace(camera, act.doing === 'away' ? PERCHES.sill : act.doing === 'asleep' ? act.end : kiurLook(act, drawn).at);
      return { x: at.x + Math.round(feet.x / ART_DETAIL) - Math.floor(KIUR_PRESS.w / 2), y: at.y + Math.round(feet.y / ART_DETAIL) + 1 - KIUR_PRESS.h, w: KIUR_PRESS.w, h: KIUR_PRESS.h };
    };
    const place = (time: number): void => {
      act = now = doing(time);
      if (this.kiurSent && act.perch === 'sill' && (act.doing !== 'fly' || (act.start.x === OUTSIDE.x && act.until - time < BACK_MS))) this.kiurIsBack();
      if (act.doing === 'ride') rode = true;
      if (this.kiurCarries && rode && (act.doing === 'away' || beyondWindow(kiurLook(act, time).at) > GONE)) this.kiurHasLeft();
      const sleeps = act.doing === 'asleep', inward = breathAt(time, seed).part < BREATH_OUT;
      asleep.forEach((frame, i) => frame.setVisible(sleeps && !over && i === (inward && !still ? 1 : 0)));
      letters.setVisible(sleeps && !over);
      awake.setAlpha(sleeps && over ? 1 : 0);
      bird.setVisible(!sleeps && act.doing !== 'away');
      const flies = act.doing === 'fly' || act.doing === 'songflight' || act.doing === 'ride' || act.doing === 'away', step = flies ? FLYING_STEP_MS : act.doing === 'walk' ? WALKING_STEP_MS : SITTING_STEP_MS;
      const tick = Math.floor(time / step) * step;
      if (tick === drawn) return;
      drawn = tick;
      if (!sleeps && act.doing !== 'away') {
        pixels.fill(0);
        const corner = drawKiur(act, tick, camera, picture, pixels, riding());
        bird.setPosition(at.x + corner.x / ART_DETAIL, at.y + corner.y / ART_DETAIL).show(pixels);
      }
      moved(box(), flies);
    };
    place(this.game.loop.time);
    if (!still) this.animators.push(place);
    return {
      box,
      head: () => {
        const feet = roomPlace(camera, act.perch === 'out' ? PERCHES.sill : act.end);
        return { x: at.x + Math.round(feet.x / ART_DETAIL), y: at.y + Math.round(feet.y / ART_DETAIL) - KIUR_PRESS.h };
      },
      wake: (on) => {
        over = on;
        place(this.game.loop.time);
      },
      follow: (press) => { moved = press; },
      picture: bird,
    };
  }

  /** The telephone on the round table with its bells shaking (ft_1_34, ft_Y_17.AC18). */
  private ringingPhone(at: Rect, place: Rect): void {
    const looks = phoneRinging();
    const x = (at.x + place.x) * ART_DETAIL + Math.floor((place.w * ART_DETAIL - looks[0].width) / 2);
    const y = (at.y + place.y) * ART_DETAIL + RING_DROP;
    this.cycle(looks.map((look, i) => this.fineImage(x, y, look).setName(`phone:ringing:${i}`)), RING_MS);
  }

  /** How long the teacher speaks from now, in ms: her mouth and her hand move for it, then she waits; 0 while she is silent. */
  protected teacherSpeaks(): number {
    return 0;
  }

  /**
   * The teacher in the hallway behind the open door (ft_1_27.AC2), as a visitor stands there, by her actor's look: she
   * breathes and blinks as she waits and moves as she speaks. Her place, in layout cells.
   */
  private teacherStands(at: Rect, hall: Overlay, look: SceneLook): Rect {
    const spot = hallSpot(roomCamera()), hung = lensPlace(spot.x, spot.y), feet = { x: hung.x - TEACHER_NEARER, y: hung.y }, { idle, talk } = teacherLooks(look.phase);
    const laid = (frames: readonly FigureFrame[], name: string) => frames.map((frame) => {
      const { poses: [pose], box } = hallwayPoses(frame, feet, hall);
      return { box, image: this.fineImage(at.x * ART_DETAIL + pose!.x, at.y * ART_DETAIL + pose!.y, pose!.art).setName(name) };
    });
    const waits = laid(idle, 'teacher'), speaks = laid(talk, 'teacher:talk'), { box } = waits[0]!;
    const ms = this.teacherSpeaks(), from = this.game.loop.time;
    const show = (time: number): void => {
      const now = time - from < ms ? speaks : waits, step = Math.floor((time * (now === speaks ? TEMPLATE_STATES.talk : TEMPLATE_STATES.idle).fps) / 1000) % now.length;
      for (const frames of [waits, speaks]) frames.forEach(({ image }, i) => image.setVisible(frames === now && i === step));
    };
    const still = (): void => [...waits, ...speaks].forEach(({ image }, i) => image.setVisible(i === 0));
    if (motionAllowed()) {
      show(from);
      this.animators.push(show);
    } else still();
    return { x: at.x + Math.floor(box.x / ART_DETAIL), y: at.y + Math.floor(box.y / ART_DETAIL), w: Math.ceil(box.w / ART_DETAIL), h: Math.ceil(box.h / ART_DETAIL) };
  }

  /** `who` waiting in the doorway (ft_Y_17.AC3): the painted visitor in the hallway, or a placeholder box on the door's foot until its look is painted (TODO(painter, R3) in ft_Y_17); its place, in layout cells. */
  private waiting(who: Carrier, at: Rect, door: Rect, hall: Overlay, look: SceneLook): Rect {
    const visitor = paintedVisitor(who);
    if (!visitor) {
      const figure = doorwayFigure(door), r = { ...figure, x: at.x + figure.x, y: at.y + figure.y };
      this.root.add(new PixelImage(this, r.x, r.y, carrierBox(who, r.w, r.h)).setName('carrier'));
      return r;
    }
    // the painted visitor in the hallway behind the open door, cut to the doorway, bobbing a little (`CARRIER_BOB`)
    const spot = hallSpot(roomCamera()), feet = lensPlace(spot.x, spot.y);
    const { poses, box } = hallwayPoses(hallwayFrames(visitor, look.phase)[0]!, feet, hall);
    const images = poses.map((p, i) => this.fineImage(at.x * ART_DETAIL + p.x, at.y * ART_DETAIL + p.y, p.art).setName(i === 0 ? 'carrier' : 'carrier:bob'));
    this.cycle(images, CARRIER_BOB.ms);
    return { x: at.x + Math.floor(box.x / ART_DETAIL), y: at.y + Math.floor(box.y / ART_DETAIL), w: Math.ceil(box.w / ART_DETAIL), h: Math.ceil(box.h / ART_DETAIL) };
  }
}
