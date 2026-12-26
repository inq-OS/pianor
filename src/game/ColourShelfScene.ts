import type { Hand } from '../core/contracts';
import { shelfCard, type Box } from '../core/layout/colourShelf';
import { keyPointer, sceneXOfPage, shapePoints } from '../core/layout/colourRow';
import { displayText, language } from '../core/text/language';
import { t } from '../core/text/strings';
import { letterText, noteColour, type ColourSet } from '../core/young/colours';
import { rowKeys } from '../core/young/rowPlay';
import { liftedKey, pressShelf, shelfPages, SHELF_KEYS, SHELF_RULES, SHELF_START, SHELF_TURN, type Shelf } from '../core/young/shelf';
import { playedLater } from '../core/chart';
import { phraseNotes, tuneForHand, type YoungSong } from '../core/young/songs';
import { isClean, songKey, type SongMark } from '../core/young/songRun';
import { songHand, songWay, youngHelpOn, type YoungPlayer } from '../core/young/youngPlayer';
import { contextOf } from './context';
import { watchKeyBash } from './practice/bashDoor';
import { ChartPlayer } from './preview/ChartPlayer';
import { startScene } from './scenes';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { ICONS } from './ui/pixel/iconArt';
import { SharpImage } from './ui/sharp/SharpImage';
import type { SharpIcon } from './ui/sharp/shapes';
import { leftHandSign } from './ui/young/handSign';
import { drawBead, fillShape, letterStyle, strokeShape, YOUNG_INK } from './ui/young/colourDraw';
import { KiurHopper } from './ui/young/KiurHopper';
import { MIX_PICTURE, songPicture, TURN_PICTURE } from './ui/young/songPictures';
import { showKeyStickers } from './young/keyStickers';
import { YOUNG_SONGS } from './young/songs';
import { areaOf, areaRound } from './help/areas';

export interface ColourShelfData {
  /** The song just played: its page opens. */
  readonly from?: string;
}

/** A card: a song, or the endless mix of short tunes at the end of the shelf. */
type Card = YoungSong | 'mix';

/** The shelf's colours, of the application layer (d338): a wall, a card, its edge, the gold of a clean song. */
const SHELF_INK = { wall: 0xcfc4a6, card: 0xf8efd2, edge: YOUNG_INK.ink } as const;
/** Kiur's bubble radius over a card's width, as he stands on a card. */
const KIUR_SIZE = 0.26;
/** Half steps from the octave's C to each column's white key. */
const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;

/**
 * The shelf of songs (ft_1_61 rule 13): the first screen of the colour row. Each song is a picture on a card, in the order of the keys, with
 * its key's coloured bubble at its foot, so a student who reads nothing picks one from the piano: the colour once lifts the
 * card and plays its beginning, the same colour again opens it; a click opens at once. Kiur stands on the next song to learn;
 * a song learned to its end keeps a bead, gold once every phrase was right at first try. Which key means what is
 * `core/young/shelf.ts`, the places `core/layout/colourShelf.ts`.
 */
export class ColourShelfScene extends PixelScene {
  protected override sharpText = true;
  protected override keyboardNavigation = false;

  private from: string | undefined = undefined;
  private young: YoungPlayer | undefined = undefined;
  private read = false;
  private playerRead = 0;
  private pages: Card[][] = [[]];
  private shelf: Shelf = SHELF_START;
  private lifted: ReturnType<typeof liftedKey> = null;
  private openedMs = 0;
  private leaving = false;
  /** Kiur stands at the door over the shelf: its keys pick nothing. */
  private atDoor = false;
  private player!: ChartPlayer;
  private kiur: KiurHopper | null = null;
  /** The cards' room as last drawn, and the ring round the lifted card's key bubble. */
  private cardsArea: Box = { x: 0, y: 0, w: 1, h: 1 };
  private ring: Phaser.GameObjects.Graphics | null = null;
  private things: Phaser.GameObjects.GameObject[] = [];
  private unsubscribe: (() => void) | null = null;

  constructor() {
    super('colourShelf');
  }

  init(data: ColourShelfData = {}): void {
    this.from = data.from;
  }

  /** The page's cards by their key, the one lifted and the page, for the tests. */
  get shown(): { page: number; pages: number; lifted: string | null; cards: { id: string; key: string; mark: SongMark | null }[] } {
    return {
      page: this.shelf.page, pages: this.pages.length, lifted: this.lifted,
      cards: !this.read ? [] : this.cards.map((c, i) => ({ id: c === 'mix' ? 'mix' : c.id, key: SHELF_KEYS[i]!, mark: this.markOf(c) })),
    };
  }

  /** The bubble Kiur stands on, by its key, for the tests. */
  get kiurOn(): string | null {
    const at = this.kiur?.dot ?? null;
    return at === null ? null : SHELF_KEYS[at] ?? SHELF_TURN;
  }

  /** How the student's stage left the song: on the big staff its songs are learned anew (rule 14). */
  private markOf(card: Card): SongMark | null {
    return card === 'mix' ? null : contextOf(this).profiles.youngSongs[songKey(card.id, songWay(this.young))] ?? null;
  }

  private get cards(): readonly Card[] {
    return this.pages[this.shelf.page] ?? [];
  }

  private get set(): ColourSet {
    return this.young?.colours ?? 'classroom';
  }

  override create(): void {
    this.leaving = false;
    this.atDoor = false;
    this.pressed = null;
    this.read = false;
    this.shelf = SHELF_START;
    this.lifted = null;
    this.openedMs = performance.now();
    const context = contextOf(this);
    this.player = new ChartPlayer(context.audio.piano, context.audio.clock);
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    context.keyboardSwitch.setRange?.(rowKeys('right'));
    watchKeyBash(this, context.keyboard, () => this.leave(), { held: () => { this.atDoor = true; this.player.stop(); }, back: () => { this.atDoor = false; } });
    // a press let go off its card opens nothing later (this comes after the cards' own)
    for (const end of ['pointerup', 'pointerupoutside']) this.input.on(end, () => { this.pressed = null; });
    this.unsubscribe = context.keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0) this.press(event.midi);
    });
    this.events.once('shutdown', () => {
      this.unsubscribe?.();
      this.unsubscribe = null;
      this.player.stop();
      showKeyStickers(context, null);
      context.keyboardSwitch.setRange?.(null);
      this.kiur?.destroy();
      this.kiur = null;
    });
    super.create();
    this.readPlayer();
  }

  /** The teacher's young settings: the colours and the letters. Every song is offered (levels never lock). */
  private readPlayer(): void {
    const { profiles } = contextOf(this);
    const visit = ++this.playerRead;
    void profiles.curriculumOf(profiles.profile.id).catch(() => null).then((curriculum) => {
      if (visit !== this.playerRead || !this.scene.isActive()) return;
      this.young = curriculum?.young;
      this.read = true;
      contextOf(this).keyboardSwitch.setRange?.(rowKeys(this.hand));
      showKeyStickers(contextOf(this), this.set, this.letters);
      this.pages = shelfPages<Card>([...YOUNG_SONGS, 'mix']);
      const page = this.pages.findIndex((cards) => cards.some((c) => c !== 'mix' && c.id === this.from));
      this.shelf = { ...SHELF_START, page: Math.max(0, page) };
      this.redraw();
    });
  }

  /** The hand the songs are for (rule 18). */
  private get hand(): Hand {
    return songHand(this.young);
  }

  private get letters(): boolean {
    return !this.young || youngHelpOn(this.young, 'letters');
  }

  private press(midi: number): void {
    const now = performance.now();
    if (!this.read || this.leaving || this.atDoor || !this.scene.isActive() || now - this.openedMs < SHELF_RULES.settleMs) return;
    const { shelf, ask } = pressShelf(this.shelf, midi, now, this.pages.map((cards) => cards.length));
    this.shelf = shelf;
    this.lifted = liftedKey(shelf, now);
    if (ask.kind === 'open') { this.open(ask.card); return; }
    if (ask.kind === 'wait') return;
    this.player.stop(midi);
    if (ask.kind === 'lift' && ask.card !== null) this.playBeginning(this.cards[ask.card]!);
    this.redraw();
  }

  /** The song's first phrase, a moment after the key that asked for it. */
  private playBeginning(card: Card): void {
    if (card === 'mix') return;
    const { notes, lengthMs } = phraseNotes(card, tuneForHand(card.phrases[0]!, this.hand));
    const after = 400;
    this.player.start(playedLater(notes, after), lengthMs + after);
  }

  private open(card: number): void {
    const picked = this.cards[card];
    if (!picked || this.leaving) return;
    this.leaving = true;
    startScene(this, 'colourRow', picked === 'mix' ? undefined : { song: picked.id });
  }

  private turn(): void {
    this.shelf = { page: (this.shelf.page + 1) % this.pages.length, lifted: null, lastPressMs: null };
    this.lifted = null;
    this.player.stop();
    this.redraw();
  }

  override update(time: number): void {
    this.beckon(time);
    // a card left waiting lies down again
    const lifted = liftedKey(this.shelf, performance.now());
    if (lifted === this.lifted) return;
    this.lifted = lifted;
    this.redraw();
  }

  /** The lifted card asks for its key again: its bubble's ring swells, and Kiur points from the card down to the key. */
  private beckon(time: number): void {
    const ring = this.ring;
    const at = this.liftedColumn;
    if (!ring || at === null) { this.kiur?.clearPoint(); return; }
    const { key } = shelfCard(at, this.cardsArea, true);
    const swell = (1 - Math.cos((time / 900) * 2 * Math.PI)) / 2;
    const colour = noteColour(SHELF_KEYS[at] ?? SHELF_TURN, this.set).fill;
    ring.clear().lineStyle(key.r * 0.16, colour, 1 - swell * 0.6).strokeCircle(key.x, key.y, key.r * (1.15 + 0.22 * swell));
    if (!this.kiur || this.kiur.dot === null) return;
    const midi = rowKeys(this.hand).low + WHITE_STEPS[at]!;
    const rect = contextOf(this).keyboardSwitch.keyRect?.(midi) ?? null;
    const to = rect && { x: sceneXOfPage(rect.left + rect.width / 2, this.game.canvas.getBoundingClientRect(), this.scale.width), y: this.mainTop + this.mainRows * this.px.scale };
    const pointer = to && keyPointer(key, key.r, to);
    if (pointer) this.kiur.pointAt([{ key: midi, pointer, colour }], YOUNG_INK.ink);
    else this.kiur.clearPoint();
  }

  /** The column of the card lifted (the turning card's too), or null. */
  private get liftedColumn(): number | null {
    return this.lifted === null ? null : this.lifted === SHELF_TURN ? SHELF_KEYS.length : SHELF_KEYS.indexOf(this.lifted);
  }

  protected override clear(): void {
    this.ring = null;
    for (const thing of this.things) thing.destroy();
    this.things = [];
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), songs: areaRound(this.cards.map((_, i) => areaOf(shelfCard(i, this.cardsArea, false).card))) };
  }

  protected draw(): void {
    this.sky();
    if (!this.read) return;
    const { scale } = this.px;
    const wall = { x: 0, y: this.mainTop + 6 * scale, w: this.scale.width, h: Math.max(1, (this.mainRows - 10) * scale) };
    const g = this.keep(this.add.graphics());
    g.fillStyle(SHELF_INK.wall, 1).fillRect(wall.x, wall.y, wall.w, wall.h);
    // the cards' room: under Kiur's head, over the wall's foot
    const area = { x: wall.x, y: wall.y + wall.h * 0.1, w: wall.w, h: wall.h * 0.88 };
    this.cardsArea = area;
    this.cards.forEach((card, i) => {
      const lifted = this.lifted === SHELF_KEYS[i];
      const mark = this.markOf(card);
      this.card(g, i, area, lifted, card === 'mix' ? MIX_PICTURE : songPicture(card.picture), mark, card === 'mix' ? t('young.shelf.mix') : this.title(card), () => this.open(i));
    });
    if (this.pages.length > 1) this.card(g, SHELF_KEYS.length, area, this.lifted === SHELF_TURN, TURN_PICTURE, null, t('young.shelf.turn'), () => this.turn());
    if (this.hand === 'left') this.keep(leftHandSign(this, wall, 'shelf'));
    this.ring = this.keep(this.add.graphics());
    this.placeKiur(area);
  }

  private keep<T extends Phaser.GameObjects.GameObject>(thing: T): T {
    this.things.push(thing);
    return thing;
  }

  private title(song: YoungSong): string {
    return language() === 'et' ? song.titles.et : song.title;
  }

  private card(g: Phaser.GameObjects.Graphics, column: number, area: Box, lifted: boolean, picture: SharpIcon, mark: SongMark | null, name: string, onClick: () => void): void {
    const place = shelfCard(column, area, lifted);
    const { card, key } = place;
    const letter = SHELF_KEYS[column] ?? SHELF_TURN;
    const colour = noteColour(letter, this.set);
    const round = card.w * 0.08;
    const edge = Math.max(2, card.w * (lifted ? 0.035 : 0.014));
    g.fillStyle(SHELF_INK.card, 1).fillRoundedRect(card.x, card.y, card.w, card.h, round);
    g.lineStyle(edge, lifted ? colour.fill : SHELF_INK.edge, 1).strokeRoundedRect(card.x, card.y, card.w, card.h, round);
    this.keep(new SharpImage(this, place.picture.x, place.picture.y, picture, new Map(), 1, place.picture.w / picture.width));
    const over = this.keep(this.add.graphics());
    const outline = shapePoints(colour.shape, key.x, key.y, key.r);
    fillShape(over, outline, colour.fill);
    strokeShape(over, outline, Math.max(2, key.r * 0.1), SHELF_INK.edge);
    if (this.letters) this.keep(this.add.text(key.x, key.y, letterText(letter, contextOf(this).profiles.noteNaming), letterStyle(letter, this.set, key.r)).setOrigin(0.5, 0.5));
    if (mark) {
      const r = card.w * 0.075;
      const x = card.x + card.w - r * 1.7;
      const y = card.y + card.h - r * 1.7;
      drawBead(over, mark, x, y, r);
    }
    const zone = this.keep(this.add.zone(card.x, card.y, card.w, card.h).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
    // the press must begin here too, with the main button, and not be the end of a double click on the screen before
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => { this.pressed = p.button === 0 && performance.now() - this.openedMs >= SHELF_RULES.settleMs ? column : null; });
    zone.on('pointerup', () => { if (this.pressed === column) onClick(); });
    // its name for the grown-up: under the pointer or once lifted
    if (lifted) this.name(name, area);
    zone.on('pointerover', () => this.name(name, area));
    zone.on('pointerout', () => this.nameShown?.setVisible(false));
  }

  /** The card the pointer went down on. */
  private pressed: number | null = null;
  private nameShown: Phaser.GameObjects.Text | null = null;

  /** The song's name along the wall's top. */
  private name(name: string, area: Box): void {
    this.nameShown?.destroy();
    const size = Math.max(16, Math.round(area.h * 0.045));
    this.nameShown = this.keep(this.add.text(area.x + area.w / 2, area.y - area.h * 0.06, displayText(name), { ...letterStyle('C', this.set, size / 1.1), color: '#1e1b2e', stroke: '#1e1b2e', strokeThickness: 0 }).setOrigin(0.5, 0.5).setName('songName'));
  }

  /** Kiur stands on the card lifted, else on the next song not yet clean on this page; with his switch off he is not there. */
  private placeKiur(area: Box): void {
    if (this.young && !youngHelpOn(this.young, 'kiur')) { this.kiur?.hide(); return; }
    const lifted = this.liftedColumn ?? -1;
    const next = this.cards.findIndex((c) => !isClean(this.markOf(c)));
    const at = lifted >= 0 ? lifted : next >= 0 ? next : SHELF_KEYS.length;
    const { card } = shelfCard(at, area, lifted >= 0);
    const r = card.w * KIUR_SIZE;
    (this.kiur ??= new KiurHopper(this)).standOn(at, this.shelf.page, card.x + card.w / 2, card.y + r * 1.04, r);
  }

  /** The settings bar's switch of the on-screen keyboard, as on the row (ft_1_61 rule 9). */
  protected override settingsItems(): ToolbarItem[] {
    const keys = contextOf(this).keyboardSwitch;
    const label = t('settings.showKeyboard');
    return [{ label, icon: ICONS.freePlay, tooltip: label, active: keys.shown(), ...(keys.enabled() ? {} : { disabled: true }), onClick: () => { keys.toggle(); this.redraw(); } }];
  }

  protected override back(): void {
    this.leave();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    startScene(this, 'profile');
  }
}
