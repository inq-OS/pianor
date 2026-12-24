import type { PlaySettings } from '../core/judge/playSettings';
import { learnBeatLanes, learnLiveTempo, learnPaceClick, settingHands, type LearnSettings } from '../core/learn/progress';
import { BAR_NUMBER_MODES, type BarNumberMode } from '../core/layout/barNumbers';
import type { DurationMark } from '../core/layout/durationHelp';
import { FOLLOW_DEFAULT, type StaffSettings } from '../core/layout/staffSettings';
import { bugReportUrl, screenFacts } from '../core/report/bugReportLink';
import { language, type Language, type LetterCaseChoice } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { AMBIENCE_VOLUMES, type AmbienceVolume } from '../core/sound/ambience';
import type { ChordLabels, ProfileService } from './profile/ProfileService';
import type { Bitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { Mascot } from './ui/pixel/PixelObjects';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { shareRows } from '../core/layout/shareRows';
import { BOOK_PAGE, bookPages } from '../core/layout/bookPages';
import type { Rect } from '../core/layout/rect';
import { SYMBOL_HEIGHT, SYMBOL_WIDTH, ambienceSymbol, effectsSymbol, musicSymbol, barNumbersSymbol, barsSymbol, beatLaneSymbol, chordLabelsSymbol, durationSymbol, fingersSymbol, keyLightsAfterSymbol, keyLightsSymbol, learnHandsSymbol, learnStepSymbol, lettersSymbol, linesSymbol, liveTempoSymbol, markersFromSymbol, markersSymbol, namingSymbol, paceClickSymbol, scoreSymbol, staffGapSymbol, followSymbol } from './ui/pixel/settingArt';
import { goTo, startScene, type ReturnTo } from './scenes';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { ICONS } from './ui/pixel/iconArt';
import { LEARN_HANDS, type LearnHands } from '../core/learn/plan';
import { LEARN_HANDS_LABEL } from './practice/learnHandsText';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { openAdmin, openTeacher } from './adminGuard';

const MARGIN = 12;
/** The tooltip of each step of the place sounds. */
const AMBIENCE_LABELS: Readonly<Record<AmbienceVolume, StringKey>> = { 0: 'settings.ambienceOff', 1: 'settings.ambienceQuiet', 2: 'settings.ambienceMiddle', 3: 'settings.ambienceLoud' };
const EFFECTS_LABELS: Readonly<Record<AmbienceVolume, StringKey>> = { 0: 'settings.effectsOff', 1: 'settings.effectsQuiet', 2: 'settings.effectsMiddle', 3: 'settings.effectsLoud' };
const MUSIC_LABELS: Readonly<Record<AmbienceVolume, StringKey>> = { 0: 'settings.musicOff', 1: 'settings.musicQuiet', 2: 'settings.musicMiddle', 3: 'settings.musicLoud' };
/** Under the top left corner vine's arm, as on the main menu. */
const TITLE_Y = 14;
/** Kiur in the top right corner (24 art pixels wide), under and left of the corner vine. */
const MASCOT_WIDTH = 24;
const MASCOT_Y = 16;
const MASCOT_RIGHT = 20;
/**
 * One button per setting, which shows the current choice and moves to the next one when pressed; the setting's name sits right
 * of it. Two columns of rows, the first row centred on FIRST_ROW_Y, one every ROW_STEP; a name may take two lines.
 */
const SETTING_WIDTH = SYMBOL_WIDTH + 6;
const SETTING_HEIGHT = SYMBOL_HEIGHT + 4;
const NAME_GAP = 6;
/** The open book's cover from the screen's sides and foot; with the band its top is under the corner strip. */
const BOOK_EDGE = 3;
/** Without the band the title is written on the left page, this many rows over the first setting. */
const TITLE_ROOM = 12;
// AX-3 provisional (d110): a normal-size title and the rows and hint moved up, so the four rows, the hint and the bottom
// corner vines fit the 320 x 157 main area
const FIRST_ROW_Y = 39;
const ROW_STEP = 26;

/** The line under the rows: the hint (or, once Space between staves is tapped, what it changes), or that saving failed. */
const HINT_Y = 132;
/**
 * With the band both pages share one grid, made for the page with the most rows (how a piece is learned holds five), so no
 * row moves when the page turns; ROW_GAP rows are kept free between two buttons, so a press near an edge hits only one.
 */
const MOST_PAGE_ROWS = 5;
const ROW_GAP = 3;
/** With the band: the title's and the hint's line in the strip of the door and the gear. */
const STRIP_TEXT_Y = 6;

interface Choice<T> {
  value: T;
  /** The choice's name: the tooltip, and what tests read. */
  label: string;
  /** What the button shows: the choice as the student sees it in play (`settingArt.ts`), or a short text such as a number. */
  symbol?: Bitmap;
  text?: string;
}

/**
 * The active player's settings: how many lines of music the practice screen shows at once and how many bars a line holds.
 * Each choice is saved at once for this player (`ProfileService.updateStaffSettings`); the rules for what they mean live in
 * `core/layout/staffSettings.ts`.
 */
/** Where Back goes: the screen the toolbar's settings button was pressed on (d088), with its data; the piece list by default. */
/** The settings book's pages: 0 how the staff looks, 1 how a piece is learned, 2 the sound and the texts. */
export type SettingsPage = 0 | 1 | 2;

export interface SettingsData {
  returnTo?: ReturnTo;
  /** The page to open at: 0 how the staff looks (the default), 1 how a piece is learned, 2 the sound and the texts. */
  page?: SettingsPage;
}

export class SettingsScene extends PixelScene {
  private saveFailed = false;
  /** The first row's centre: under the title, or under the strip of the door and the gear with the band (ft_1_20). */
  private firstRowY = FIRST_ROW_Y;
  /** The book's two pages as last drawn (`bookPages`): each column of settings is written on its own page. */
  private pages: readonly [Rect, Rect] = [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }];
  /** The rows' step and the buttons' height: with the band the page's rows share out its whole height (`shareRows`). */
  private rowStep = ROW_STEP;
  private settingHeight = SETTING_HEIGHT;
  /** Space between staves was tapped: the hint line says it only changes two-staff pieces. */
  private gapTapped = false;
  private returnTo: ReturnTo = { key: 'menu' };
  /**
   * The page of settings shown: 0 how the staff looks, 1 how a piece is learned (ft_1_32), 2 the sound and the texts, a player's own
   * preference (ft_1_40). AX-3 provisional: more pages, since the first one's rows are full with the band; a toolbar item (a
   * band action) for each of the other pages turns to it and back to the first, lit while it shows.
   */
  private page: SettingsPage = 0;
  /** The player has their own password or PIN (ft_1_07.AC12): the key on the toolbar is lit. Read on every visit. */
  private locked = false;

  /** The application layer (d338): its words in the sharp text, not the pixel font. */
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  protected override pianoByLine = 'before' as const;
  /** The on-screen keyboard switch lives on this screen's toolbar only (d099). */
  protected override toolbarKeys = true;

  constructor() {
    super('settings');
  }

  init(data?: SettingsData): void {
    this.saveFailed = false;
    this.gapTapped = false;
    this.page = data?.page ?? 0;
    this.returnTo = data?.returnTo ?? { key: 'menu' };
    this.locked = false;
  }

  override create(): void {
    super.create();
    const context = contextOf(this);
    void context.profileLocks.hasActivePassword(context.profiles.profile.id).catch(() => false).then((locked) => {
      if (locked === this.locked || !this.scene.isActive()) return;
      this.locked = locked;
      this.redraw();
    });
  }

  protected override back(): void {
    goTo(this, this.returnTo);
  }

  /**
   * The piece list and the bug report (ft_1_16) are the settings screen's own toolbar items (d088). The report opens
   * GitHub's new-issue page in a browser window, filled in with the screen the settings were opened from; the person
   * submits it there, so the game sends nothing itself.
   */
  protected override toolbarItems(): ToolbarItem[] {
    return [
      // A release build (`tools/release/pack.sh` sets VITE_PIANOR_RELEASE) has no bug report (ft_1_16.AC4); the test is written
      // out here, not in a helper, so the bundler drops the report's code and the repository's address with it. A beetle, no word:
      // the strip has eight cells, and the teacher's hat and the admin wrench need two of them.
      ...(import.meta.env.VITE_PIANOR_RELEASE === '1' ? [] : [{ label: t('settings.reportBug'), icon: TOOL_ICONS.bug, iconOnly: true, onClick: () => this.reportBug() }]),
      { label: t('settings.pieces'), icon: TOOL_ICONS.pieces, onClick: () => startScene(this, 'pieces', { settings: { returnTo: this.returnTo, page: this.page } }) },
      { label: t('settings.pageLearn'), icon: TOOL_ICONS.learn, active: this.page === 1, onClick: () => this.turnPage(1) },
      { label: t('settings.pageSound'), icon: TOOL_ICONS.sound, active: this.page === 2, onClick: () => this.turnPage(2) },
      // the player's own password or PIN (ft_1_07.AC12): a key, lit while one is set
      { label: t(this.locked ? 'settings.passwordOn' : 'settings.passwordOff'), icon: ICONS.admin, iconOnly: true, active: this.locked, onClick: () => startScene(this, 'profilePassword', { locked: this.locked, settings: { returnTo: this.returnTo, page: this.page } }) },
      // the teacher's screen and the admin pages from any player (ft_1_26.AC10, ft_1_07.AC17): each through its own password,
      // and back here when they are left
      { label: t('teacher.open'), icon: TOOL_ICONS.teacherHat, iconOnly: true, onClick: () => openTeacher(this, this.here()) },
      { label: t('settings.admin'), icon: TOOL_ICONS.wrench, iconOnly: true, onClick: () => openAdmin(this, this.here()) },
    ];
  }

  /** This screen as it is now, to come back to. */
  private here(): { key: 'settings'; data: SettingsData } {
    return { key: 'settings', data: { returnTo: this.returnTo, page: this.page } };
  }

  /** To page `to`, or back to the staff's settings if it is open already; a hint of the other page goes with it. */
  private turnPage(to: 1 | 2): void {
    this.page = this.page === to ? 0 : to;
    this.gapTapped = false;
    this.redraw();
  }

  private reportBug(): void {
    if (import.meta.env.VITE_PIANOR_RELEASE === '1') return;
    const url = bugReportUrl({
      screen: this.returnTo.key, ...screenFacts(this.returnTo.data),
      page: contextOf(this).flags.pageBase, devServer: contextOf(this).flags.devTools, language: language(), browser: navigator.userAgent,
      window: { width: window.innerWidth, height: window.innerHeight },
    });
    window.open(url, '_blank', 'noopener');
  }

  /**
   * One setting in column `column`, row `row`: a button showing the current choice's picture and, right of it, the setting's name. A press
   * saves the next choice (after the last comes the first again) for this player with `save` and draws the screen again.
   */
  private setting<T>(column: 0 | 1, row: number, name: string, choices: Choice<T>[], current: T, save: (value: T) => Promise<boolean>): void {
    const page = this.pages[column];
    const x = page.x;
    const y = this.firstRowY + row * this.rowStep;
    const index = Math.max(0, choices.findIndex((c) => c.value === current));
    const next = choices[(index + 1) % choices.length]!;
    const shown = choices[index]!;
    this.button({
      x: x + SETTING_WIDTH / 2, y, width: SETTING_WIDTH, height: this.settingHeight, look: 'ink', inkBox: true,
      // a number reads better than a picture for some settings: then the button shows it and the name is the tooltip
      ...(shown.symbol ? { label: shown.label, icon: shown.symbol, iconOnly: true } : { label: shown.text ?? shown.label, tooltip: shown.label, big: (shown.text ?? '').length === 1 }),
      onClick: () => {
        void save(next.value).then((saved) => {
          this.saveFailed = !saved;
          this.redraw();
        });
      },
    });
    const nameX = x + SETTING_WIDTH + NAME_GAP;
    // a name wraps short of its page's edge: the fold on the left page, the torn edge on the right
    const end = page.x + page.w;
    const text = this.label(nameX, y, name, C.white, { maxWidth: end - nameX });
    // the name's letters (tails left out) centred on the button
    text.y = Math.round(y - text.letterBox.bottom / 2);
  }

  protected draw(): void {
    const { width } = this.px;
    const profiles = (contextOf(this)).profiles;
    this.sky();
    // with the band (ft_1_20) the title, the hint line and Kiur stand in the strip between the door and the gear, on the desk
    // above the book, so the corner boxes cover none of it; the player is in the room, Report a bug and the piece list are the band's actions
    const strip = this.bandShown ? this.cornerStrip : null;
    // the settings are written on the pages of the open book on the desk, as the song list is
    // with the band the book lies below the strip and runs on under the band, its foot out of sight as the closed book's on
    // the name screen: its pages reach the band, room for five rows of settings
    const bookTop = strip ? strip.rows : BOOK_EDGE;
    const bookFoot = strip ? this.mainRows - 1 + BOOK_PAGE.foot : this.px.height - BOOK_EDGE + 1;
    const book = { x: BOOK_EDGE, y: bookTop, w: width - 2 * BOOK_EDGE, h: bookFoot - bookTop };
    this.openBook(book);
    const { left, right } = bookPages(book);
    this.pages = [left, right];
    this.inkWriting = true;
    // with the band the rows share out the page from its top down to the band, however tall the main area is
    const shared = shareRows(left.y, Math.min(left.y + left.h, this.mainRows) - left.y, MOST_PAGE_ROWS);
    this.settingHeight = strip ? Math.min(SETTING_HEIGHT, shared.step - ROW_GAP) : SETTING_HEIGHT;
    this.rowStep = strip ? shared.step : ROW_STEP;
    this.firstRowY = strip ? shared.at(0) + shared.step / 2 : Math.max(FIRST_ROW_Y, left.y + TITLE_ROOM + this.settingHeight / 2);
    // on the desk in the strip the title and the hint are in the frame's gold, not ink
    this.inkWriting = !strip;
    const title = this.label(strip ? this.titleX(MARGIN) : left.x, strip ? STRIP_TEXT_Y : Math.max(TITLE_Y, left.y), t('settings.title'), C.gold);
    this.inkWriting = true;
    const mascotX = strip ? strip.right - MASCOT_WIDTH : width - MASCOT_RIGHT - MASCOT_WIDTH;
    this.own(new Mascot(this, this.root, mascotX, strip ? 1 : MASCOT_Y));

    if (this.page === 0) this.staffPage(profiles);
    else if (this.page === 1) this.learnPage(profiles);
    else this.soundPage(profiles);
    // Wait and Tempo moved to the practice screen, and their hint with them; the line is empty until something needs saying
    const hint = this.saveFailed ? t('settings.saveFailed') : this.gapTapped ? t('settings.staffGapHint') : '';
    const hintX = strip ? title.x + title.width + NAME_GAP * 2 : MARGIN;
    const hintEnd = strip ? mascotX - NAME_GAP : width - MARGIN;
    this.inkWriting = !strip;
    const hintLabel = this.label(hintX, strip ? STRIP_TEXT_Y : HINT_Y, hint, this.saveFailed ? C.gold : C.dim, { maxWidth: hintEnd - hintX });
    // a hint that wraps in the strip is lifted so its last line still ends above the first row
    if (strip) hintLabel.y = Math.max(0, Math.min(STRIP_TEXT_Y, this.firstRowY - this.settingHeight / 2 - hintLabel.height - 1));
  }

  /** The beat lanes' button: the first lane's picture, and a press opens their own page (`BeatLanesScene`). */
  private laneButton(column: 0 | 1, row: number, place: 'above' | 'between' | 'off'): void {
    const page = this.pages[column];
    const x = page.x;
    const y = this.firstRowY + row * this.rowStep;
    this.button({
      x: x + SETTING_WIDTH / 2, y, width: SETTING_WIDTH, height: this.settingHeight, look: 'ink', inkBox: true,
      label: t('settings.beatLanesTune'), icon: beatLaneSymbol(place), iconOnly: true,
      onClick: () => startScene(this, 'beat-lanes', { returnTo: { returnTo: this.returnTo, page: 1 } }),
    });
    const nameX = x + SETTING_WIDTH + NAME_GAP;
    const end = page.x + page.w;
    const text = this.label(nameX, y, t('settings.beatLane'), C.white, { maxWidth: end - nameX });
    text.y = Math.round(y - text.letterBox.bottom / 2);
  }

  /** The first page: how the staff looks. */
  private staffPage(profiles: ProfileService): void {
    const staff = profiles.staffSettings;
    const play = profiles.playSettings;
    const lines = ([[1, '1'], [2, '2'], [3, '3'], [4, '4'], ['all', t('settings.all')]] as const).map(([value, label]): Choice<StaffSettings['lines']> => ({ value, label, symbol: linesSymbol(value) }));
    this.setting(0, 0, t('settings.lines'), lines, staff.lines, (value) => profiles.updateStaffSettings({ lines: value }));
    // It only changes two-staff pieces, so a tap says so on the hint line.
    const gaps = ([['short', t('settings.staffGapShort')], ['wide', t('settings.staffGapWide')]] as const).map(([value, label]): Choice<'short' | 'wide'> => ({ value, label, symbol: staffGapSymbol(value) }));
    this.setting(1, 0, t('settings.staffGap'), gaps, profiles.staffGap, (value) => {
      this.gapTapped = true;
      return profiles.updateStaffGap(value);
    });
    // auto, 2 or 4 bars: a scrap of staff cut into its bars, the number over two or four, a line-wide arrow over auto
    const bars = ([['auto', t('settings.auto')], [2, '2'], [4, '4']] as const).map(([value, label]): Choice<StaffSettings['barsPerLine']> => ({ value, label, symbol: barsSymbol(value) }));
    this.setting(0, 1, t('settings.bars'), bars, staff.barsPerLine, (value) => profiles.updateStaffSettings({ barsPerLine: value }));
    const barNumberLabels: Record<BarNumberMode, string> = {
      off: t('settings.barNumbersOff'), first: t('settings.barNumbersFirst'), every: t('settings.barNumbersEvery'), every2: t('settings.barNumbersEvery2'), every4: t('settings.barNumbersEvery4'),
    };
    // five bars with the numbers the setting shows over them ("1 3 5" for every 2nd bar), none for off
    const barNumbers = BAR_NUMBER_MODES.map((mode) => ({ value: mode, label: barNumberLabels[mode], symbol: barNumbersSymbol(mode) }));
    this.setting(1, 1, t('settings.barNumbers'), barNumbers, profiles.barNumberSettings.mode, (mode) => profiles.updateBarNumberSettings({ mode }));
    // the on-screen keyboard's switch is on this screen's toolbar (d099)
    // finger numbers: off, the top note of a chord, or every note of a chord; one button, so the grid keeps its size
    const fingerNumbers = [
      { value: 'off' as const, label: t('settings.fingerNumbersOff'), symbol: fingersSymbol('off') },
      { value: 'top' as const, label: t('settings.chordFingersTop'), symbol: fingersSymbol('top') },
      { value: 'all' as const, label: t('settings.chordFingersAll'), symbol: fingersSymbol('all') },
    ];
    this.setting(0, 2, t('settings.fingerNumbers'), fingerNumbers, profiles.fingerNumbers, (value) => profiles.updateFingerNumbers(value));
    const scores = ([['off', t('settings.scoreOff')], ['colour', t('settings.scoreColour')], ['number', t('settings.scoreNumber')]] as const)
      .map(([value, label]): Choice<PlaySettings['scoreView']> => ({ value, label, symbol: scoreSymbol(value) }));
    this.setting(1, 2, t('settings.score'), scores, play.scoreView, (value) => profiles.updatePlaySettings({ scoreView: value }));
    // how long notes sound (ft_1_11), one setting per hand: off, A ghost heads, B the band, A+B; the left hand (bass) on the
    // left, the right hand on the right, as at the piano
    const marks = [['off', t('settings.durationHelpOff')], ['ghost', t('settings.durationHelpGhost')], ['band', t('settings.durationHelpBand')], ['both', t('settings.durationHelpBoth')]] as const;
    const help = profiles.durationHelp;
    for (const [column, hand, name] of [[0, 'LH', t('settings.durationHelpLH')], [1, 'RH', t('settings.durationHelpRH')]] as const) {
      const choices = marks.map(([value, label]): Choice<DurationMark> => ({ value, label, symbol: durationSymbol(value, hand) }));
      this.setting(column, 3, name, choices, help[hand], (value) => profiles.updateDurationHelp({ [hand]: value }));
    }
    // the next key lit on the keyboard as a hint (ft_Y_06.AC3): on or off, and after how many misses on the note; a light
    // costs the piece some XP, half when it waits for the misses (rule 4)
    // where the device cannot light keys, the two rows are not drawn at all (ft_Y_06 rule 8)
    if (!keyLightsOnDevice(contextOf(this))) return;
    const lights = profiles.keyLights;
    const onOff = ([[false, t('settings.keyLightsOff')], [true, t('settings.keyLightsOn')]] as const)
      .map(([value, label]): Choice<boolean> => ({ value, label, symbol: keyLightsSymbol(value) }));
    this.setting(0, 4, t('settings.keyLights'), onOff, lights.enabled, (value) => profiles.updateKeyLights({ enabled: value }));
    const after = [0, 1, 2, 3].map((n): Choice<number> => ({
      value: n, label: n === 0 ? t('settings.keyLightsAfterNone') : n === 1 ? t('settings.keyLightsAfterOne') : t('settings.keyLightsAfterN', { n }), symbol: keyLightsAfterSymbol(n),
    }));
    this.setting(1, 4, t('settings.keyLightsAfter'), after, lights.afterWrong, (value) => profiles.updateKeyLights({ afterWrong: value }));
  }

  /**
   * The second page: how a piece is learned bar by bar (ft_1_32 rules 2 and 6): the bars a step adds, which applies to the
   * next piece begun (a piece in progress keeps its own, `learnStepBars`), the mistake markers with the miss they come at, and
   * how the hands come in for the next two-hand piece begun (`learnHands`).
   */
  private learnPage(profiles: ProfileService): void {
    const learn = profiles.learnSettings;
    // every choice is a picture, its words in the tooltip (d285)
    const steps = ([1, 2] as const).map((value): Choice<LearnSettings['stepBars']> => ({ value, label: t(value === 1 ? 'settings.learnStepOne' : 'settings.learnStepTwo'), symbol: learnStepSymbol(value) }));
    this.setting(0, 0, t('settings.learnStep'), steps, learn.stepBars, (value) => profiles.updateLearnSettings({ stepBars: value }));
    const markers = ([[true, t('settings.learnMarkersOn')], [false, t('settings.learnMarkersOff')]] as const)
      .map(([value, label]): Choice<boolean> => ({ value, label, symbol: markersSymbol(value) }));
    this.setting(1, 0, t('settings.learnMarkers'), markers, learn.markers, (value) => profiles.updateLearnSettings({ markers: value }));
    const from = ([1, 2, 3, 4, 5] as const).map((n): Choice<number> => ({ value: n, label: n === 1 ? t('settings.learnMarkersFromOne') : t('settings.learnMarkersFromN', { n }), symbol: markersFromSymbol(n) }));
    this.setting(0, 1, t('settings.learnMarkersFrom'), from, learn.markersFrom, (value) => profiles.updateLearnSettings({ markersFrom: value }));
    // a two-hand piece: both hands together (the default), hands apart by the bar, the line or the whole piece, or one hand only (rule 13)
    const hands = LEARN_HANDS.map((value): Choice<LearnHands> => ({ value, label: t(LEARN_HANDS_LABEL[value]), symbol: learnHandsSymbol(value) }));
    this.setting(1, 1, t('settings.learnHands'), hands, settingHands(learn), (value) => profiles.updateLearnSettings({ hands: value }));
    // the run's live tempo in the top bar: a parent's or teacher's tool, off unless turned on (rule 18)
    const live = ([[false, t('settings.learnLiveTempoOff')], [true, t('settings.learnLiveTempoOn')]] as const)
      .map(([value, label]): Choice<boolean> => ({ value, label, symbol: liveTempoSymbol(value) }));
    this.setting(1, 2, t('settings.learnLiveTempo'), live, learnLiveTempo(learn), (value) => profiles.updateLearnSettings({ liveTempo: value }));
    // the letter naming, B or H (ft_0_17.AC4): the note names, the circle of fifths and the key names follow it
    const namings = (['H', 'B'] as const).map((value): Choice<'B' | 'H'> => ({ value, label: t(value === 'H' ? 'settings.namingH' : 'settings.namingB'), symbol: namingSymbol(value) }));
    this.setting(0, 2, t('settings.naming'), namings, profiles.noteNaming, (value) => profiles.updateNoteNaming(value));
    // the beat lanes on the staff (core_13 rules 2 and 10): the button shows the first lane's place, or off, and opens the
    // page where the lanes are tuned with a preview; the click at the student's own pace while learning (rule 6), off unless
    // turned on, so the pace measured stays the student's own (ft_1_32 rule 8)
    this.laneButton(0, 3, learnBeatLanes(learn)[0]?.place ?? 'off');
    const click = ([[false, t('settings.paceClickOff')], [true, t('settings.paceClickOn')]] as const)
      .map(([value, label]): Choice<boolean> => ({ value, label, symbol: paceClickSymbol(value) }));
    this.setting(1, 3, t('settings.paceClick'), click, learnPaceClick(learn), (value) => profiles.updateLearnSettings({ paceClick: value }));
    // what the hint label under a chord says (core_09.AC59): its notes, its name, or the name on a line under the notes
    const chordLabels = ([['notes', t('settings.chordLabelsNotes')], ['name', t('settings.chordLabelsName')], ['both', t('settings.chordLabelsBoth')]] as const)
      .map(([value, label]): Choice<ChordLabels> => ({ value, label, symbol: chordLabelsSymbol(value) }));
    this.setting(0, 4, t('settings.chordLabels'), chordLabels, profiles.chordLabels, (value) => profiles.updateChordLabels(value));
    // when the practice sheet glides on (ft_0_16 rule 11): as the line played leaves the window, or 1 to 3 lines under it
    // kept in sight. AX-3 provisional: on this page, the first page is full.
    type Follow = NonNullable<StaffSettings['follow']>;
    const follows = (['hidden', 1, 2, 3] as const).map((value): Choice<Follow> => ({
      value, label: value === 'hidden' ? t('settings.followHidden') : t('settings.followAhead', { n: value }), symbol: followSymbol(value),
    }));
    this.setting(1, 4, t('settings.follow'), follows, profiles.staffSettings.follow ?? FOLLOW_DEFAULT, (value) => profiles.updateStaffSettings({ follow: value }));
  }

  /** The third page: the sound (ft_1_40) and the game's texts (ft_0_18), the player's own preferences rather than how a piece is learned. */
  private soundPage(profiles: ProfileService): void {
    // how loud the place sounds are: the room's stove, the knoll's wind and gulls; never heard while playing
    const ambience = AMBIENCE_VOLUMES.map((value): Choice<AmbienceVolume> => ({ value, label: t(AMBIENCE_LABELS[value]), symbol: ambienceSymbol(value) }));
    this.setting(0, 0, t('settings.ambience'), ambience, profiles.ambienceVolume, (value) => profiles.updateAmbienceVolume(value));
    // how loud the quiet music is (ft_1_41): the same steps in the same order, never heard while playing
    const music = AMBIENCE_VOLUMES.map((value): Choice<AmbienceVolume> => ({ value, label: t(MUSIC_LABELS[value]), symbol: musicSymbol(value) }));
    this.setting(0, 1, t('settings.music'), music, profiles.musicVolume, (value) => profiles.updateMusicVolume(value));
    // how loud the sound effects are (ft_1_42): the knock at the door, the telephone, the prize; the same steps again
    const effects = AMBIENCE_VOLUMES.map((value): Choice<AmbienceVolume> => ({ value, label: t(EFFECTS_LABELS[value]), symbol: effectsSymbol(value) }));
    // a press plays the prize's sparkle at the new step, so the step is heard (ergonomics review)
    this.setting(0, 2, t('settings.effects'), effects, profiles.effectsVolume, async (value) => {
      const saved = await profiles.updateEffectsVolume(value);
      if (saved) contextOf(this).soundEffects?.play('prize');
      return saved;
    });
    // the texts (ft_0_18.AC8), on the right page. The language's name says "language" in both, so it is found from either.
    // AX-3 provisional: on this page, the other two are full
    const { language: shownLanguage, letterCase } = profiles.textChoice;
    const languages: Choice<Language>[] = [{ value: 'et', label: t('settings.languageEt'), text: 'ET' }, { value: 'en', label: t('settings.languageEn'), text: 'EN' }];
    this.setting(1, 0, t('settings.language'), languages, shownLanguage, (value) => profiles.updateText({ language: value }));
    const cases = ([['smallCaps', t('settings.lettersCapital')], ['normal', t('settings.lettersSmall')]] as const)
      .map(([value, label]): Choice<LetterCaseChoice> => ({ value, label, symbol: lettersSymbol(value) }));
    this.setting(1, 1, t('settings.letters'), cases, letterCase, (value) => profiles.updateText({ letterCase: value }));
  }

}
