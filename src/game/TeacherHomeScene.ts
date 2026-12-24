import { setPlayers } from '../core/errands/errands';
import { withPieceChoices } from '../core/errands/lessons';
import { pieceChoices } from './teacher/phoneLessons';
import { PAUSE_SECONDS, RING_COUNTS, RING_SECONDS, nextStep, ringNotes, type RingPattern } from '../core/errands/phoneRing';
import { BOARD_RING_COUNTS, DEFAULT_BOARD_RINGS } from '../core/errands/whiteboard';
import { REGISTER } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { SMALLEST_SCALE } from '../core/text/fitText';
import { EXCHANGE_RULES } from './adventure/scenesData';
import { exchangeReadout, studentBook, type ExchangeReadout } from '../core/exchange/studentBook';
import { pairsNeeded } from '../core/exchange/picker';
import { trialReadout, type TrialReadout } from '../core/exchange/trial';
import { dayString } from '../io/teacher/teacherDesk';
import { language } from '../core/text/language';
import { t } from '../core/text/strings';
import type { HomeStatus } from '../io/home/homeClient';
import { guardPowerUser, teacherEntry } from './adminGuard';
import { contextOf } from './context';
import { giving } from './teacher/giving';
import { startScene } from './scenes';
import type { PowerUserData } from './PowerUserGateScene';
import { DESK_ME_STORE, handKeyOver } from '../io/home/handover';
import { fixAskOf, type FixAnswer, type FixAsk, type FixState } from '../manager/fix';
import { markManagerOpen } from '../manager/gate';
import { fixRow } from './teacher/sheetFix';
import { homeAddress, qrBitmap } from './teacher/homeQr';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { LOCK } from './ui/pixel/sprites';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** The manager's pages this game opened (ft_Y_19): only their messages are taken. */
const sheetsTabs = new Set<Window>();
let listening = false;

/** An ink button on a ruled line: as wide as its label and a margin, as high as the line. */
const BUTTON = { margin: 12, h: REGISTER.row + 1 } as const;

/**
 * The errand manager (ft_Y_17 step 3, AC1): the helper's switch, a pairing code drawn as a QR code for the parent's phone,
 * and the parent's page opened here too. It belongs to a power user and opens only after their own password (ft_Y_20.AC6,
 * d317), so the port on the home network is never turned on by a player without one (AC9). Pair my phone pairs one more
 * phone for the power user at the screen and unpairs nobody (ft_Y_17.AC20, SEC-09); the right page lists the paired phones,
 * each unpaired alone, or all of them, asked first. Written in her register (d145). The players are told to the book as the page opens, so the parent can pick one.
 */
/** Where the exchange readout's columns start, as shares of the page's width: the player, heard+mine, to ask, today. */
const EXCHANGE_COLUMNS = [0, 0.3, 0.54, 0.71] as const;
/** The trial's: the name, the last exchanges, the echoes, the early keys, the days; and a player with none yet. */
const TRIAL_COLUMNS = [0, 0.26, 0.492, 0.657, 0.857] as const;
const TRIAL_COLUMNS_NONE = [0, 0.26] as const;
/** The trial's legend, a line each. */
const TRIAL_KEY = ['last', 'won', 'lost', 'left', 'echo', 'early', 'days'] as const;
/** A press on the left page; `open` makes it a tab, filled while its page is the open one. */
interface Press { label: string; onClick: () => void; open?: boolean }

export class TeacherHomeScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private status: HomeStatus | null = null;
  private trouble = '';
  /** The security log since the last look, read once as the screen opens (SEC-15). */
  private look: { refused: number; paired: number } | null = null;
  private key: string | null = null;
  /** An unpairing that waits for the power user's yes: one phone (its id and how it is named) or every phone. */
  private asking: { readonly id: string; readonly label: string } | 'all' | null = null;
  /** The telephone's ring is being set (ft_Y_17.AC18): its buttons take the page's lines instead of the helper's notes. */
  private ringOpen = false;
  /**
   * The exchange readout (ft_1_21.AC32): one line per player of this laptop, read from their saves when opened; null while
   * closed, 'reading' while the saves are read. It takes the page's lines like the ring.
   */
  /** The readout's other page: the home trial (ft_1_21.AC36) instead of the pairs. */
  private exchangeTrial = false;
  private exchangeRows: readonly { readonly name: string; readonly readout: ExchangeReadout | null; readonly trial?: TrialReadout | null }[] | 'reading' | null = null;
  private fetched = false;
  /** The first ruled line under the title, which the right page's writing keeps to as well. */
  private firstRow = 0;
  /** Whether the pairing code is drawn now (for the tests). */
  private codeDrawn = false;
  /** Where Back leads, and whether the password is asked: the main menu (its gear, behind the password) or the room (the power user's desk, ft_Y_20.AC7). */
  private from: NonNullable<PowerUserData['back']> = 'profiles';

  constructor() {
    super('teacherHome');
  }

  init(data?: PowerUserData): void {
    // a return from the piece maker (Fix) brings no data: it keeps where Back leads
    if (data?.back) this.from = data.back;
    this.status = null;
    this.trouble = '';
    this.asking = null;
    this.key = null;
    this.fetched = false;
    this.exchangeRows = null;
  }

  override create(): void {
    super.create();
    // from the desk in the room a power user is in already: they gave their password to play as themselves (ft_Y_20.AC7)
    guardPowerUser(this, { room: this.from === 'profile' });
    void this.fetchHome();
  }

  /**
   * Listens, once for the whole game, to the manager's pages it opened: a Fix is taken on the errand manager; on any other
   * screen (the piece maker with the last piece, a locked game) the page is told the game is busy.
   */
  private listenToSheets(): void {
    if (listening) return;
    listening = true;
    const game = this.game;
    const origin = new URL(contextOf(this).flags.pageBase).origin;
    window.addEventListener('message', (e: MessageEvent) => {
      const ask = fixAskOf(e.data);
      const tab = e.source as Window | null;
      if (!ask || e.origin !== origin || !tab || !sheetsTabs.has(tab)) return;
      const answer = (state: FixState) => {
        const said: FixAnswer = { kind: 'pianor-fixing', row: ask.row, state };
        tab.postMessage(said, origin);
      };
      const here = game.scene.isActive('teacherHome') ? (game.scene.getScene('teacherHome') as TeacherHomeScene) : null;
      if (!here) return answer('busy');
      answer('opening');
      here.fixAsked(ask.row, ask.what, answer);
    });
  }

  /**
   * Fix on the manager's page (ft_Y_19.AC4): its row's piece opens in the piece maker, which returns here. Give (AC5): the
   * piece it became waits on the teacher's screen (behind her own password) for the player whose curriculum it goes on.
   * Taken only from a page this game opened, on its own origin, while the errand manager is open (the power user's password is in).
   */
  private fixAsked(row: string, what: FixAsk['what'], answer: (state: FixState) => void): void {
    const ctx = contextOf(this);
    void fixRow(row, {
      has: (id) => ctx.ownPieces.has(id),
      importFile: (text) => ctx.ownPieces.importFile(text, {
        reservedIds: ctx.pieces.bundledIds(),
        takenTitles: ctx.pieces.list().flatMap((p) => [p.chart.title, ...(p.chart.titles?.et ? [p.chart.titles.et] : [])]),
        blankTitle: t('editor.importedTitle'),
      }),
    }).then((fixed) => {
      if (!fixed.ok || !this.scene.isActive()) return answer('failed');
      answer('opened');
      if (what === 'give') {
        giving.piece = fixed.id;
        return startScene(this, teacherEntry(this));
      }
      startScene(this, 'editor', { id: fixed.id, fix: { bars: fixed.bars, back: 'teacherHome' } });
    });
  }

  private async fetchHome(): Promise<void> {
    const ctx = contextOf(this);
    const desk = ctx.teacher;
    const [status, look] = await Promise.all([desk.home.status(), desk.home.look()]);
    if (!this.scene.isActive()) return;
    this.look = look.ok ? look.value : null;
    this.status = status.ok ? status.value : null;
    this.trouble = status.ok ? '' : t('teacherHome.unavailable');
    this.fetched = true;
    // the players and the pieces a teacher can give from the phone (ft_Y_18 step 9)
    // a power user is marked, so the whiteboard's open tasks go to everyone else (ft_Y_17.AC40)
    if (status.ok) {
      void Promise.all(ctx.profiles.profiles.map((p) => ctx.powerUsers.isMarked(p.id).catch(() => false))).then((marks) => desk.home.change((book) => {
        const named = setPlayers(book, ctx.profiles.profiles.map((p, i) => ({ id: p.id, name: p.name.slice(0, 40), ...(marks[i] ? { power: true as const } : {}) })));
        return named.ok ? { ok: true, book: withPieceChoices(named.book, pieceChoices(ctx.pieces)) } : named;
      }));
    }
    this.redraw();
  }

  /** Back shuts the power user's tools too, so the main menu or room a child may see next never opens them without the password. */
  protected override back(): void {
    contextOf(this).powerLock.lock();
    startScene(this, this.from);
  }

  /** What the scene shows, for the tests. */
  get shown(): { status: HomeStatus | null; key: string | null; asking: boolean; code: boolean } {
    return { status: this.status, key: this.key, asking: this.asking !== null, code: this.codeDrawn };
  }

  private async setHelper(on: boolean): Promise<void> {
    const got = await contextOf(this).teacher.home.setHelper(on);
    if (!this.scene.isActive()) return;
    if (got.ok) this.status = got.value;
    else this.trouble = t(got.why === 'public-network' ? 'teacherHome.publicNetwork' : 'admin.failed');
    this.redraw();
  }

  /** A phone for the power user at the screen (the active player, d317); the phones paired before stay paired (SEC-09). */
  private async pairMine(): Promise<void> {
    const ctx = contextOf(this);
    const got = await ctx.teacher.home.pair({ owner: ctx.profiles.profile.id, name: ctx.profiles.profile.name.slice(0, 40) || '?' });
    if (!this.scene.isActive()) return;
    if (got.ok) {
      // kept in this screen's memory only, while it is open (SEC-11): the laptop never keeps the key
      this.key = got.value;
      const status = await ctx.teacher.home.status();
      if (status.ok) this.status = status.value;
    } else this.trouble = t(got.why === 'busy' ? 'teacherHome.full' : 'admin.failed');
    this.redraw();
  }

  /** The unpairing asked for: one phone, or every phone and the coin record. */
  private async unpair(): Promise<void> {
    const asking = this.asking;
    this.asking = null;
    if (!asking) return;
    const got = await contextOf(this).teacher.home.unpair(asking === 'all' ? { all: true } : { id: asking.id });
    if (!this.scene.isActive()) return;
    if (got.ok) this.status = got.value;
    else this.trouble = t('admin.failed');
    if (asking === 'all') this.key = null;
    this.redraw();
  }

  /** When a phone was paired, to the minute: two phones of one day are told apart. */
  private pairedAt(added: number): string {
    const at = new Date(added);
    return `${at.toLocaleDateString(language(), { day: 'numeric', month: 'short' })} ${at.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
  }

  /** A paired phone named whole, for the question to unpair it; one paired before owners has no owner or day. */
  private phoneLabel(phone: { owner: string; name: string; added: number }): string {
    return phone.owner ? t('teacherHome.phone.ask', { name: phone.name, day: this.pairedAt(phone.added) }) : t('teacherHome.phone.earlier.ask');
  }

  /** The parent's page on this laptop: the home port on the loopback address; the key is handed over, never put in the address (SEC-11). */
  private openHere(): void {
    if (!this.status || !this.key) return;
    const origin = `http://127.0.0.1:${this.status.homePort}`;
    const child = window.open(`${origin}/?lang=${language()}`, '_blank');
    if (child) handKeyOver(child, origin, this.key);
  }

  /**
   * The parent's page at the power user's desk (ft_Y_17.AC27): on the game's own port, calling the game's server as the game
   * does, so no key is made or handed (SEC-11); the power user goes with it in this session, to stamp what they set (AC28).
   */
  private openDesk(): void {
    const { profile } = contextOf(this).profiles;
    try {
      sessionStorage.setItem(DESK_ME_STORE, JSON.stringify({ owner: profile.id, name: profile.name }));
    } catch {
      // a browser that keeps nothing: the page stamps nothing
    }
    window.open(`${new URL('home/index.html', contextOf(this).flags.pageBase).href}?desk=1&lang=${language()}`, '_blank');
  }

  /** The manager's page in a new tab of this browser, marked as opened from here (ft_Y_19.AC1; the new tab copies the mark). */
  private openSheets(): void {
    markManagerOpen(sessionStorage, Date.now());
    this.listenToSheets();
    const tab = window.open(`${new URL('manager.html', contextOf(this).flags.pageBase).href}?lang=${language()}`, '_blank');
    if (tab) sheetsTabs.add(tab);
  }

  protected draw(): void {
    this.codeDrawn = false;
    this.sky();
    const book = this.register();
    const { left, right } = book;
    let y = this.registerTitle(left, book.top, t('teacherHome.title')) + 4;
    this.firstRow = y;
    const lines = (text: string, color: number = C.ink, small = false) => {
      y += (small ? this.note(left, y, text, color) : this.ruledText(left, y, text, color)) * REGISTER.row;
    };
    /** Ink buttons side by side on one ruled line, the next line taken when the left page has no room (never onto the right page). */
    const presses = (...buttons: Press[]) => {
      let x = left.x;
      for (const { label, onClick, open } of buttons) {
        const width = this.textWidth(label) + BUTTON.margin;
        if (x > left.x && x + width > left.x + left.w) {
          x = left.x;
          y += REGISTER.row;
        }
        this.button({ x: x + width / 2, y: y + 3, width, height: BUTTON.h, look: 'ink', inkBox: true, inkFilled: open !== undefined, label, onClick, labelWidth: width }).setActive(open === true);
        x += width + 16;
      }
      y += REGISTER.row;
      return y;
    };
    /** One ruled line of a small table: each cell at its share of the page's width, cut to the next cell. */
    const columns = (cells: readonly string[], color: number, starts: readonly number[] = EXCHANGE_COLUMNS, scale = 1) => {
      cells.forEach((text, i) => {
        const at = starts[i]!;
        const next = starts[i + 1] ?? 1;
        const room = ((next - at) * left.w - (next === 1 ? 0 : 4)) / scale;
        this.scaled(left.x + at * left.w, y, clipToWidth(text, room, (v) => this.textWidth(v)), color, scale);
      });
      y += REGISTER.row;
    };
    this.ruleToFoot(book, y);
    if (!this.fetched) return;
    if (this.exchangeRows) {
      this.drawExchange(this.exchangeRows, { left, right, bottom: book.bottom }, columns, presses);
      return;
    }
    if (this.trouble) lines(this.trouble, C.redDark);
    const status = this.status;
    if (status) this.drawHelper(status, lines, presses);
    // the manager's piece maker (ft_Y_19) needs no helper: it reads sheets on this laptop
    // (with the helper on view it stands under the helper's buttons, above the notes, so a long language's notes never push it off the page)
    if (!this.asking && !status) presses(this.sheetsPress());
    if (status) this.drawCode(right, status);
  }

  /**
   * How the room's telephone rings for errands from home (ft_Y_17.AC18): each button steps its number round (the count to
   * ringing until answered, then on), and Try plays one ring of the set length here, so the power user hears it before a
   * list is sent (d286).
   */
  private drawRing(lines: (text: string, color?: number, small?: boolean) => void, presses: (...buttons: { label: string; onClick: () => void }[]) => void): void {
    const ring = contextOf(this).adminSettings.phoneRing;
    lines(t('teacherHome.ring'), C.umberDark, true);
    presses({ label: t('teacherHome.ring.seconds', { n: ring.ringSeconds }), onClick: () => void this.setRing({ ...ring, ringSeconds: nextStep(RING_SECONDS, ring.ringSeconds) }) });
    presses({ label: t('teacherHome.ring.pause', { n: ring.pauseSeconds }), onClick: () => void this.setRing({ ...ring, pauseSeconds: nextStep(PAUSE_SECONDS, ring.pauseSeconds) }) });
    presses({ label: ring.rings === 0 ? t('teacherHome.ring.untilAnswered') : t('teacherHome.ring.count', { n: ring.rings }), onClick: () => void this.setRing({ ...ring, rings: nextStep(RING_COUNTS, ring.rings) }) });
    // an open task on the whiteboard rings so many times, then shows on the student's screen by itself (ft_Y_17.AC40)
    const board = ring.boardRings ?? DEFAULT_BOARD_RINGS;
    presses({ label: board === 0 ? t('teacherHome.ring.boardAtOnce') : t('teacherHome.ring.board', { n: board }), onClick: () => void this.setRing({ ...ring, boardRings: nextStep(BOARD_RING_COUNTS, board) }) });
    presses(
      { label: t('teacherHome.ring.try'), onClick: () => { contextOf(this).soundEffects?.playNotes(ringNotes({ ...ring, rings: 1 })); } },
      { label: t('teacherHome.ring.done'), onClick: () => { this.ringOpen = false; this.redraw(); } },
    );
  }

  /** Keeps the telephone's new ring on this laptop (the device's admin settings) and shows it. */
  private async setRing(phoneRing: RingPattern): Promise<void> {
    const context = contextOf(this);
    try {
      await context.admin.setPhoneRing(phoneRing);
      context.adminSettings = { ...context.adminSettings, phoneRing };
    } catch {
      this.trouble = t('admin.failed');
    }
    if (this.sys.isActive()) this.redraw();
  }

  /** The helper's switch, the pairing code's button and the security log. */
  private drawHelper(status: HomeStatus, lines: (text: string, color?: number, small?: boolean) => void, presses: (...buttons: { label: string; onClick: () => void }[]) => void): void {
    // the telephone's ring takes the page while it is set
    if (this.ringOpen) {
      this.drawRing(lines, presses);
      return;
    }
    lines(status.on ? t('teacherHome.on') : t('teacherHome.off'), status.on ? C.ink : C.redDark);
    presses({ label: status.on ? t('teacherHome.turnOff') : t('teacherHome.turnOn'), onClick: () => void this.setHelper(!status.on) });
    if (this.asking) {
      const asking = this.asking;
      lines(asking === 'all' ? t('teacherHome.unpairAll.ask') : t('teacherHome.unpair.ask', { phone: asking.label }), C.redDark);
      presses({ label: t('home.yes'), onClick: () => void this.unpair() }, { label: t('home.cancel'), onClick: () => { this.asking = null; this.redraw(); } });
      return;
    }
    // one more phone for the power user at the screen: nobody is unpaired, so nothing to ask (SEC-09)
    presses({ label: t('teacherHome.pairMine', { name: contextOf(this).profiles.profile.name }), onClick: () => void this.pairMine() });
    // the manager's piece maker (ft_Y_19) needs no helper: it reads sheets on this laptop
    presses(this.sheetsPress());
    // every errand control here too (ft_Y_17.AC27): the parent's page at the desk, beside the telephone's ring
    presses({ label: t('teacherHome.errandsHere'), onClick: () => this.openDesk() }, { label: t('teacherHome.ring.open'), onClick: () => { this.ringOpen = true; this.redraw(); } });
    // the notes are drawn small (`HOME_NOTE_ROWS`)
    lines(t('teacherHome.plainHttp'), C.umberDark, true);
    // the security log since the last look (SEC-15): many refused calls mean a device on the network is trying keys
    const look = this.look;
    if (look) lines(t('teacherHome.log', { refused: look.refused, paired: look.paired }), look.refused > 0 ? C.redDark : C.umberDark, true);
  }

  /** The exchange readout's press (ft_1_21.AC32), on the toolbar beside the characters it is about. */
  private exchangePress(): { label: string; onClick: () => void } {
    return { label: t('teacherHome.exchange'), onClick: () => void this.openExchange() };
  }

  /** Reads every player's book from their save (the active player's from memory) and shows the readout. */
  private async openExchange(): Promise<void> {
    this.exchangeRows = 'reading';
    this.exchangeTrial = false;
    this.redraw();
    const context = contextOf(this);
    const { profiles } = context;
    const rows = await Promise.all(
      profiles.profiles.map(async (player) => {
        const [sources, world] = await Promise.all([profiles.bookSourcesOf(player.id), profiles.worldOf(player.id)]);
        if (!sources) return { name: player.name, readout: null };
        const dayOf = (iso: string) => dayString(new Date(iso));
        const book = studentBook({ ...sources, world, chartOf: (id) => context.pieces.find(id)?.chart, dayOf });
        return { name: player.name, readout: exchangeReadout(book, pairsNeeded(EXCHANGE_RULES)), trial: trialReadout(sources.exchanges, dayString(new Date(context.flags.sky.now ?? Date.now())), dayOf) };
      }),
    );
    // closed again (Done or Back) while the saves were read: nothing to show
    if (this.exchangeRows !== 'reading' || !this.sys.isActive()) return;
    this.exchangeRows = rows;
    this.redraw();
  }

  /**
   * The readout (ft_1_21.AC32, a grown-ups' screen, plain, d338): per player the pairs in their book, heard and mine, how many a
   * visitor can ask, and ✓ when a visitor offers the exchange today, else how many askable pairs are missing; a note on how a
   * pair enters the book. Two tabs at the head, the open one filled: Pairs, and Trial for the home trial read from the game (ft_1_21.AC36).
   * AX-3 provisional look.
   */
  private drawExchange(
    rows: NonNullable<typeof this.exchangeRows>,
    page: { left: { x: number; w: number }; right: { x: number; w: number }; bottom: number },
    columns: (cells: readonly string[], color: number, starts?: readonly number[], scale?: number) => void,
    presses: (...buttons: Press[]) => number,
  ): void {
    const { right, bottom } = page;
    const done = { label: t('teacherHome.ring.done'), onClick: () => { this.exchangeRows = null; this.exchangeTrial = false; this.redraw(); } };
    // two tabs, the open one filled
    const tab = (trial: boolean): Press => ({
      label: t(trial ? 'teacherHome.exchange.trial' : 'teacherHome.exchange.pairs'), open: this.exchangeTrial === trial,
      onClick: () => { this.exchangeTrial = trial; this.redraw(); },
    });
    // the title and what the numbers mean on the right page, so eight players' rows and the presses fit on the left
    const title = this.exchangeTrial ? 'teacherHome.exchange.trialTitle' : 'teacherHome.exchange.title';
    let noteRow = this.firstRow + this.ruledText(right, this.firstRow, t(title), C.ink) * REGISTER.row;
    // the trial's legend: a symbol or a heading a line
    const notes = this.exchangeTrial ? TRIAL_KEY.map((key) => t(`teacherHome.exchange.key.${key}`)) : [t('teacherHome.exchange.note', { n: pairsNeeded(EXCHANGE_RULES) })];
    for (const text of notes) noteRow += this.note(right, noteRow, text, C.umberDark) * REGISTER.row;
    // the presses first and in the same place on both pages, so a long list never pushes them off and a second click lands
    let y = presses(tab(false), tab(true), done);
    if (this.exchangeTrial) {
      // a line per player under the headings, as many as the page holds
      columns(['', t('teacherHome.exchange.last'), t('teacherHome.exchange.echo'), t('teacherHome.exchange.early'), t('teacherHome.exchange.days')], C.umberDark, TRIAL_COLUMNS, SMALLEST_SCALE);
      y += REGISTER.row;
      if (rows === 'reading') return;
      for (const { name, trial } of rows) {
        if (trial === undefined) continue;
        if (y + REGISTER.row > bottom) break;
        if (trial === null) columns([name, t('teacherHome.exchange.trialNone')], C.umberDark, TRIAL_COLUMNS_NONE);
        else columns([name, trial.last.map((o) => t(`teacherHome.exchange.${o}`)).join(''), String(trial.echoes), String(trial.early), String(trial.days)], C.ink, TRIAL_COLUMNS);
        y += REGISTER.row;
      }
      return;
    }
    columns(['', t('teacherHome.exchange.book'), t('teacherHome.exchange.ask'), t('teacherHome.exchange.today')], C.umberDark);
    if (rows !== 'reading') {
      for (const { name, readout } of rows) {
        if (!readout) {
          columns([name, t('teacherHome.exchange.unread')], C.redDark);
          continue;
        }
        const state = readout.offered ? '✓' : t('teacherHome.exchange.short', { n: readout.missing });
        columns([name, `${readout.heard}+${readout.mine}`, String(readout.askable), state], readout.offered ? C.ink : C.redDark);
      }
    }
  }

  private sheetsPress(): { label: string; onClick: () => void } {
    return { label: t('teacherHome.sheets'), onClick: () => this.openSheets() };
  }

  /** The admin's character dashboard for every player of this laptop (ft_1_50.AC10): only a power user's errand manager has it. */
  private charactersPress(): { label: string; onClick: () => void } {
    return { label: t('admin.cast'), onClick: () => startScene(this, 'adminCast', { from: 'teacherHome', room: this.from === 'profile' }) };
  }

  /** The generator workbench (ft_1_69 rule 1): beside the characters, only on a power user's errand manager. */
  private benchPress(): { label: string; onClick: () => void } {
    return { label: t('bench.title'), onClick: () => startScene(this, 'generatorBench', { from: 'teacherHome', room: this.from === 'profile' }) };
  }

  /**
   * The timing lab (ft_Y_27.AC7), on the toolbar beside the characters: like the characters, among the
   * players' screens only a power user's errand manager has it. It leaves the game for its own page in this tab.
   */
  private timingPress(): { label: string; onClick: () => void } {
    return { label: t('adminPages.timing'), onClick: () => window.open(new URL('timing.html', contextOf(this).flags.pageBase).href, '_self') };
  }

  /**
   * The right page: the code of a phone just paired (until Done), else the paired phones, each with Unpair, and Unpair all.
   * The code is shown only while the helper is on; the list always.
   */
  private drawCode(page: { x: number; w: number }, status: HomeStatus): void {
    let y = this.firstRow;
    const key = this.key;
    const press = (x: number, label: string, onClick: () => void, at = y) => {
      const width = this.textWidth(label) + BUTTON.margin;
      this.button({ x: x + width / 2, y: at + 3, width, height: BUTTON.h, look: 'ink', inkBox: true, label, labelWidth: width, onClick });
      return width;
    };
    if (key && status.on) {
      const host = status.addresses[0];
      if (host) {
        y += this.ruledText(page, y, t('teacherHome.scan'), C.ink) * REGISTER.row;
        const url = homeAddress(host, status.homePort, key, language());
        const code = qrBitmap(url);
        this.root.add(new PixelImage(this, Math.round(page.x + (page.w - code.width) / 2), y, code));
        this.codeDrawn = true;
        y += Math.ceil((code.height + 2) / REGISTER.row) * REGISTER.row;
        this.label(page.x, y, `${host}:${status.homePort}`, C.ink, { maxWidth: page.w });
        y += REGISTER.row;
      } else {
        y += this.ruledText(page, y, t('teacherHome.noNetwork'), C.redDark) * REGISTER.row;
      }
      const opened = press(page.x, t('teacherHome.openHere'), () => this.openHere());
      press(page.x + opened + 16, t('teacherHome.codeDone'), () => { this.key = null; this.redraw(); });
      return;
    }
    const phones = status.phones ?? [];
    y += this.ruledText(page, y, t('teacherHome.phones'), C.ink) * REGISTER.row;
    if (phones.length === 0) {
      this.ruledText(page, y, t('teacherHome.noPhones'), C.umberDark);
      return;
    }
    // while an unpairing is asked (its Yes and Cancel on the left page), the phone asked about is red and nothing here is pressed
    const asked = this.asking;
    for (const phone of phones) {
      const unpair = t('teacherHome.unpair');
      const width = this.textWidth(unpair) + BUTTON.margin;

      const marked = asked === 'all' || (asked !== null && asked.id === phone.id);
      // on its own ruled line in the room the button leaves: whose it is at the left, when it was paired at the right (smaller where it must be)
      const color = marked ? C.redDark : C.ink;
      const name = phone.owner ? phone.name : t('teacherHome.phone.earlier');
      this.valueLine({ x: page.x, w: page.w - width - 16 }, y, name, color, phone.owner ? this.pairedAt(phone.added) : '', marked ? C.redDark : C.umberDark);
      if (!asked) press(page.x + page.w - width, unpair, () => { this.asking = { id: phone.id, label: this.phoneLabel(phone) }; this.redraw(); });
      y += REGISTER.row;
    }
    // Unpair all a line below the list, away from the last Unpair (where 8 phones leave room)
    if (phones.length < 7) y += REGISTER.row;
    if (!asked) press(page.x, t('teacherHome.unpairAll'), () => { this.asking = 'all'; this.redraw(); });
  }

  /** Every player's piece map, only looked at (ft_1_62 rule 9). */
  private mapsPress(): { label: string; onClick: () => void } {
    return { label: t('pieceMap.players'), onClick: () => startScene(this, 'pieceMapRead', { from: 'teacherHome', room: this.from === 'profile' }) };
  }

  /**
   * The pages this one opens that are not about errands (the characters, the exchange readout, the timing lab), as pictures with
   * their names as tooltips: on the left page they ran into the right page's phones. `AX-3 provisional:` the pictures are the
   * game's own used again (ft_Y_20). Then the lock, which shuts the power user's tools before their
   * 30 minutes are up and returns to the main menu.
   */
  protected override toolbarItems(): ToolbarItem[] {
    const { powerLock } = contextOf(this);
    const page = (press: { label: string; onClick: () => void }, icon: NonNullable<ToolbarItem['icon']>): ToolbarItem => ({ ...press, icon, iconOnly: true, tooltip: press.label });
    return [
      page(this.charactersPress(), TOOL_ICONS.head),
      // AX-3 provisional: the die of the auto-player stands for made phrases until painted (TODO(painter, R2) in ft_1_69)
      page(this.benchPress(), ICONS.dice),
      page(this.exchangePress(), TOOL_ICONS.bookOpen),
      page(this.mapsPress(), TOOL_ICONS.learnGraph),
      page(this.timingPress(), TOOL_ICONS.click),
      { label: t('admin.lock'), icon: LOCK, iconOnly: true, tooltip: t('admin.lock'), onClick: () => { powerLock.lock(); startScene(this, 'profiles'); } },
    ];
  }
}
