import Phaser from 'phaser';
import { blit, createBitmap, recolor, toRgba, type Bitmap } from './bitmap';
import { FOCUS_RING, barBitmap, focusRingBitmap, inkBarBitmap, inkStar, labelOverflow, panelBitmap, tinted, trayBitmap, type BarColors, type PanelKind, type TrayKind } from './frames';
import { bagPatch, BUBBLE_ALPHA, choicePatch, goldChip, CHOICE_SIZE, OPTION_PLATE, OPTION_SIZE, optionFocus, optionPlate, plateColours, stripCell, wornInk, type PlateLook } from './bubbleArt';
import { C, PALETTE } from './palette';
import { drawnText, letterBoxOf, LINE_GAP, LINE_HEIGHT, renderText, sharpButtonLabel, sharpMeasure, TAIL, type TextOptions } from './font';
import { MASCOT, STAR_EMPTY, STAR_FULL, type MascotFrame } from './sprites';
import { ART_DETAIL } from '../../../core/layout/frame';
import { TOOLTIP_DELAY_MS, tooltipBox } from '../../../core/layout/tooltip';
import { GRADE_STARS } from '../../../core/scoring/stars';
import { SharpText, type SceneText } from './SharpText';
import { iconNameOf, keepsColours } from './iconId';
import { SharpImage } from '../sharp/SharpImage';
import { inkFrame } from '../sharp/inkShapes';
import { sharpIcon } from '../sharp/sharpIcons';
import { iconColours, type SharpIcon } from '../sharp/shapes';

/** The layers over the staff (Kiur, the corner buttons), and where a button's tip stands: over the sheet of music, its prizes and those layers, under the menus. */
export const OVER_STAFF_DEPTH = 20;
const TIP_DEPTH = 30;

/** A second click this soon after its screen opened belongs to the double click that opened it. */
const DOUBLE_CLICK_MS = 600;

/**
 * Phaser objects made from `Bitmap`s. A bitmap becomes a small canvas texture owned by the object, so its memory goes
 * with it. Everything is drawn at one art pixel per pixel and zoomed by whole numbers by the scene's root container
 * (`PixelScene`), which keeps the pixels square and crisp at any screen size.
 */

let nextTexture = 0;

/** Art already in colour, RGBA per pixel (the template character's frames, d142), where a `Bitmap` holds palette indexes. */
export interface RgbaArt {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}

function makeTexture(scene: Phaser.Scene, bitmap: Bitmap | RgbaArt, palette?: readonly number[]): string {
  const key = `pixel-art-${nextTexture++}`;
  // Raw RGBA straight into a texture: a canvas texture would read its pixels back from the GPU every time one is made.
  const rgba = 'rgba' in bitmap ? bitmap.rgba : toRgba(bitmap, palette);
  const texture = scene.textures.addUint8Array(key, new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength), bitmap.width, bitmap.height);
  if (!texture) throw new Error('could not create a texture');
  return key;
}

/** An image drawn from a bitmap. Its top-left corner is at (x, y) in art pixels. */
export class PixelImage extends Phaser.GameObjects.Image {
  private textureKey: string;

  /**
   * `palette` colours the bitmap's indexes (the sky's phase palette, ft_1_14); the base palette when not given.
   * Art already in colour (`RgbaArt`) is shown as it is.
   */
  constructor(scene: Phaser.Scene, x: number, y: number, bitmap: Bitmap | RgbaArt, palette?: readonly number[]) {
    const key = makeTexture(scene, bitmap, palette);
    super(scene, x, y, key);
    this.textureKey = key;
    this.setOrigin(0, 0);
    scene.add.existing(this);
  }

  /**
   * Show another bitmap (of any size) in place of this one, coloured by `palette` (the base palette when not given). An
   * image already destroyed with its screen keeps nothing: a hover that ends as the screen closes (the focus ring leaving
   * a page corner while the book turns its page) changes nothing.
   */
  setBitmap(bitmap: Bitmap, palette?: readonly number[]): this {
    if (!this.scene) return this;
    const old = this.textureKey;
    const key = makeTexture(this.scene, bitmap, palette);
    this.setTexture(key);
    this.textureKey = key;
    this.scene.textures.remove(old);
    return this;
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    const key = this.textureKey;
    super.destroy(fromScene);
    textures?.remove(key);
  }
}

/**
 * An image whose pixels the game paints as it runs (live water, `liveWater.ts`): `show` lays new palette places into
 * its texture in place, with no new texture each time. Index 0 is clear.
 */
export class LiveImage extends Phaser.GameObjects.Image {
  private readonly rgba: Uint8Array;
  private readonly textureKey: string;

  constructor(scene: Phaser.Scene, x: number, y: number, width: number, height: number, private readonly palette: readonly number[]) {
    const key = `pixel-live-${nextTexture++}`;
    const rgba = new Uint8Array(width * height * 4);
    if (!scene.textures.addUint8Array(key, rgba, width, height)) throw new Error('could not create a texture');
    super(scene, x, y, key);
    this.rgba = rgba;
    this.textureKey = key;
    this.setOrigin(0, 0);
    scene.add.existing(this);
  }

  /** Shows `pixels` (palette places, the image's size). */
  show(pixels: Uint8Array): this {
    const { rgba, palette } = this;
    for (let i = 0; i < pixels.length; i++) {
      const index = pixels[i]!, o = i * 4;
      if (index === 0) { rgba[o + 3] = 0; continue; }
      const rgb = palette[index] ?? 0xff00ff;
      rgba[o] = (rgb >> 16) & 0xff;
      rgba[o + 1] = (rgb >> 8) & 0xff;
      rgba[o + 2] = rgb & 0xff;
      rgba[o + 3] = 255;
    }
    this.texture.source[0]?.update();
    return this;
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    const key = this.textureKey;
    super.destroy(fromScene);
    textures?.remove(key);
  }
}

/** A box filled with one bitmap over and over (a sheet of rain), which `slideTo` moves within it; both in the bitmap's own pixels. */
export class TiledImage extends Phaser.GameObjects.TileSprite {
  private readonly ownTexture: string;

  constructor(scene: Phaser.Scene, x: number, y: number, width: number, height: number, private readonly tile: RgbaArt) {
    const key = makeTexture(scene, tile);
    super(scene, x, y, width, height, key);
    this.ownTexture = key;
    this.setOrigin(0, 0);
    scene.add.existing(this);
  }

  slideTo(x: number, y: number): this {
    // kept within one tile, so that it stays exact however long the screen is open
    return this.setTilePosition(-x % this.tile.width, -y % this.tile.height);
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    super.destroy(fromScene);
    textures?.remove(this.ownTexture);
  }
}

/** Text in the pixel font. `text` holds the string, so tests and screen readers can read what is drawn. */
export class PixelText extends PixelImage {
  readonly pixelText = true;
  text: string;
  /**
   * The box the letters fill, in the text's own pixels (before any scale): from the top of the capitals to the bottom of
   * the last line, its tails included only when a letter on that line has one, so labels with and without tails share a baseline.
   */
  letterBox: { left: number; top: number; right: number; bottom: number };

  private options: TextOptions;
  /** The letters as drawn last, kept so `lineBoxes` can find each line's ink. */
  private drawn: Bitmap;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, options: TextOptions) {
    const { bitmap, letterBox } = PixelText.draw(text, options);
    super(scene, x, y, bitmap);
    this.options = options;
    this.text = text;
    this.letterBox = letterBox;
    this.drawn = bitmap;
  }

  /**
   * Each line of the text as drawn, from its first to its last inked column and over its line's rows, in the scene's art
   * pixels (scale and position applied); a line with no ink is left out. The tests read where a title stands by these.
   */
  lineBoxes(): { x: number; y: number; width: number; height: number }[] {
    const { width, height, pixels } = this.drawn;
    const scale = this.displayWidth / Math.max(1, width);
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    for (let top = 0; top < height; top += LINE_HEIGHT) {
      let left = width, right = -1;
      for (let y = top; y < Math.min(height, top + LINE_HEIGHT - LINE_GAP); y++) {
        for (let x = 0; x < width; x++) {
          if (pixels[y * width + x] === 0) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
      if (right >= left) boxes.push({ x: this.x + left * scale, y: this.y + top * scale, width: (right - left + 1) * scale, height: (LINE_HEIGHT - LINE_GAP) * scale });
    }
    return boxes;
  }

  setText(text: string): this {
    if (text === this.text) return this;
    this.text = text;
    return this.show(text, this.options);
  }

  /** Draw the same text again with other colours, wrapping or alignment. */
  setOptions(options: TextOptions): this {
    this.options = options;
    return this.show(this.text, options);
  }

  /**
   * The text as written is shown in small capitals in Estonian (ft_0_18, d086), by the active language's case; `keepCase`
   * draws it as written (only with a reason in the caller's code, e.g. a note name such as `Bb`).
   */
  private static draw(text: string, options: TextOptions): { bitmap: Bitmap; letterBox: PixelText['letterBox'] } {
    const bitmap = renderText(drawnText(text, options.keepCase), options);
    return { bitmap, letterBox: letterBoxOf(bitmap) };
  }

  private show(text: string, options: TextOptions): this {
    const { bitmap, letterBox } = PixelText.draw(text, options);
    this.letterBox = letterBox;
    this.drawn = bitmap;
    return this.setBitmap(bitmap);
  }

  /** Put the middle of the text at `cx` (whole art pixels, so letters keep their shape). */
  centerAt(cx: number): this {
    this.x = Math.floor(cx - this.width / 2);
    return this;
  }
}

export interface PixelButtonOptions {
  /** Centre of the button, in art pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  /** A smaller second line under the label. */
  sublabel?: string;
  /**
   * `button` is a blue key, `card` a dark card for a list of choices, `tab` one of a row of choices of which one is chosen
   * (`setActive`): the chosen tab is drawn flat and dark with gold letters, so it reads as "where you are", not as a key
   * that lit up to be pressed. `bandCell` and `bandSlot` are the band's trays (ft_1_20). `ink` is a line written on
   * parchment (the main menu, ft_1_07): no panel at all, letters in dark ink that turn red under the pointer, with a red
   * line drawn under them; its icon is drawn in the same ink.
   */
  look?: 'button' | 'card' | 'tab' | 'bandCell' | 'bandSlot' | 'ink' | 'bubble' | 'bubbleChoice' | 'bagItem';
  /** A cell of the strip whose press is offered now, not switched on: the main action's wood and edge, its sign in light gold (core_03 rule 11). */
  offered?: boolean;
  /** A cell of the strip that is the screen's main action (Play again, Done): a lighter wood with a honey edge (ft_1_20). */
  main?: boolean;
  /** A worn option that is on, beside More on the strip: a gold chip with its picture in dark ink (ft_1_20). */
  worn?: boolean;
  /** With the `ink` look: a box drawn round it by hand, so a small button written on paper reads as something to press (d130). */
  inkBox?: boolean;
  /** With `inkBox`: while chosen (`setActive`) the box is filled with ink and its letters or its line icon are cream, so the chosen one reads at a glance. */
  inkFilled?: boolean;
  /** With the `ink` look on a screen of the application layer (d338): its box, or the line under it, drawn sharp (`inkFrame`). */
  sharpInk?: boolean;
  /** Letters twice as big, for headings. */
  big?: boolean;
  /** `left` puts the label at the left edge (cards), `right` at the right edge (a card on a book's left page); the default centres it. */
  align?: 'center' | 'left' | 'right';
  /** Room kept free at the right end for a small picture the scene draws there (the arrows of a number's button), in art pixels. */
  tail?: number;
  /** Width available to the label in art pixels; the panel width less a margin by default. */
  labelWidth?: number;
  /**
   * The label as already fitted to its field (a piece's title on its book card, `titleLines`, ft_1_12.AC14): these lines
   * at this scale, in place of `plateLabel`'s fit. `label` stays the whole text, for tests and screen readers.
   */
  fitted?: { lines: readonly string[]; scale: number };
  /** What the help says of the button where its words say too little (ft_1_97): a setting's picture with its name written beside it. */
  helpText?: string;
  /** A locked button looks dim and does nothing. */
  disabled?: boolean;
  /** A small picture at the left of the label (ft_1_08, `iconArt.ts`); with `iconOnly` the picture alone, centred, for a button too small for its text. */
  icon?: Bitmap;
  iconOnly?: boolean;
  /** The keyboard's focus shows the tooltip of this button with a label too: a word whose meaning only the tooltip says. */
  focusTip?: boolean;
  /** With `iconOnly`: the middle of the room the icon is centred in, from the button's left side; its own middle by default (a bookmark's symbol at its ribbon's outer end). */
  iconAt?: number;
  /** The icon is drawn on the fine grid (d110), `ART_DETAIL` pixels to a cell: the piece maker's items in the band's slots (`itemArt.ts`). */
  fineIcon?: boolean;
  /** Draw the label as written, not in the language's capitals: a key name such as `Bbm`. */
  keepCase?: boolean;
  /** The label, the sublabel and the tooltip in the application layer's sharp text (`SharpText`, d338), not the pixel font. */
  sharp?: boolean;
  /** The icon drawn sharp (`SharpImage`, d338) where its name has a sharp icon (`sharpIcons.ts`); else its pixel bitmap. */
  sharpIcon?: boolean;
  /**
   * Text shown in a bubble after the pointer rests on the button (`TOOLTIP_DELAY_MS`); an icon-only button shows its label.
   * Tablets have no hover, so a tooltip is a bonus, never the only way to know what a button does (ft_1_08.AC5).
   */
  tooltip?: string;
  /** Where the tooltip's bubble (`size` cells, on a `screen` this large) stands, when not under or over the button: a bubble option's name outside the ring (`bubbleTooltipBox`). */
  tooltipAt?: (size: { w: number; h: number }, screen: { w: number; h: number }) => { x: number; y: number; w: number; h: number };
  /**
   * The button is this picture alone, centred in its box, with no panel and no label drawn (a room object, ft_1_08.AC7).
   * Its label shows in a bubble above it after the pointer rests on it, and at once while it has the keyboard focus.
   */
  picture?: Bitmap;
  /**
   * The button is this image alone, a bare thing on the fine grid the scene has placed (the main menu's corners): lighter
   * under the pointer, a fine pixel lower while pressed. Its label shows as a picture's does.
   */
  thing?: { image: PixelImage; art: Bitmap };
  /**
   * A line on a slanted sheet (the menu scroll's): how many art pixels the box rises from its left end to its right. It
   * is then pressed on that slanted box, not the upright one, so lines rising side by side never take each other's press,
   * and its focus ring leans with it.
   */
  rise?: number;
  /** The least row its name bubble starts at above it (`tooltipBox`'s `top`): under the corner buttons' strip (ft_1_20). */
  tooltipTop?: number;
  /**
   * The scene writes the label itself (a name in the display lettering, d321, attached with `attach`): the button keeps it as
   * hidden text for tests and screen readers and keeps its box, focus and hover, but draws no letters and no straight ink
   * line under the pointer (the scene draws one along its letters, `onHover`).
   */
  ownLabel?: boolean;
  /** Called when the pointer comes onto the button (true) and leaves it (false): a drawer of the piece cabinet pulls out. */
  onHover?: (over: boolean) => void;
  onClick: () => void;
}

/** The palette of a bare thing under the pointer: every colour a quarter of the way to pale honey, but its dark outline. */
const LIT_PALETTE: readonly number[] = PALETTE.map((rgb, place) => place === C.groove ? rgb : [16, 8, 0].reduce((out, s) => out | (Math.round(((rgb >> s) & 255) * 0.75 + ((0xfff0c8 >> s) & 255) * 0.25) << s), 0));

/** A small button written on a page of the book: its ink box, its icon, its letters and its tooltip all sharp (d338). */
export const SHARP_INK_BOX = { look: 'ink', inkBox: true, sharpInk: true, sharp: true, sharpIcon: true } as const;

/** How much of a sharp ink box its thin line takes on each side, where a plate's outline and its light and dark lines take two. */
const SHARP_INK_FRAME = 1;

/** Space between a button's frame and its icon, and between the icon and the label, in art pixels. */
const ICON_PAD = 3;

/** `bitmap` leaned with a slanted line (`PixelButtonOptions.rise`): each column raised by the rise up to it across `width`
 * from the box's left side (`FOCUS_RING` in), sides upright, the picture taller by `rise`. */
function leaning(bitmap: Bitmap, rise: number, width: number): Bitmap {
  if (rise === 0) return bitmap;
  const out = createBitmap(bitmap.width, bitmap.height + rise);
  for (let x = 0; x < bitmap.width; x++) {
    const lift = Math.max(0, Math.min(rise, Math.round(((x - FOCUS_RING) * rise) / width)));
    for (let y = 0; y < bitmap.height; y++) out.pixels[(y + rise - lift) * out.width + x] = bitmap.pixels[y * bitmap.width + x]!;
  }
  return out;
}

/** How much of a faded button is left (`fade`). */
const FADED = 0.2;

/** A tappable panel with a label. Fires on release, so the tap that started a new scene cannot press a button there. */
export class PixelButton {
  readonly objects: Phaser.GameObjects.GameObject[];
  disabled: boolean;
  private readonly panel: PixelImage;
  private readonly label: SceneText;
  private readonly sublabel: SceneText | null;
  /** Screen pixels to an art pixel of the container the button is in: a sharp label is rendered at it. */
  private readonly zoom: number;
  private readonly look: NonNullable<PixelButtonOptions['look']>;
  /** The row a bare thing stands at while it is not pressed. */
  private readonly thingTop: number;
  private active = false;
  private armed = false;
  private ring: PixelImage | null = null;
  private hover = false;
  private pointerIn = false;
  private down = false;
  /** When the primary press now on this button began (the pointer's down time), or null: a release fires only that press. */
  private pressedAt: number | null = null;
  private readonly box: { x: number; y: number; width: number; height: number };
  /** The room the label wraps in, in its own art pixels (wider than the plate's room when the label is shrunk onto one line). */
  private maxLabelWidth: number;
  /** The label's scale: 2 for a big one, below 1 for a sharp one shrunk to its plate (`plateLabel`). */
  private labelScale = 1;
  private readonly icon: PixelImage | null;
  /** The icon as it was given, before the band's tint. */
  private iconArt: Bitmap | null;
  /** The icon drawn sharp over the pixel one, which is then hidden (`sharpIcon`): null while the icon has no sharp shape. */
  private sharpImage: SharpImage | null = null;
  /** A round option of a bubble on an application screen (d338), drawn sharp in place of its pixel plate; null elsewhere. */
  private sharpPlate: Phaser.GameObjects.Graphics | null = null;
  /** The box or line of a button written on paper, drawn sharp in place of its pixel one (`sharpInk`); null elsewhere. */
  private sharpFrame: SharpImage | null = null;
  private tip: (PixelImage | SceneText)[] = [];
  /** The tip's own layer while it shows: the button's may lie under the staff. */
  private tipLayer: Phaser.GameObjects.Container | null = null;
  private tipTimer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, private readonly options: PixelButtonOptions) {
    // a box from a scaled figure can be a fraction of a pixel wide: its face is drawn in whole pixels (a texture has no half one)
    const width = Math.max(1, Math.round(options.width));
    const height = Math.max(1, Math.round(options.height));
    this.disabled = options.disabled === true;
    this.look = options.look ?? 'button';
    this.zoom = parent.scaleX;
    this.thingTop = options.thing?.image.y ?? 0;
    const left = Math.floor(options.x - width / 2);
    const top = Math.floor(options.y - height / 2);
    this.box = { x: left, y: top, width, height };
    // a plate of the bubble is drawn larger than its box, centred on it, and see-through; a press counts in the box only
    const over = this.overhang();
    this.panel = new PixelImage(scene, left - over, top - over, this.face());
    if (this.isBubble()) this.panel.setAlpha(BUBBLE_ALPHA);
    if (this.roundSharp()) this.sharpPlate = scene.add.graphics().setAlpha(BUBBLE_ALPHA);
    if (this.inkSharp()) this.sharpFrame = new SharpImage(scene, left, top, this.inkShape(), new Map(), this.zoom);
    const iconScale = options.fineIcon ? 1 / ART_DETAIL : 1;
    this.maxLabelWidth = 0; // set by fitLabel
    this.label = this.text(scene, this.fitLabel(options.label), this.labelStyle());
    this.label.setScale(this.labelScale);
    // an icon-only or picture button keeps its label as text (tests and screen readers read it) but does not draw it
    if (options.iconOnly || options.picture || options.ownLabel) this.label.setVisible(false);
    this.iconArt = options.icon ?? null;
    this.icon = options.icon ? new PixelImage(scene, 0, 0, this.iconShown(options.icon)).setScale(iconScale) : null;
    this.sublabel = options.sublabel === undefined ? null : this.text(scene, options.sublabel, this.subStyle());
    const drawn: Phaser.GameObjects.GameObject[] = [this.panel, ...(this.sharpPlate ? [this.sharpPlate] : []), ...(this.sharpFrame ? [this.sharpFrame] : []), ...(this.icon ? [this.icon] : []), this.label, ...(this.sublabel ? [this.sublabel] : [])];
    parent.add(drawn);
    this.objects = drawn;
    if (options.thing) this.attach(options.thing.image);
    this.drawSharpIcon();
    this.drawSharpPlate();
    this.layout();

    // A disabled button takes no press and no hover look; its tooltip still explains why it is off (when it has one).
    const rise = options.rise ?? 0;
    if (rise !== 0) this.panel.setInteractive({ hitArea: new Phaser.Geom.Polygon([0, 0, width, -rise, width, height - rise, 0, height]), hitAreaCallback: Phaser.Geom.Polygon.Contains, useHandCursor: !this.disabled });
    else if (over > 0) this.panel.setInteractive({ hitArea: new Phaser.Geom.Rectangle(over, over, width, height), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: !this.disabled });
    else this.panel.setInteractive({ useHandCursor: !this.disabled });
    const enter = (pointer: Phaser.Input.Pointer): void => {
      // the press that began here and slid off shows pressed again when it comes back, as its release here fires it
      const back = pointer.primaryDown && this.pressedAt === pointer.downTime;
      if (!this.disabled) this.set({ hover: true, ...(back ? { down: true } : {}) });
      this.pointerIn = true;
      options.onHover?.(true);
      this.scheduleTooltip();
    };
    this.panel.on('pointerover', enter);
    // a layer cleared away with its buttons takes the tip along
    this.panel.once('destroy', () => this.hideTooltip());
    // a button that moved out from under a resting pointer and back (`setArea`) hears no `pointerover`: Phaser never saw it go
    this.panel.on('pointermove', (pointer: Phaser.Input.Pointer) => { if (!this.pointerIn) enter(pointer); });
    this.panel.on('pointerout', () => {
      this.pointerIn = false;
      // the keyboard focus keeps what the pointer woke lit (Kiur, a lamp, a door)
      if (!this.focused) options.onHover?.(false);
      this.hideTooltip();
      // a picture keeps its name up while it has the keyboard focus
      if (options.picture && this.focused) this.showTooltip();
      this.set({ hover: false, down: false });
    });
    // only the main button presses (a finger is one too): a right press opens the bubble, never the button under it (ft_1_20.AC19)
    this.panel.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return;
      if (!this.pointerIn) enter(pointer);
      this.pressedAt = pointer.downTime;
      this.hideTooltip();
      if (!this.disabled) this.set({ down: true });
    });
    this.panel.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.set({ down: false });
      // only the press that began on this button fires it: never one that began elsewhere and slid on, nor one that opened
      // the bubble under the finger (a long press) or the pointer (a right click)
      const own = this.pressedAt === pointer.downTime;
      this.pressedAt = null;
      if (pointer.button !== 0 || this.disabled || !own) return;
      // the second click of a double click whose first opened this screen (a place on the map, then the piano under the same spot in the room)
      const event = pointer.event as MouseEvent | undefined;
      const opened = (scene as { screenOpenedAt?: number }).screenOpenedAt;
      if (event && event.detail >= 2 && opened !== undefined && event.timeStamp - opened < DOUBLE_CLICK_MS) return;
      options.onClick();
    });
  }

  /**
   * The label as shown (d338): a sharp one that would spill out of its plate (wrapped past the plate's rows, or a word wider
   * than it) is shrunk onto one line, and cut below the smallest scale (`plateLabel`); a pixel one as it is.
   */
  private fitLabel(text: string): string {
    const big = this.options.big === true ? 2 : 1;
    this.labelScale = big;
    this.maxLabelWidth = Math.floor((this.options.labelWidth ?? this.box.width - 8 - this.iconRoom()) / big);
    if (!this.options.sharp || this.options.iconOnly || this.options.picture || this.options.ownLabel) return text;
    const fitted = this.options.fitted;
    if (fitted && text === this.options.label) {
      this.labelScale = big * fitted.scale;
      // the lines are broken already: wide enough that they are never broken again
      this.maxLabelWidth = Math.ceil(Math.max(...fitted.lines.map((line) => sharpMeasure(line)))) + 8;
      return fitted.lines.join('\n');
    }
    const fit = sharpButtonLabel(text, this.box, { ...(this.options.labelWidth === undefined ? {} : { labelWidth: this.options.labelWidth }), iconRoom: this.iconRoom(), big: big === 2, sublabel: this.options.sublabel !== undefined });
    if (fit.scale < 1) {
      this.labelScale = big * fit.scale;
      this.maxLabelWidth = Math.ceil(fit.room / fit.scale) + 1;
    }
    return fit.text;
  }

  private iconRoom(): number {
    const icon = this.options.icon;
    return icon && !this.options.iconOnly ? icon.width * (this.options.fineIcon ? 1 / ART_DETAIL : 1) + ICON_PAD : 0;
  }

  /** A text of the button (its label, sublabel or tooltip): sharp on a screen of the application layer (d338), else in the pixel font. */
  private text(scene: Phaser.Scene, value: string, style: TextOptions): SceneText {
    return this.options.sharp ? new SharpText(scene, 0, 0, value, style, this.zoom) : new PixelText(scene, 0, 0, value, style);
  }

  /** Extra pictures that belong to this button (stars, badges): they go away with it. */
  attach(...extra: Phaser.GameObjects.GameObject[]): void {
    this.objects.push(...extra);
  }

  /** The button's label as it was given (an icon-only button keeps one too): what it is, across a redraw. */
  get labelText(): string {
    return this.options.label;
  }

  /** Whether it is a form's button, in a box of its own: not a word written on a page. */
  get boxed(): boolean {
    return this.options.inkBox === true || this.look !== 'ink';
  }

  /** The button's rectangle in art pixels, for placing things on it. */
  get rect(): { x: number; y: number; width: number; height: number } {
    return this.box;
  }

  /** Toggle the "switched on" look, for a hint that is on. */
  setActive(active: boolean): void {
    this.active = active;
    this.paint();
  }

  /** A band slot on a purple ground: the item a click on the staff writes with (the piece maker's notes or rests). */
  setArmed(armed: boolean): void {
    if (armed === this.armed) return;
    this.armed = armed;
    this.paint();
  }

  /** Draw (or remove) the ring that shows the button has the keyboard focus. */
  setFocused(focused: boolean): void {
    if (focused === (this.ring !== null)) return;
    if (!focused) {
      this.ring?.destroy();
      this.ring = null;
      if (this.unlabelled()) this.hideTooltip();
      if (!this.pointerIn) this.options.onHover?.(false);
      return;
    }
    this.options.onHover?.(true);
    const { x, y, width, height } = this.box;
    const over = this.overhang();
    const rise = Math.round(this.options.rise ?? 0);
    this.ring = this.isBubble()
      ? new PixelImage(this.panel.scene, x - over - 2, y - over - 2, optionFocus(width + 2 * over))
      : new PixelImage(this.panel.scene, x - FOCUS_RING, y - FOCUS_RING - rise, leaning(focusRingBitmap(width, height), rise, width));
    this.panel.parentContainer?.add(this.ring);
    // a picture (or a button of only its icon, as the settings' choices) has no label on it: the keyboard shows its name at once
    if (this.unlabelled()) {
      this.hideTooltip();
      this.showTooltip();
    }
  }

  private unlabelled(): boolean {
    return this.options.picture !== undefined || this.options.iconOnly === true || this.options.focusTip === true;
  }

  /** The pointer is gone, as when it leaves the canvas: what moving off the button does. */
  leave(): void {
    this.panel.emit('pointerout');
  }

  /** Faint while something under it must be read (a bubble's options over a choice's preview, d286), and as it was after. */
  fade(on: boolean): void {
    if (on === (this.unfaded !== null)) return;
    if (on) this.unfaded = new Map(this.objects.map((o) => [o, (o as unknown as { alpha: number }).alpha]));
    for (const [o, alpha] of this.unfaded!) if (o.scene) (o as unknown as { setAlpha(a: number): void }).setAlpha(on ? alpha * FADED : alpha);
    if (!on) this.unfaded = null;
  }

  private unfaded: Map<Phaser.GameObjects.GameObject, number> | null = null;

  /** See-through by `alpha` (0 to 1), panel, picture and label together: a piece turned off, a map place not yet open. */
  setAlpha(alpha: number): void {
    for (const o of this.objects) (o as unknown as { setAlpha(a: number): void }).setAlpha(alpha);
  }

  /** Press the button as a tap would (the keyboard's Enter); a locked button does nothing. */
  press(): void {
    if (!this.disabled) this.options.onClick();
  }

  /** When the press that began on this button did (the pointer's down time), or null (`heldAgain`). */
  get heldSince(): number | null {
    return this.pressedAt;
  }

  /** Go on with a press that began at `since` on this button before its screen was drawn again: its release here fires it. */
  holdOn(since: number): void {
    this.pressedAt = since;
    if (!this.disabled) this.set({ down: true });
  }

  /** Whether the focus ring is drawn. */
  get focused(): boolean {
    return this.ring !== null;
  }

  /**
   * Lay a clear press area (a `picture` button) on `area`: it goes with somebody who walks (ft_1_24.AC10) or flies
   * (ft_1_66), its ring and its name along with it. Held down it stays where it was pressed until the release, so a press that began on
   * it always counts; and once it has gone from under a resting pointer it is as if the pointer had left it.
   */
  setArea({ x, y, w, h }: { x: number; y: number; w: number; h: number }): void {
    const pointer = this.panel.scene.input.activePointer;
    if (this.pointerIn && this.pressedAt !== null && this.pressedAt === pointer.downTime && pointer.primaryDown) return;
    const { width, height } = this.box, dx = x - this.panel.x, dy = y - this.panel.y;
    Object.assign(this.box, { x, y, width: w, height: h });
    if (w !== width || h !== height) {
      this.options.picture = createBitmap(w, h);
      this.panel.setBitmap(this.face());
    }
    for (const o of [...(this.ring ? [this.ring] : []), ...this.tip]) o.setPosition(o.x + dx, o.y + dy);
    this.panel.setPosition(x, y);
    if (this.pointerIn && !this.panel.getBounds().contains(pointer.worldX, pointer.worldY)) this.leave();
  }

  /** Put a clear press area just over `layer` in the drawing order: of two that overlap, the one put there first takes the press. */
  layOver(layer: Phaser.GameObjects.GameObject): void {
    const parent = this.panel.parentContainer;
    if (!parent) return;
    // one that lies over the layer already `moveAbove` would leave where it is; one from under it leaves its place first, so the layer is one lower
    const at = parent.getIndex(layer);
    parent.moveTo(this.panel, parent.getIndex(this.panel) < at ? at : at + 1);
  }

  /** Show or hide the whole button; a hidden one takes no pointer (a drawer that opens on hover keeps its buttons shut until then). */
  setShown(shown: boolean): void {
    if (!shown) this.leave();
    // the label of a picture or icon-only button is kept for tests and readers but never drawn
    const unseen = this.options.iconOnly || this.options.picture || this.options.ownLabel ? this.label : null;
    // nor the pixel icon a sharp one stands for (d338)
    const replaced = this.sharpImage ? this.icon : null;
    for (const o of this.objects) (o as unknown as { setVisible(v: boolean): void }).setVisible(shown && o !== unseen && o !== replaced);
    if (this.panel.input) this.panel.input.enabled = shown;
  }

  /** Lock or unlock the button (the keyboard switch with no piano to switch for). */
  setDisabled(disabled: boolean): void {
    if (this.disabled === disabled) return;
    this.disabled = disabled;
    this.paint();
  }

  /** Show another picture (a length button that shows rests once rests are written). */
  setIcon(icon: Bitmap): void {
    this.iconArt = icon;
    this.icon?.setBitmap(this.iconShown(icon));
    this.drawSharpIcon();
    this.layout();
  }

  /**
   * Show its name bubble now, as on hover (a press on a place that only says what it is). A finger that lifts leaves the button
   * just after its press, which hides the bubble: there it is shown a frame later and stays until the next touch.
   */
  sayName(): void {
    this.hideTooltip();
    const { scene } = this.panel;
    if (!scene.input.activePointer.wasTouch) return this.showTooltip();
    // not `tipTimer`, which the finger's leaving clears
    scene.time.delayedCall(0, () => {
      if (!this.panel.active) return;
      this.hideTooltip();
      this.showTooltip();
      scene.input.once('pointerdown', () => this.hideTooltip());
    });
  }

  /** Say something else in the tooltip bubble (the piece maker's Save says which levels the piece fits, ft_1_20). */
  setTooltip(text: string): void {
    this.options.tooltip = text;
  }

  /** Show another label (a Listen button that turns into Stop). */
  setLabel(text: string): void {
    // an icon-only button shows its label as its tooltip: keep that up to date too
    this.options.label = text;
    // a label fitted beforehand was fitted for the text it replaces
    delete this.options.fitted;
    const shown = this.fitLabel(text);
    this.label.setOptions(this.labelStyle());
    this.label.setText(shown).setScale(this.labelScale);
    this.layout();
  }

  /** The middle of the button on the screen, in pixels (what a mouse click or a tap should hit). */
  screenCenter(): { x: number; y: number } {
    const m = this.panel.getWorldTransformMatrix();
    const width = this.box.width * Math.abs(m.scaleX);
    const height = this.box.height * Math.abs(m.scaleY);
    // a line on a slanted sheet (`rise`) is pressed on its slanted box: the middle of that, half its rise over the upright one's
    const rise = (this.options.rise ?? 0) * Math.abs(m.scaleY);
    return { x: m.tx + width / 2, y: m.ty + (height - rise) / 2 };
  }

  /** The button's rectangle on the screen, in pixels. */
  screenRect(): { left: number; top: number; right: number; bottom: number } {
    const m = this.panel.getWorldTransformMatrix();
    return { left: m.tx, top: m.ty, right: m.tx + this.box.width * Math.abs(m.scaleX), bottom: m.ty + this.box.height * Math.abs(m.scaleY) };
  }

  /** Whether it is drawn now (`setShown`). */
  get inSight(): boolean {
    return this.panel.visible;
  }

  /** Whether its label can be read on it, written by the button or by the screen. */
  get showsWords(): boolean {
    return this.options.ownLabel === true || (!this.options.iconOnly && !this.options.picture);
  }

  get helpText(): string | null {
    return this.options.helpText ?? null;
  }

  /** The words the button is known by: its label, and its tooltip where it has one. */
  get words(): readonly string[] {
    return [this.labelText, ...(this.options.tooltip ? [this.options.tooltip] : [])];
  }

  /** The tooltip's text while it is shown, else null. */
  get tooltipShown(): string | null {
    return this.tip.length > 0 ? this.tooltipText() : null;
  }

  destroy(): void {
    this.hideTooltip();
    this.ring?.destroy();
    this.ring = null;
    this.objects.forEach((o) => o.destroy());
  }

  /** Each line of the label as drawn, in art pixels (`PixelText.lineBoxes`); none for a button that draws no label. */
  textLines(): { x: number; y: number; width: number; height: number }[] {
    return this.options.iconOnly || this.options.picture || this.options.ownLabel ? [] : this.label.lineBoxes();
  }

  /** Where the words of a line of a list end, in layout cells; undefined for a button with a box, or whose label is not its own. */
  get wordsEnd(): number | undefined {
    const lines = this.boxed || this.options.align !== 'left' ? [] : this.textLines();
    return lines.length === 0 ? undefined : Math.min(this.box.x + this.box.width, this.label.x + this.label.width * this.labelScale + 2);
  }

  /** The label and sublabel as drawn, with how far their letters reach past the frame (`labelOverflow`); tests read it. */
  labelFit(): { label: string; overflow: number } {
    const reach = (text: SceneText, scale: number) => {
      const b = text.letterBox;
      return labelOverflow(this.box, { left: text.x + b.left * scale, top: text.y + b.top * scale, right: text.x + b.right * scale, bottom: text.y + b.bottom * scale }, this.inkSharp() ? SHARP_INK_FRAME : undefined);
    };
    // an icon-only button draws no label; beside an icon, the letters may not reach into the icon either
    const labelReach = this.options.iconOnly || this.options.picture || this.options.ownLabel ? -Infinity : reach(this.label, this.labelScale);
    const iconReach = this.icon && !this.options.iconOnly ? this.icon.x + this.icon.displayWidth + 1 - (this.label.x + this.label.letterBox.left) : -Infinity;
    const overflow = Math.max(labelReach, iconReach, this.sublabel ? reach(this.sublabel, 1) : -Infinity);
    return { label: this.label.text, overflow };
  }

  /** Letters in white with a shadow; dark on the gold of a switched-on button; dim on a locked one. */
  private labelStyle(): TextOptions {
    const align = this.options.align ?? 'center';
    const base = { maxWidth: this.maxLabelWidth, align, ...(this.options.keepCase ? { keepCase: true } : {}) } as const;
    if (this.look === 'bandCell' || this.look === 'bandSlot' || this.isBubble()) return { color: this.disabled ? C.honeyDark : this.active || this.options.offered ? C.goldLight : this.hover ? C.cream : C.honey, ...base };
    if (this.look === 'ink') return { color: this.filled() ? C.cream : this.inkColour(), ...base };
    if (this.disabled) return { color: C.dim, ...base };
    if (this.active && this.look === 'tab') return { color: C.gold, shadow: C.groove, ...base };
    if (this.active) return { color: C.ink, ...base };
    return { color: C.white, shadow: C.groove, ...base };
  }

  private subStyle(): TextOptions {
    const maxWidth = this.options.labelWidth ?? this.box.width - 8;
    const align = this.options.align ?? 'center';
    if (this.disabled) return { color: C.lock, maxWidth, align };
    if (this.filled()) return { color: C.cream, maxWidth, align };
    if (this.active) return { color: C.ink, maxWidth, align };
    // written on parchment, the button's own ink: the plates' dim buff is lost on it
    return { color: this.options.look === 'ink' ? this.inkColour() : C.dim, maxWidth, align };
  }

  /** The ink of a line written on parchment: faded when locked, red under the pointer, black for the one switched on. */
  private inkColour(): number {
    if (this.disabled) return C.buffDeep;
    if (this.hover || this.down) return C.redDark;
    return this.active ? C.ink : C.featherStreak;
  }

  /** Whether the ink box is drawn filled: chosen, and asked to be (`inkFilled`). */
  private filled(): boolean {
    return this.options.inkFilled === true && this.options.inkBox === true && this.active && !this.disabled;
  }

  /** A written line has no panel: only, under the pointer, a line of red ink drawn under it by hand. */
  private inkFace(): Bitmap {
    const { width, height } = this.box;
    const face = createBitmap(width, height);
    if (this.inkSharp()) return face;
    if (this.options.inkBox) {
      // a box drawn by hand: corners left open, a side bowed out a pixel here and there
      const ink = this.inkColour();
      // filled between its top and bottom lines: chosen boxes on neighbouring rows, which share that line, stay apart
      if (this.filled()) { face.pixels.fill(ink, width, (height - 1) * width); return face; }
      for (let x = 1; x < width - 1; x++) {
        face.pixels[x] = ink;
        face.pixels[(height - 1) * width + x] = ink;
      }
      for (let y = 1; y < height - 1; y++) {
        face.pixels[y * width] = ink;
        face.pixels[y * width + width - 1] = ink;
      }
      return face;
    }
    // a name the scene writes itself (`ownLabel`) draws its own line under the pointer, along the name
    if (this.hover && !this.disabled && !this.options.ownLabel) for (let x = 4; x < width - 4; x++) if (x % 9 !== 7) face.pixels[(height - 2 + (x % 23 > 15 ? 1 : 0)) * width + x] = C.redDark;
    return face;
  }

  /** Whether this button's ink box, or the line under it, is drawn sharp (`sharpInk`, d338): its pixel face is then left empty. */
  private inkSharp(): boolean {
    return this.options.sharpInk === true && this.look === 'ink' && !this.options.picture;
  }

  private inkShape(): SharpIcon {
    const { width, height } = this.box;
    return inkFrame(width, height, { ink: this.inkColour(), box: this.options.inkBox === true, filled: this.filled(), active: this.active && !this.disabled, hover: this.hover && !this.disabled && !this.options.ownLabel });
  }

  /** What the panel shows: the frame of its kind, or the picture (sunk a pixel while pressed). */
  private face(): Bitmap {
    const { width, height } = this.box;
    const picture = this.options.picture;
    if (!picture && this.look === 'ink') return this.inkFace();
    const plate = width + 2 * this.overhang();
    // on an application screen the round plate is drawn sharp (`drawSharpPlate`): the pixel face is left empty
    if (!picture && this.look === 'bubble') return this.roundSharp() ? createBitmap(plate, plate) : optionPlate(this.plateLook(), plate);
    // a choice lies on the sausage the scene draws under the row: only a patch under the one in use or the pointer, and a sunk
    // dark one under a greyed one, so its picture still reads
    if (!picture && this.look === 'bubbleChoice') {
      if (this.roundSharp()) return createBitmap(width, height);
      const look = this.plateLook();
      return look === 'plain' ? createBitmap(width, height) : choicePatch(look);
    }
    // a thing in the open backpack lies on the lining: a patch under it only under the pointer or while pressed
    if (!picture && this.look === 'bagItem') return bagPatch(width, height, this.plateLook());
    if (!picture && this.look === 'bandCell' && this.options.worn) return goldChip(width, height);
    if (!picture && this.look === 'bandCell') return stripCell(width, height, (this.options.main || this.options.offered) && this.plateLook() === 'plain' ? 'main' : this.plateLook());
    if (!picture && this.look === 'bandSlot') return trayBitmap(width, height, this.trayKind());
    if (!picture) return panelBitmap(width, height, this.panelKind());
    const face = createBitmap(width, height);
    blit(face, picture, Math.floor((width - picture.width) / 2), Math.floor((height - picture.height) / 2) + (this.down ? 1 : 0));
    return face;
  }

  /** The icon as drawn: an action's picture in the band is in its letters' colour, pale honey, lighter under the pointer and gold when switched on (ft_1_20); any other as given. */
  private iconShown(icon: Bitmap): Bitmap {
    if (keepsColours(icon)) return icon;
    // a picture drawn with an outline keeps a pale fill inside its inked line; a line drawing (the tick, the delete key) is all ink
    // a drawing on its own slip of paper (the settings' pictures): the slip goes, the drawing is inked onto the page, its colours kept
    if (this.look === 'ink' && this.options.inkBox && icon.pixels.includes(C.cream)) return recolor(icon, { [C.cream]: 0, [C.ink]: this.inkColour() });
    if (this.look === 'ink') return icon.pixels.includes(C.ink) ? tinted(icon, C.buffLight, this.inkColour()) : tinted(icon, this.filled() ? C.cream : this.inkColour());
    if (this.options.worn) return wornInk(icon);
    return this.look === 'bandCell' || this.isBubble() ? tinted(icon, this.labelStyle().color ?? C.honey) : icon;
  }

  /**
   * On a screen of the application layer (`sharpIcon`, d338): the icon's sharp shape over its pixel bitmap, in the colours the
   * button shows the bitmap in (tinted, inked, its paper taken away), the bitmap hidden; an icon with no sharp shape yet keeps its bitmap.
   */
  private drawSharpIcon(): void {
    if (!this.options.sharpIcon || !this.icon || !this.iconArt) return;
    const name = iconNameOf(this.iconArt);
    const shape = name ? sharpIcon(name.id) : null;
    if (!name || !shape) {
      this.icon.setVisible(true);
      this.sharpImage?.destroy();
      if (this.sharpImage) this.objects.splice(this.objects.indexOf(this.sharpImage), 1);
      this.sharpImage = null;
      return;
    }
    const colours = iconColours(this.iconArt, this.iconShown(this.iconArt), name.recolour);
    if (this.sharpImage) this.sharpImage.show(shape, colours);
    else {
      const scale = this.options.fineIcon ? 1 / ART_DETAIL : 1;
      this.sharpImage = new SharpImage(this.panel.scene, this.icon.x, this.icon.y, shape, colours, this.zoom, scale).setAlpha(this.icon.alpha);
      this.panel.parentContainer?.addAt(this.sharpImage, this.panel.parentContainer.getIndex(this.icon) + 1);
      this.objects.push(this.sharpImage);
    }
    this.icon.setVisible(false);
  }

  /** Whether this is a plate of the bubble (ft_1_20, d282): drawn by `bubbleArt.ts`, see-through. */
  private isBubble(): boolean {
    return this.look === 'bubble' || this.look === 'bubbleChoice';
  }

  /** How far a bubble's round plate reaches past its box on each side: 2 cells (24 over a 20-cell box); a choice none. */
  private overhang(): number {
    return this.look === 'bubble' ? (OPTION_PLATE - OPTION_SIZE) >> 1 : 0;
  }

  /** The look of a bubble's plate for the button's state. */
  private plateLook(): PlateLook {
    if (this.disabled) return 'off';
    if (this.armed) return this.isBubble() ? 'on' : 'armed';
    if (this.active) return 'on';
    if (this.down) return 'down';
    return this.hover ? 'hover' : 'plain';
  }

  /** The band's trays (ft_1_20): a cell or a slot, lit under the pointer, darker while pressed, marked when switched on. */
  private trayKind(): TrayKind {
    const slot = this.look === 'bandSlot';
    if (this.disabled) return slot ? 'slotEmpty' : 'cellOff';
    // the piece maker's writer (a slot, or a cell of the strip) is on purple while a click writes with it
    if (this.armed) return 'slotArmed';
    if (this.active) return slot ? 'slotOn' : 'cellOn';
    if (this.down) return 'cellDown';
    if (this.hover) return slot ? 'slotHover' : 'cellHover';
    return slot ? 'slot' : 'cell';
  }

  private panelKind(): PanelKind {
    if (this.disabled) return 'locked';
    if (this.active) return this.look === 'tab' ? 'tab' : 'active';
    if (this.look === 'card') return this.down ? 'buttonDown' : this.hover ? 'cardHover' : 'card';
    return this.down ? 'buttonDown' : this.hover ? 'buttonHover' : 'button';
  }

  private set(change: { hover?: boolean; down?: boolean }): void {
    if (change.hover !== undefined) this.hover = change.hover;
    if (change.down !== undefined) this.down = change.down;
    this.paint();
  }

  /** Whether this is a round option of a bubble on an application screen (d338): its plate is then drawn sharp. */
  private roundSharp(): boolean {
    return this.isBubble() && this.options.sharpIcon === true && !this.options.picture;
  }

  /**
   * The round plate of an option drawn sharp (d338): a disc in the plate's fill with a thin rim, light on its upper left and
   * shaded on its lower right, as the pixel plate (`optionPlate`) is, in the same colours for each look.
   */
  private drawSharpPlate(): void {
    const g = this.sharpPlate;
    if (!g) return;
    const look = this.plateLook();
    const colours = plateColours(look);
    const choice = this.look === 'bubbleChoice';
    const r = (choice ? CHOICE_SIZE : OPTION_PLATE) / 2;
    const cx = this.box.x + this.box.width / 2, cy = this.box.y + this.box.height / 2;
    const rgb = (c: number) => PALETTE[c] ?? 0;
    g.clear();
    // a choice lies on its sausage: a patch under it only when lit, pressed, in use or greyed (`choicePatch`)
    if (choice && look === 'plain') return;
    g.fillStyle(rgb(colours.fill), 1).fillCircle(cx, cy, r);
    const rim = 1;
    g.lineStyle(rim, rgb(colours.shade), 1).beginPath().arc(cx, cy, r - rim / 2, -Math.PI / 4, (3 * Math.PI) / 4).strokePath();
    g.lineStyle(rim, rgb(colours.light), 1).beginPath().arc(cx, cy, r - rim / 2, (3 * Math.PI) / 4, (7 * Math.PI) / 4).strokePath();
    // a greyed choice is struck through corner to corner, as the pixel patch is
    if (choice && look === 'off') g.lineStyle(1, rgb(C.honeyDark), 1).lineBetween(cx + r * 0.6, cy - r * 0.6, cx - r * 0.6, cy + r * 0.6);
  }

  private paint(): void {
    this.panel.setBitmap(this.face());
    this.paintThing();
    this.sharpFrame?.show(this.inkShape(), new Map());
    this.drawSharpPlate();
    if (this.icon && this.iconArt && (this.look === 'bandCell' || this.isBubble() || this.look === 'ink')) {
      this.icon.setBitmap(this.iconShown(this.iconArt));
      this.drawSharpIcon();
    }
    this.label.setOptions(this.labelStyle());
    this.sublabel?.setOptions(this.subStyle());
    this.layout();
  }

  private paintThing(): void {
    const { thing } = this.options;
    if (!thing) return;
    thing.image.setBitmap(thing.art, this.hover || this.down ? LIT_PALETTE : PALETTE);
    thing.image.y = this.thingTop + (this.down ? 1 / ART_DETAIL : 0);
  }

  private tooltipText(): string | null {
    return (this.options.tooltip ?? (this.options.iconOnly || this.options.picture ? this.options.label : null)) || null;
  }

  private scheduleTooltip(): void {
    if (this.tooltipText() === null || this.tipTimer) return;
    this.tipTimer = this.panel.scene.time.delayedCall(TOOLTIP_DELAY_MS, () => {
      this.tipTimer = null;
      this.showTooltip();
    });
  }

  /** The bubble with the tooltip's text, under the button (above it at the bottom of the screen), on top of everything. */
  private showTooltip(): void {
    const text = this.tooltipText();
    const parent = this.panel.parentContainer;
    if (text === null || !parent) return;
    const scene = this.panel.scene;
    const letters = this.text(scene, text, { color: C.ink });
    const size = { w: letters.width + 8, h: letters.letterBox.bottom - letters.letterBox.top + 8 };
    const screen = { w: Math.ceil(scene.scale.width / parent.scaleX), h: Math.ceil(scene.scale.height / parent.scaleY) };
    const { x, y, width, height } = this.box;
    const at = this.options.tooltipAt?.(size, screen) ?? tooltipBox({ x, y, w: width, h: height }, size, screen, this.options.picture ? 'above' : 'below', this.options.tooltipTop);
    const bubble = new PixelImage(scene, at.x, at.y, panelBitmap(at.w, at.h, 'bubble'));
    letters.x = at.x + 4;
    letters.y = at.y + 4 - letters.letterBox.top;
    const world = parent.getWorldTransformMatrix();
    this.tipLayer = scene.add.container(world.tx, world.ty, [bubble, letters]).setScale(world.scaleX, world.scaleY).setDepth(Math.max(TIP_DEPTH, parent.depth));
    this.tip = [bubble, letters];
  }

  private hideTooltip(): void {
    this.tipTimer?.remove(false);
    this.tipTimer = null;
    this.tipLayer?.destroy();
    this.tipLayer = null;
    this.tip = [];
  }

  /**
   * Centre the letters (and the sublabel) in the panel; a pressed button sinks one pixel. The letter box is centred, not
   * the whole text picture, whose empty tail rows put a label without tails two pixels high.
   */
  private layout(): void {
    const { x, y, width, height } = this.box;
    const sink = this.down ? 1 : 0;
    const big = this.labelScale;
    const letters = this.label.letterBox;
    const labelHeight = letters.bottom * big;
    // centred on the capitals, tails left out: a word with a tail (g, y) stands on the same baseline as one without
    const capsHeight = Math.max(0, this.label.height - TAIL) * big;
    const subHeight = this.sublabel ? this.sublabel.height + 2 : 0;
    // a label shrunk to its plate (d338) is centred to the fraction: its capitals are no whole number of pixels tall
    const free = (height - capsHeight - subHeight) / 2;
    const centred = y + (this.labelScale < 1 ? free : Math.floor(free)) + sink;
    // a shrunk label of two lines, its last line with a tail, would reach past the plate's inner edge: lift it back inside
    const top = this.labelScale < 1 && !this.sublabel ? Math.min(centred, y + sink + height - 2 - labelHeight) : centred;
    const iconWidth = this.icon && !this.options.iconOnly ? this.icon.displayWidth + ICON_PAD : 0;
    if (this.icon) {
      // a fine icon is placed on the fine grid, half a cell at a time; so is a sharp one in a sharp box, to stand in its middle
      const step = this.options.fineIcon ? 1 / ART_DETAIL : this.inkSharp() && this.sharpImage ? 0.5 : 1;
      const snap = (v: number): number => Math.floor(v / step) * step;
      this.icon.x = this.options.iconOnly ? snap(x + (this.options.iconAt ?? width / 2) - this.icon.displayWidth / 2) : x + ICON_PAD;
      this.icon.y = y + snap((height - this.icon.displayHeight) / 2) + sink;
      this.sharpImage?.setPosition(this.icon.x, this.icon.y);
    }
    // with an icon the label is centred in the room right of it
    const cx = x + iconWidth + (width - iconWidth - (this.options.tail ?? 0)) / 2;
    const align = this.options.align ?? 'center';
    const placed = (w: number, inset: number): number => (align === 'left' ? x + 6 + inset : align === 'right' ? x + width - 6 - w : Math.floor(cx - w / 2));
    this.label.x = placed(this.label.width * big, iconWidth);
    this.label.y = top;
    if (this.sublabel) {
      this.sublabel.x = placed(this.sublabel.width, 0);
      this.sublabel.y = top + labelHeight + 2;
    }
  }
}

/** A bar (XP): a trough with a fill (gold unless `colors` say otherwise) of `fraction` of it. Call `set` when the fraction changes. */
export class PixelBar extends PixelImage {
  private shown: number;

  constructor(
    scene: Phaser.Scene, x: number, y: number, private readonly barWidth: number, private readonly barHeight: number, fraction: number,
    /** The fill's colours, or `ink` for a bar written on parchment (d130). */
    private readonly colors?: BarColors | 'ink',
  ) {
    super(scene, x, y, PixelBar.picture(barWidth, barHeight, fraction, colors));
    this.shown = fraction;
  }

  /** The fraction the bar shows now (0 to 1 as given; the picture clamps it). */
  get fraction(): number {
    return this.shown;
  }

  set(fraction: number): this {
    this.shown = fraction;
    return this.setBitmap(PixelBar.picture(this.barWidth, this.barHeight, fraction, this.colors));
  }

  private static picture(width: number, height: number, fraction: number, colors?: BarColors | 'ink'): Bitmap {
    return colors === 'ink' ? inkBarBitmap(width, height, fraction) : barBitmap(width, height, fraction, colors);
  }
}

/** A row of stars (five, the grade, or `total`), `earned` of them gold, a fraction of it filling the next one in part. Returns the objects so a scene can place or remove them. */
export function pixelStars(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, x: number, y: number, earned: number, options: { gap?: number; zoom?: number; total?: number; ink?: boolean } = {}): PixelImage[] {
  const { gap = 2, zoom = 1, total = GRADE_STARS, ink = false } = options;
  const picture = (full: boolean) => (ink ? inkStar(STAR_FULL, full) : full ? STAR_FULL : STAR_EMPTY);
  const at = (i: number) => x + i * (STAR_FULL.width + gap) * zoom;
  const stars = Array.from({ length: total }, (_, i) => i).map((i) => new PixelImage(scene, at(i), y, picture(i < Math.floor(earned))).setScale(zoom));
  // a star filled in part (a piece's difficulty, d157): the full star over the empty one, cut at whole art pixels from the left
  const part = earned - Math.floor(earned);
  if (part > 0 && Math.floor(earned) < total) {
    const cut = new PixelImage(scene, at(Math.floor(earned)), y, picture(true)).setScale(zoom);
    cut.setCrop(0, 0, Math.max(1, Math.round(part * STAR_FULL.width)), STAR_FULL.height);
    stars.push(cut);
  }
  parent.add(stars);
  return stars;
}

/**
 * Kiur, the character, with his top-left at (x, y) in art pixels; `zoom` 1 shows him at `MASCOT_SIZE`. His picture is on
 * the fine grid (d110), so it is drawn at half size per pixel. He bobs while idle; `setMood` changes his pose.
 */
export class Mascot {
  readonly image: PixelImage;
  private bob = 0;
  private readonly baseY: number;
  private readonly timer: Phaser.Time.TimerEvent;
  private moodTimer: Phaser.Time.TimerEvent | null = null;
  private frame: MascotFrame = 'idle';

  constructor(private readonly scene: Phaser.Scene, parent: Phaser.GameObjects.Container, x: number, y: number, zoom = 1) {
    this.image = new PixelImage(scene, x, y, MASCOT.idle);
    this.image.setScale(zoom / ART_DETAIL);
    this.baseY = y;
    parent.add(this.image);
    this.timer = scene.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        this.bob = this.bob === 0 ? 1 : 0;
        this.image.y = this.baseY + this.bob * Math.max(1, zoom);
      },
    });
  }

  get mood(): MascotFrame {
    return this.frame;
  }

  /** Show a face; `forMs` goes back to the idle face afterwards. */
  setMood(frame: MascotFrame, forMs = 0): void {
    this.moodTimer?.remove();
    this.moodTimer = null;
    this.frame = frame;
    this.image.setBitmap(MASCOT[frame]);
    if (forMs > 0 && frame !== 'idle') {
      this.moodTimer = this.scene.time.delayedCall(forMs, () => {
        this.frame = 'idle';
        this.image.setBitmap(MASCOT.idle);
      });
    }
  }

  destroy(): void {
    this.timer.remove();
    this.moodTimer?.remove();
    this.image.destroy();
  }
}
