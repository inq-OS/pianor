import { cloudTones, rainClouds } from './ui/pixel/overcast';
import { inWeather } from './ui/pixel/rain';
import { ART_DETAIL } from '../core/layout/frame';
import { LANTERN_SHAPE, LANTERN_WAY, lanternPlan } from '../core/layout/lantern';
import { MAIN_MENU, mainMenuLayout } from '../core/layout/mainMenu';
import { rectBottom, rectCentre, rectRight, type Rect } from '../core/layout/rect';
import { MAX_PLAYERS } from '../core/progression/playerNames';
import type { SceneLook } from '../core/sky/sceneLook';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { openAdmin, openTeacher, powerUserEntry } from './adminGuard';
import { fullAccess } from './fullAccess';
import { contextOf } from './context';
import { MAKER_KEY } from './MenuScene';
import type { NameData } from './NameScene';
import { startScene } from './scenes';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import type { LetteringText } from './ui/lettering/LetteringText';
import { sharpMeasure } from './ui/pixel/font';
import { GAME_TITLE_PALETTE, GAME_TITLE_SHADOW, paintGameTitle } from './ui/lettering/title';
import { INKS, SETS } from './ui/lettering/lettering';
import { ICONS } from './ui/pixel/iconArt';
import { tinted } from './ui/pixel/frames';
import { activeMark, addPlate, parchment } from './ui/pixel/menuArt';
import { C } from './ui/pixel/palette';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { PAINTED } from './ui/pixel/keri/keriPictures';
import { SCROLL_SLOPE } from './ui/pixel/paint/parchmentScroll';
import { onSheet, scrollGear, scrollHat, scrollPiano } from './ui/pixel/scrollTools';
import { lookNow } from './visit/lookNow';
import { GUST_MS, cloudCourses, daySky, lookMs } from './ui/pixel/windMotion';
import { airOf } from './ui/pixel/windField';
import { glowAt } from './ui/pixel/flicker';
import { areaRound } from './help/areas';

/** Room round the line that says progress cannot be saved, in the sky between the scroll and the lantern. */
const NO_SAVE_GAP = 4;
/** The offer to set up a new piano: its buttons' height, the drop from its line to them, their side room and gap, and how far it goes down under the no-save line. */
const OFFER = { h: 15, drop: 11, side: 8, gap: 5, underNotice: 58 } as const;
/** The column where the lantern's roof begins, in cells of the picture. */
const LANTERN_LEFT = Math.floor((LANTERN_SHAPE.x - LANTERN_SHAPE.corniceWide * LANTERN_SHAPE.ring) / ART_DETAIL);

/** However little of the sky the day's cover leaves, at least this many clouds show. */
const LEAST_CLOUDS = 3;
/** The parchment a written name keeps free at its line's two ends, in layout cells: a name begins six cells in (`PixelButton`). */
const NAME_MARGIN = MAIN_MENU.line.margin;
/**
 * The players' names in the display lettering (d321), in layout cells: the small letters' height and the least a long name is
 * written at before it is cut. AX-3 provisional: the sizes.
 */
const NAME_LETTERING = { xHeight: 5.3, least: 2.5 } as const;
/**
 * Where a lettered name's line starts on its line of the sheet, in cells: in from the left as a written name (`PixelButton`),
 * and up from the line's foot; `lean` is the room the italic's last letter leans out past its pen's end; `firstClimb` how far
 * the first line's ink may climb over its line's start, so it stays clear under the red flourish below the pictures at the
 * sheet's head, and `firstLeast` the least a long first name is written at before it is cut; `under` how far under the
 * line the pointer's red line runs.
 */
const NAME_LINE = { indent: 6, foot: 2.5, lean: 4, firstClimb: 11, firstLeast: 3.4, under: 2.5 } as const;
/** How much of a damaged save's lettered name shows: faded, as its ink was. */
const DAMAGED_ALPHA = 0.5;
/** A choice under the gear, written on a scrap of the same parchment: as wide as a line of the sheet. */
const GEAR_ITEM = { w: MAIN_MENU.line.w, h: 15 } as const;

/** Data for the main menu: the player picked through their gate is open in another window (d159). */
export interface ProfilesData {
  busy?: boolean;
}

/**
 * The main menu (ft_1_07, the first screen): the lantern of Keri's lighthouse
 * over the island fills the whole screen, one painted picture (`virtual:keri-pictures`, made when the game is built)
 * with what moves laid over it. In its upper left lies the parchment scroll every menu shares (`mainMenuLayout`,
 * `parchmentScroll`), on which the players are written one under the other, the active one marked with a
 * star; an outlined "+" on the next free line, which asks for a new player's name; and at its foot a keyboard, the
 * bare piano that saves nothing, the academic hat (the teacher's screen, d145), and the gear, which holds Credits and Admin on a scrap of parchment. No heading, no toolbar and no band: the
 * screen paints every row itself. Choosing a player makes them active and opens their room (`ProfileDashboardScene`).
 * Rules are in `ProfileService`; this scene only draws and calls it.
 *
 * AX-3 provisional: the keyboard opens the list of own pieces as the piece maker's
 * button did, and the gear opens a small menu, until the bare piano and the settings before a player is picked are built.
 */
export class ProfilesScene extends PixelScene {
  /** No player here yet (d088). */
  protected override toolbarPlayer = false;
  protected override wholeScreen = true;
  protected override keyboardNavigation = true;
  private look: SceneLook | null = null;
  /** The player last picked is open in another window (d159): said on the sheet until a player is opened. */
  private busy = false;

  constructor() {
    super('profiles');
  }

  /** `busy`: the player picked through their password gate is open in another window. */
  init(data?: ProfilesData): void {
    this.busy = data?.busy ?? false;
  }

  /** A scene object is reused on every visit: each visit decides its sky again. */
  override create(): void {
    this.look = null;
    super.create();
    // a piano plugged in or out changes what is offered (ft_1_89)
    const off = contextOf(this).pianos?.onChange(() => { if (this.sys.isActive()) this.redraw(); });
    if (off) this.events.once('shutdown', off);
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const names = new Set(contextOf(this).profiles.profiles.map((p) => p.name));
    return { ...super.helpAreas(), names: areaRound(this.buttons.filter((b) => names.has(b.labelText)).map((b) => b.screenRect())) };
  }

  protected draw(): void {
    const context = contextOf(this);
    const profiles = context.profiles;
    this.registry.set(MAKER_KEY, false);
    this.sky();
    const players = profiles.profiles.slice(0, MAX_PLAYERS);
    // a player whose save cannot be read is still written on the sheet, greyed, so the student sees it was not lost without a word
    const damaged = profiles.damaged.slice(0, MAX_PLAYERS - players.length);
    const layout = mainMenuLayout({ width: this.px.width, height: this.px.height, players: players.length + damaged.length, canAdd: profiles.canAddPlayer && players.length + damaged.length < MAX_PLAYERS, piano: context.flags.editor });
    this.picture(layout.picture);
    // when nothing can be kept (no IndexedDB and no localStorage) the players listed are not the ones saved before, and what
    // is played now is lost on closing: say so here, where a player is picked, not only on the piece list
    // a player already open in another window is not opened here too: the two would write over each other's progress (d159)
    // in the sky under the game's name, between the scroll and the lantern
    const sky = { x: rectRight(layout.sheet) + NO_SAVE_GAP, y: rectBottom(layout.title) + NO_SAVE_GAP, w: LANTERN_LEFT - NO_SAVE_GAP - (rectRight(layout.sheet) - layout.picture.x) - NO_SAVE_GAP };
    const notice = this.busy ? t('menu.playerBusy') : context.savesPersist ? null : t('menu.noSave');
    if (notice) {
      this.label(sky.x, sky.y, notice, C.gold, { maxWidth: sky.w, sharp: true });
    }
    // the scroll, with a flourish of red ink between the two pictures at its head and the names under them
    // the scroll holds the pictures at its head and every line a device may fill, whoever is written on it
    const written: Rect = { x: layout.gear.x + layout.gear.w - MAIN_MENU.line.w, y: layout.gear.y, w: MAIN_MENU.line.w, h: rectBottom(layout.sheet) - MAIN_MENU.foot - layout.gear.y };
    this.parchmentScroll(written, layout.gear.h + MAIN_MENU.tools.gap / 2 + 1, layout.sheet.y);
    this.title(layout.title);

    players.forEach((summary, i) => {
      const line = layout.players[i]!, active = summary.id === profiles.profile.id;
      this.nameButton(line, summary.name, i === 0, { onClick: () => void this.open(summary.id) }).setActive(active);
      // the active player's line carries the lantern's star, in red ink in the sheet's margin
      if (active) {
        const mark = tinted(activeMark(), C.redDark, C.redDark);
        this.root.add(new PixelImage(this, line.x - 2, line.y + Math.floor((line.h - mark.height) / 2), mark));
      }
    });
    damaged.forEach((summary, i) => {
      const line = layout.players[players.length + i]!;
      const name = summary.name === '' ? t('menu.damagedName') : summary.name;
      this.nameButton(line, name, players.length + i === 0, { disabled: true, tooltip: t('menu.damagedSave'), onClick: () => undefined });
    });
    // the next free line asks for a free name; it is gone once the device has eight players (ft_1_07.AC10)
    // its broken line leans with the sheet, its foot's left corner on the line's (`addPlate`), pressed on that slanted box
    if (layout.add) {
      const add = layout.add, rise = Math.round(add.w * SCROLL_SLOPE);
      const plus = this.button({ ...rectCentre(add), label: t('menu.newPlayer'), sharp: true, picture: createBitmap(add.w, add.h), rise: add.w * SCROLL_SLOPE, onClick: () => startScene(this, 'name', newPlayerBox()) });
      const plate = new PixelImage(this, add.x, add.y - rise, addPlate(add.w, add.h, rise));
      this.root.add(plate);
      plus.attach(plate);
    }
    // the things at the sheet's head (`scrollTools`), painted as things set on the scroll and standing on its slanted line:
    // each pressed on its box raised by the rise from the line's left end to its middle
    const lineLeft = layout.gear.x + layout.gear.w - MAIN_MENU.line.w;
    const thing = (r: Rect, art: Bitmap, label: string, onClick: () => void): PixelButton => {
      const button = this.button({ ...rectCentre({ ...r, y: r.y - Math.round((r.x + r.w / 2 - lineLeft) * SCROLL_SLOPE) }), label, picture: createBitmap(r.w, r.h), onClick });
      // its foot's left corner on the line where it runs under the picture's left side, in the box's middle
      const left = r.x * ART_DETAIL + Math.floor((r.w * ART_DETAIL - art.width) / 2);
      const stood = onSheet(art, SCROLL_SLOPE);
      const foot = (r.y + r.h) * ART_DETAIL - Math.round((left - lineLeft * ART_DETAIL) * SCROLL_SLOPE);
      button.attach(this.fineImage(left, foot - stood.height, stood));
      return button;
    };
    // the bare piano: the list of own pieces straight from here, with no player's room in between; saves no progress
    if (layout.piano) thing(layout.piano, scrollPiano(), t('menu.pieceMaker'), () => { this.registry.set(MAKER_KEY, true); startScene(this, 'menu'); });
    // the academic hat: the teacher's screen, behind her own password (ft_1_26.AC1, d140, d145)
    thing(layout.hat, scrollHat(), t('teacher.open'), () => openTeacher(this));
    const gear: PixelButton = thing(layout.gear, scrollGear(), t('menu.creditsAdmin'), () =>
      this.openMenu(gear, [
        { label: t('menu.creditsButton'), onPick: () => startScene(this, 'credits') },
        // straight in while the admin features are open (30 minutes after the password, ft_1_07.AC8)
        { label: t('admin.open'), onPick: () => openAdmin(this) },
        // the errand manager, only for the active player while a power user, behind their own password (ft_Y_20.AC6)
        ...(fullAccess(this) ? [{ label: t('menu.errands'), onPick: () => startScene(this, powerUserEntry(this), { back: 'profiles' }) }] : []),
      ], { cell: GEAR_ITEM, columns: 1, paper: (w, h) => parchment(w, h) }),
    );
    this.pianoOffer(sky.x, sky.y + (notice ? OFFER.underNotice : 0));
    // the door in the top left corner leaves the game (the server stops, the window closes); if the window would not close,
    // a goodbye picture says so. AX-3 provisional: no "are you sure" (nothing is lost, the game starts again with a double-click).
    this.button({ ...rectCentre(layout.door), label: t('menu.leaveGame'), icon: ICONS.quit, iconOnly: true, onClick: () => void contextOf(this).leave().then(() => startScene(this, 'goodbye')) });
  }

  /** The game's name in brass in the sky, over the head of the scroll (`paintGameTitle`, d321). */
  private title(at: Rect): void {
    const name = paintGameTitle(MAIN_MENU.title.capital), x = at.x * ART_DETAIL, y = at.y * ART_DETAIL;
    this.fineImage(x, y, name.shadow, GAME_TITLE_SHADOW.palette).setAlpha(GAME_TITLE_SHADOW.alpha);
    this.fineImage(x, y, name.picture, GAME_TITLE_PALETTE);
  }

  /** A piano the game does not know is attached (ft_1_89): set it up, or not now. The game plays with it either way. */
  private pianoOffer(x: number, y: number): void {
    const { pianos } = contextOf(this);
    const piano = pianos?.attached();
    if (!pianos || !piano?.offer) return;
    this.label(x, y, clipToWidth(t('pianoSetup.offer', { name: piano.name || t('pianoSetup.unnamed') }), this.px.width - x - NO_SAVE_GAP, sharpMeasure), C.gold, { sharp: true });
    let left = x;
    const answer = (label: string, onClick: () => void) => {
      const w = sharpMeasure(label) + 2 * OFFER.side;
      this.button({ x: left + w / 2, y: y + OFFER.drop + OFFER.h / 2, width: w, height: OFFER.h, label, sharp: true, onClick });
      left += w + OFFER.gap;
    };
    answer(t('pianoSetup.start'), () => startScene(this, 'pianoSetup'));
    answer(t('pianoSetup.later'), () => pianos.notNow(piano.key));
  }

  /**
   * A player's line on the sheet: the name written on the scroll in the display lettering's angled set (d321), in capitals,
   * its line rising with the scroll's lines from the line's left end, pressed on its slanted box (`rise`); or, when the lettering lacks one of its letters, in the sharp text. A name too long
   * for its line (an imported save's: the line holds twelve of the widest letters whole) is written smaller, then cut,
   * never wrapped. A damaged save's name is faded, as its ink was.
   */
  private nameButton(line: Rect, name: string, first: boolean, options: { disabled?: boolean; tooltip?: string; onClick: () => void }): PixelButton {
    const room = line.w - NAME_MARGIN;
    // the first line climbs toward the pictures at the sheet's head: a long name there is written a little smaller, then
    // cut, so it stays clear under the flourish
    const close = Math.min(1, line.h / MAIN_MENU.line.h), lettering = { ...NAME_LETTERING, xHeight: NAME_LETTERING.xHeight * close };
    const size = first ? { ...lettering, least: NAME_LINE.firstLeast * close, rise: NAME_LINE.firstClimb } : lettering;
    const lettered = this.lettering(line.x + NAME_LINE.indent, line.y + line.h - NAME_LINE.foot - NAME_LINE.indent * SCROLL_SLOPE, [name], { set: 'angled', caps: true, ink: INKS.scroll, ...size, room: room - NAME_LINE.lean });
    if (!lettered) return this.button({ ...rectCentre(line), label: clipToWidth(name, room, sharpMeasure), look: 'ink', align: 'left', sharp: true, rise: line.w * SCROLL_SLOPE, ...options });
    if (options.disabled) lettered.setAlpha(DAMAGED_ALPHA);
    // under the pointer a line of red ink climbs under the name, as its letters do
    let underline: PixelImage | null = null;
    const button = this.button({
      ...rectCentre(line), label: name, look: 'ink', align: 'left', ownLabel: true, rise: line.w * SCROLL_SLOPE, ...options,
      onHover: (over) => {
        underline?.destroy();
        underline = over && !options.disabled && !lettered.isDestroyed ? this.climbingLine(lettered) : null;
      },
    });
    button.attach(lettered);
    return button;
  }

  /** A dashed line of red ink under a lettered name, from its line's start to its end, climbing with it. */
  private climbingLine(name: LetteringText): PixelImage {
    const tan = Math.tan((SETS.angled.turn * Math.PI) / 180);
    const length = Math.max(4, Math.floor(name.letterBox.right - NAME_LINE.lean));
    const rise = Math.round(length * tan);
    const line = createBitmap(length, rise + 1);
    for (let x = 0; x < length; x++) if (x % 9 !== 7) line.pixels[(rise - Math.round(x * tan)) * length + x] = C.redDark;
    const image = new PixelImage(this, Math.round(name.x), Math.round(name.y + NAME_LINE.under) - rise, line);
    this.root.add(image);
    return image;
  }

  /**
   * Opens a player's room, unless another window holds that player: then the sheet stays and says so. A player with their
   * own password or PIN opens through its gate (ft_1_07.AC13).
   */
  private async open(id: string): Promise<void> {
    const locked = await contextOf(this).profileLocks.hasActivePassword(id).catch(() => false);
    if (locked) {
      startScene(this, 'profileGate', { id });
      return;
    }
    const result = await contextOf(this).profiles.switchTo(id).catch(() => 'unreadable' as const);
    if (result === 'busy') {
      this.busy = true;
      this.redraw();
      return;
    }
    startScene(this, 'profile');
  }

  /** The lantern over Keri in `at` (layout cells): the picture with its sky bare, the day's clouds, what stands before the sky, the light in the lens. */
  private picture(at: Rect): void {
    const plan = lanternPlan();
    const sky = contextOf(this).flags.sky;
    const now = sky.now ?? Date.now();
    this.look ??= lookNow(this);
    const dry = this.loaded(PAINTED.lantern, this.look.phase, at);
    if (!dry) return;
    const { wind, weather, phase } = this.look, { picture, lit } = inWeather(dry, weather);
    // the player's room is the next screen on the way to the piano: its picture loads while the menu is shown
    PAINTED.room.load(this.look.phase).catch(() => undefined);
    const { palette } = picture;
    const origin = { x: at.x * ART_DETAIL, y: at.y * ART_DETAIL };
    const laid = (o: { x: number; y: number; frames: readonly Bitmap[] }, colours = palette) => o.frames.map((frame) => this.fineImage(origin.x + o.x, origin.y + o.y, frame, colours));
    // everything on one wind whose gusts cross the picture (`windField.ts`)
    const seed = daySky(now, wind).seed, width = picture.frames[0]!.width;
    const air = airOf(wind, LANTERN_WAY, seed);
    const sway = lookMs(wind, picture.frames.length), gusting = { fade: true, clock: (time: number) => air.time(time, width / 2) };
    this.cycle(laid({ x: 0, y: 0, frames: picture.frames }), sway, undefined, gusting);
    // the water's strokes, glints and bands, each on its own course (`paint/live.ts`)
    this.liveWater(picture.water, origin, palette, GUST_MS[wind]!, seed, air);
    if (weather === 'rain') this.overcast({ ...origin, w: width, h: picture.frames[0]!.height }, plan.horizon, cloudTones(picture.clouds, palette), air, seed);
    const painted = picture.clouds.map((c) => ({ x: c.x, y: c.y, width: c.bitmap.width, height: c.bitmap.height, near: Math.max(0, 1 - c.y / plan.horizon) }));
    const courses = cloudCourses(painted, width, wind, daySky(now, wind, weather), LEAST_CLOUDS);
    this.drift(picture.clouds.map((c, i) => ({ bitmap: c.bitmap, course: courses[i]! })), { ...origin, w: width }, LANTERN_WAY, weather === 'rain' ? rainClouds(picture.clouds, palette) : palette, air);
    this.cycle(laid(picture.fore), sway, undefined, gusting);
    // the flame in the lens wanders up and down in strength, never on a beat (`flicker.ts`)
    this.blend(laid(picture.light, lit.palette), (time) => glowAt(time, picture.light.frames.length, 9 + (seed % 100)));
    if (weather === 'rain') for (const sheet of ['far', 'near'] as const) this.rain(sheet, { ...origin, w: width, h: picture.frames[0]!.height }, air, phase, seed);
  }
}

/**
 * The name box a new install opens on (ft_1_07.AC1): no player exists until this name is given, and there is no Back, since
 * the menu would have nobody on it. The page of the new player's look follows, as for any new player.
 */
export function firstPlayerBox(): NameData {
  return { title: newPlayerBox().title, save: newPlayerBox().save };
}

/** The name box for a new player (ft_1_07.AC10): a free name adds the player and opens the page of their look, then their room; Back adds nobody. */
function newPlayerBox(): NameData {
  return {
    title: t('name.ask'),
    save: (scene, name) => contextOf(scene).profiles.createPlayer(name).then((result) => {
      // the book the name is written on opens on the student, to be dressed (ft_1_07.AC18)
      if (result === 'ok') startScene(scene, 'look');
      return result === 'ok' ? null : t(result === 'taken' ? 'name.taken' : result === 'blank' ? 'admin.nameBlank' : 'admin.full', { n: MAX_PLAYERS });
    }),
    back: (scene) => startScene(scene, 'profiles'),
  };
}
