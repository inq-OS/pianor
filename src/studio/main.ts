/**
 * The teacher's lesson studio (ft_1_43, d328): a plain page of the game in the register's colours, opened from the teacher's
 * register behind the teacher's gate (`gate.ts`). Its first screen is `startPage.ts` (rule 1), a lesson opens on the
 * lessons desk (`desk.ts`); every change is kept in the studio document as it is made (rule 8) and can be undone. The rules are in `src/core/studio/`; this file only draws and keeps.
 */
import './page.css';
import type { LessonSource } from '../core/lessons/source';
import { changedStep } from '../core/studio/edit';
import type { Plan } from '../core/plans/plan';
import { keepDrawing } from '../core/studio/live';
import { exercisesOf } from '../core/studio/exercises';
import { ownLessonName } from '../core/studio/names';
import { ProfileRepository } from '../core/progression/repository';
import { resolveLesson, staleTexts } from '../core/lessons/variant';
import { baseOf, chainOf, editMaster, editVersion, giveVersion, keepWords, lacksNow, lessonFor, nameVersion, newVersion, removeVersion, takeMaster, versionView, versionsOf, writtenOn } from '../core/studio/variants';
import { lessonChanged, rememberGone, saveDrafts, saveLesson, studioLesson, type Studio } from '../core/studio/studio';
import { editPlan, namePlan, studioPlan } from '../core/studio/planBoard';
import { drawDesk } from './desk';
import { planLacks } from '../core/studio/planBoard';
import { boxName, drawPlanDesk, planRefs, newPlanState, type PlanDeskProps, type PlanParts, type PlanState } from './planDesk';
import { PLAN_PRIZE, readPieces } from './planParts';
import { lessonSheet, planSheet } from './printSheet';
import { h } from './dom';
import { readStudio, writeStudio } from '../core/studio/studioStore';
import { setLanguage } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { LESSON_CATALOG, LESSON_SOURCES, TEST_SPECS } from '../game/lessonContent';
import { OFFERED_PLANS } from '../game/road/shippedPlans';
import { loadStaffFont } from '../game/ui/staff/staffFont';
import { dayString } from '../io/teacher/teacherDesk';
import { chooseStore, progressionConfig } from '../profileSetup';
import { KNOWN_KEYBOARD_NAME } from '../io/midi/keyboardProfiles';
import { MidiUnavailableError, WebMidiKeyboard } from '../io/midi/WebMidiKeyboard';
import { VirtualEz220 } from '../io/mock/VirtualEz220';
import { playKey } from './playIn';
import { STUDIO_OPEN, markStudioOpen, studioOpen } from './gate';
import { previewAddress } from './preview';
import { drawStudentPage, drawStudents, newGiveForm, type GiveForm, type StudentPageProps, type StudentsDesk } from './studentsDesk';
import { changeCurricula, readStudent, turnGiving, type Changed, type Giving } from './studentStore';
import { changeDays, giveDraft, heldNow, takeBackGiven } from '../game/teacher/plansForm';
import type { RoadInput } from '../game/road/roadData';
import { drawStartPage, type StartPage } from './startPage';
import { LivePhone, clearLeftNotes } from './livePhone';
import { createHomeClient } from '../io/home/homeClient';
import { startLiveDesk, type LiveDesk } from './liveDesk';
import type { DeskState } from './tools';
import type { VersionDesk } from './versions';
import { History } from './view';

const SHIPPED = [...LESSON_SOURCES.values()];
const EXERCISES = exercisesOf(SHIPPED);
const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'en' ? 'en' : 'et';
setLanguage(lang);
document.documentElement.lang = lang;
document.title = t('studio.title');

const page = document.getElementById('page')!;

function closed(): void {
  document.body.replaceChildren(h('main', { id: 'page' }, h('div', { class: 'card' }, h('h2', {}, t('studio.title')), h('p', {}, t('studio.closed')))));
}

async function start(): Promise<void> {
  if (!studioOpen(sessionStorage, Date.now())) return closed();
  await loadStaffFont();
  const { store } = await chooseStore();
  const home = createHomeClient({ kind: 'game' });
  void clearLeftNotes(home).catch(() => undefined);
  const read = await readStudio(store);
  if (!read.ok) {
    page.replaceChildren(h('p', { class: 'trouble', role: 'alert' }, t('studio.damaged', { reason: read.errors.join('; ') })));
    return;
  }
  const saves = new ProfileRepository(store, progressionConfig, { dayOf: (iso) => dayString(new Date(iso)) });
  const { players, damaged } = await saves.listPlayers().catch(() => ({ players: [], damaged: [] }));
  // a lesson left open when the tab was closed gets its next version now (core_17 rule 5), before anything is shown
  const started = saveDrafts(read.studio);
  const history = new History(started);
  /** The lesson the last edit added, tinted so the teacher sees where it went. */
  let added: string | null = null;
  /** The name of the lesson the last edit removed, whose way back stands where it was listed. */
  let removed: string | null = null;
  /**
   * The lesson open on the desk, the step and block chosen there, and the lesson as it was when it was opened; the version of
   * it edited (null: the master), the player it is looked at as, and why the last edit of a version was not made (rule 4).
   */
  let open: { id: string; desk: DeskState; opened: LessonSource; version: string | null; seenAs: string | null; refused: VersionDesk['refused'] } | null = null;
  const versionIn = (studio: Studio) => studio.variants.find((v) => v.id === open?.version) ?? null;
  /** The lesson as the desk shows it in `studio`: the master, a version of it, or what a player gets. */
  const shownIn = (studio: Studio): LessonSource | null => {
    const master = open && studioLesson(studio, open.id)?.source;
    if (!open || !master) return null;
    if (open.seenAs !== null) return lessonFor(studio, open.id, open.seenAs);
    const version = versionIn(studio);
    return version ? versionView(writtenOn(studio, version) ?? master, version).lesson : master;
  };
  /** An edit on the desk, made on the lesson as kept now: of the master, or of the version open. */
  const editOpen = (change: (lesson: LessonSource) => LessonSource, then: Partial<DeskState>) => {
    if (!open || open.seenAs !== null) return;
    const version = versionIn(history.current);
    const made = version ? editVersion(history.current, version.id, change) : { studio: editMaster(history.current, open.id, change), refused: null };
    open.refused = made.refused;
    if (made.refused) return draw();
    open.desk = { ...open.desk, note: null, upTo: null, fresh: false, refused: null, root: null, ...then };
    keep(made.studio);
  };
  /** The plan open on the plans desk (rule 5) and what is chosen there; its own way back when a lesson was opened from it. */
  let plan: { id: string; state: PlanState } | null = null;
  let pieces: PlanParts['pieces'] = null;
  const look: StartPage['look'] = { find: '', open: new Set() };
  let saving: Promise<void> = Promise.resolve();
  /** Edits not yet in the store: "Saved" shows only when none is left (rule 8: nothing shown as saved is lost on a closed tab). */
  let pending = 0;
  let failed = false;
  const savedSign = h('span', { class: 'saved', 'data-saved': 'yes' });
  /** Whether words or a number in a box are not kept yet: the sign says so until the box is left, whatever else is stored meanwhile. */
  let typing: EventTarget | null = null;
  const showSaved = () => {
    if (typing !== null && typing === document.activeElement && !failed) { savedSign.dataset['saved'] = 'no'; savedSign.replaceChildren('… ', t('studio.saving')); return; }
    savedSign.dataset['saved'] = failed ? 'failed' : pending === 0 ? 'yes' : 'no';
    savedSign.replaceChildren(failed ? '✗ ' : pending === 0 ? '✓ ' : '… ', failed ? t('studio.notSaved') : pending === 0 ? t('studio.saved') : t('studio.saving'));
  };

  /** Every edit: kept at once, the gate's window renewed, the page drawn again; a tab whose window ran out closes instead. */
  const keep = (next: Studio | null) => {
    if (!studioOpen(sessionStorage, Date.now())) return closed();
    const sources = history.current.lessons.map((l) => l.source);
    const before = new Set(sources.map((l) => l.id));
    if (next) history.edit(next);
    const now = new Set(history.current.lessons.map((l) => l.source.id));
    added = [...now].find((id) => !before.has(id)) ?? null;
    const left = next && sources.find((l) => !now.has(l.id));
    removed = left ? ownLessonName(sources, left.id) : null;
    markStudioOpen(sessionStorage, Date.now());
    const value = history.current;
    pending++;
    saving = saving.then(() => writeStudio(store, value)).then(() => { failed = false; }).catch(() => { failed = true; }).finally(() => { pending--; showSaved(); });
    draw();
  };
  const openLesson = (id: string) => {
    const held = studioLesson(history.current, id);
    if (!held) return;
    piano.on = false;
    open = { id, desk: { step: 0, chosen: null }, opened: held.source, version: null, seenAs: null, refused: null };
    draw();
  };
  /** Leaving the desk makes the lesson's next version when it changed (core_17 rule 5); a draft keeps it till then. */
  const leaveLesson = () => {
    const held = open && studioLesson(history.current, open.id);
    const changed = held && open && lessonChanged(held.source, open.opened);
    const at = open;
    open = null;
    if (held && (changed || held.draft) && at) keep(saveLesson(history.current, held.source)); else draw();
  };
  // the start's own version is kept as an edit is, so Saved shows only once it is in the store
  const keepStart = () => { if (started !== read.studio) keep(null); else draw(); };
  /** The piano writes into the block chosen while this is on; it is asked for at the first press, not before. */
  const piano = { on: false, trouble: null as 'none' | 'denied' | null, asked: false, lastMs: -Infinity };
  const listen = async () => {
    piano.asked = true;
    // the browser tests' own piano, as in the game
    const device = import.meta.env.DEV && params.get('device') === 'virtual' ? new VirtualEz220() : null;
    if (device) Object.assign(window, { __virtualDevice: device });
    try {
      const keyboard = await WebMidiKeyboard.create({ ...(device ? { requestAccess: () => Promise.resolve(device.access) } : {}), preferName: KNOWN_KEYBOARD_NAME });
      const follow = () => { piano.trouble = keyboard.getStatus().state === 'connected' ? null : 'none'; if (piano.on) draw(); };
      keyboard.onStatus(follow);
      keyboard.onNote((event) => {
        if (event.kind !== 'on' || !piano.on || !open) return;
        const { desk } = open, since = event.timeMs - piano.lastMs;
        piano.lastMs = event.timeMs;
        const write = () => { const shown = shownIn(history.current); return shown && playKey(shown, desk, event.midi, since); };
        // a key the chosen block has no use for touches nothing, least of all words being typed
        if (!write()) return;
        // words still being typed are kept first, as leaving their box does; the block chosen stays
        if (document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        open.desk = desk;
        const played = write();
        if (played) editOpen((lesson) => playKey(lesson, desk, event.midi, since)?.lesson ?? lesson, played.then);
      });
      follow();
    } catch (error) {
      piano.trouble = error instanceof MidiUnavailableError && error.reason === 'denied' ? 'denied' : 'none';
      // asked again at the next press
      piano.asked = false;
      draw();
    }
  };
  const togglePiano = () => {
    piano.on = !piano.on;
    if (piano.on && !piano.asked) void listen();
    // a question's answer is played in from its first key
    if (piano.on && open && open.desk.chosen !== null && shownIn(history.current)?.steps[open.desk.step]?.blocks[open.desk.chosen]?.type === 'task') open.desk = { ...open.desk, fresh: true };
    draw();
  };
  const wantPieces = () => {
    if (pieces === null) void readPieces().then((read) => {
      pieces = read;
      // the pieces learnt are known only with their pieces
      void readStudents();
      if (open) return;
      // a name being typed is kept first, as leaving its box does
      const back = focused();
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      draw();
      back();
    });
  };
  const openPlan = (id: string) => {
    plan = { id, state: newPlanState() };
    wantPieces();
    draw();
  };
  /** The students' saves as last read (rule 6), read again whenever their rows or page open, for the game writes them too. */
  const students = new Map<string, RoadInput>();
  let reading = 0;
  const readStudents = async () => {
    const turn = ++reading, find = (id: string) => pieces?.find(id);
    const read = await Promise.all(players.map((p) => readStudent(saves, p.id, { find }).catch(() => null)));
    if (turn !== reading) return;
    read.forEach((input) => { if (input) students.set(input.id, input); });
    if (open || plan) return;
    // a day or a name being typed is kept first, as leaving its box does
    const back = focused();
    if (document.activeElement instanceof HTMLInputElement && document.activeElement.type !== 'search') document.activeElement.blur();
    draw();
    back();
  };
  /** The student open on the students desk, its form, what its last press did, and its own way back and forth: a giving is no edit of the studio's document. */
  let student: { id: string; form: GiveForm; said: StudentPageProps['said'] } | null = null;
  /** A change of the students' saves under way: one at a time, whichever student is open, for each reads the save it writes. */
  let busy = false;
  const givings: { back: Giving[][]; forward: Giving[][] } = { back: [], forward: [] };
  const namesOf = (ids: readonly string[]) => ids.map((id) => players.find((p) => p.id === id)?.name ?? '').join(', ');
  const openStudent = (id: string) => {
    student = { id, form: newGiveForm(id, dayString(new Date())), said: null };
    draw();
    void readStudents();
  };
  /** One press of the students desk at a time: kept in the saves, read again, and told on the page it was made on. */
  const onStudents = async (act: () => Promise<StudentPageProps['said']>) => {
    if (busy) return;
    if (!studioOpen(sessionStorage, Date.now())) return closed();
    markStudioOpen(sessionStorage, Date.now());
    const at = student;
    busy = true;
    draw();
    const said = await act().catch(() => ({ text: t('admin.failed'), bad: true })).finally(() => { busy = false; });
    if (at) at.said = said;
    draw();
    await readStudents();
  };
  const told = ({ same, failed }: Changed, done: string): StudentPageProps['said'] => (failed.length > 0 ? { text: t('studio.students.notKept', { names: namesOf(failed) }), bad: true }
    : same.length > 0 ? { text: t('studio.students.changedSince', { names: namesOf(same) }), bad: true } : done === '' ? null : { text: done, bad: false });
  const changeStudents = (ids: readonly string[], change: Parameters<typeof changeCurricula>[2], done: string, then?: () => void) => onStudents(async () => {
    const made = await changeCurricula(saves, ids, change);
    if (made.done.length > 0) { givings.back.push(made.done); givings.forward.length = 0; then?.(); }
    return told(made, done);
  });
  const turnStudents = (back: boolean) => {
    const from = back ? givings.back : givings.forward, to = back ? givings.forward : givings.back;
    if (from.length > 0) void onStudents(async () => {
      const last = from.pop()!, made = await turnGiving(saves, last, back);
      if (made.done.length > 0) to.push(made.done);
      // what the store refused can be tried again
      const again = last.filter((g) => made.failed.includes(g.player));
      if (again.length > 0) from.push(again);
      return told(made, back ? t('studio.students.undone') : '');
    });
  };
  const studentsDesk = (): StudentsDesk => {
    const lessons = history.current.lessons.map((l) => l.source), all = history.current.plans ?? [];
    const refs = planRefs({ shipped: SHIPPED, mine: lessons, catalog: LESSON_CATALOG, tests: TEST_SPECS, prize: PLAN_PRIZE, pieces });
    const whole = (p: Plan) => planLacks(p, refs).length === 0;
    return { students: players, damaged: damaged.map((p) => p.name), read: students, shipped: [...OFFERED_PLANS.values()], own: all.filter(whole), unfinished: all.filter((p) => !whole(p)), lessons, pieces: { find: (id) => pieces?.find(id) } };
  };
  /** Live mode (rule 7) and its clock: while a lesson is taught the gate's window never runs out. */
  let live: { desk: LiveDesk; clock: number } | null = null;
  const teach = (id: string, step: number, version: string | null) => {
    // as kept now: words typed just before the press are in it
    const held = studioLesson(history.current, id)?.source;
    if (!held) return;
    const run = crypto.randomUUID(), made = version === null ? undefined : history.current.variants.find((v) => v.id === version);
    const open = () => markStudioOpen(sessionStorage, Date.now());
    open();
    const desk = startLiveDesk({
      lesson: resolveLesson(held, made ? chainOf(history.current, made) : [], { role: 'teacher' }), name: ownLessonName(history.current.lessons.map((l) => l.source), held.id), run, start: step,
      openScreen: (at) => window.open(previewAddress(held.id, at, lang, version, run), '_blank', `popup,width=${screen.availWidth},height=${screen.availHeight}`),
      keep: (at, strokes) => {
        const change = (l: LessonSource) => keepDrawing(l, at, strokes);
        keep(version === null ? editMaster(history.current, id, change) : editVersion(history.current, version, change).studio);
      },
      phone: (found) => new LivePhone(home, found),
      leave: () => { if (live) clearInterval(live.clock); live = null; open(); draw(); },
    });
    live = { desk, clock: window.setInterval(open, 60_000) };
    page.replaceChildren(desk.element);
    draw();
  };
  const step = (back: boolean) => {
    if (live) { if (back) live.desk.undo(); return; }
    if (student && !open && !plan) return turnStudents(back);
    const before = history.current;
    if (back) history.undo(); else history.redo();
    history.current = rememberGone(before, history.current);
    // the desk goes to the step that changed, where the teacher sees what came back
    const was = shownIn(before), is = shownIn(history.current);
    const at = was && is ? changedStep(was, is) : null;
    if (open) open.refused = null;
    if (plan) plan.state = { ...plan.state, way: null, loop: null };
    if (open) open.desk = at !== null && at !== open.desk.step ? { step: at, chosen: null, flow: open.desk.flow ?? false } : { ...open.desk, upTo: null, refused: null };
    keep(null);
  };
  const undo = () => step(true);
  const redo = () => step(false);

  // text typed is kept as its box is left, which draws the page again: put off until the press that left it has landed, or
  // that press would find its button gone
  let pressing = false, drawAfter = false, presses = 0;
  document.addEventListener('pointerdown', () => { pressing = true; presses++; }, { capture: true });
  for (const end of ['pointerup', 'pointercancel'] as const) document.addEventListener(end, () => {
    const press = presses;
    setTimeout(() => {
      // the next press is already down: the page waits for that one
      if (press !== presses) return;
      pressing = false;
      if (drawAfter) draw();
    });
  }, { capture: true });

  // text being typed is not kept yet, and the sign says so until its box is left
  page.addEventListener('input', (e) => {
    if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.target.type !== 'search')) { typing = e.target; showSaved(); }
  });
  page.addEventListener('focusout', () => { typing = null; setTimeout(showSaved); });

  const top = h('header', { class: 'top' });
  document.body.prepend(top);
  // the chosen note's own keys (arrows, #, b, n, Delete) press its buttons on the desk; a box or a list being used keeps its keys
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    // an edit whose drawing still waits for its press is drawn first: the key is for the note chosen by it
    if (live && (e.key === 'PageDown' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      return live.desk.turn(e.key === 'PageDown' || e.key === 'ArrowRight' ? 1 : -1);
    }
    if (drawAfter) { pressing = false; draw(); }
    const key = e.key === 'Backspace' ? 'Delete' : e.key;
    const button = [...page.querySelectorAll<HTMLButtonElement>('[data-key]')].find((b) => b.dataset['key'] === key);
    if (!button) return;
    e.preventDefault();
    button.click();
  });
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
    // in a text box it undoes the typing, as anywhere
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
  });

  /** The control in use, given back its focus once the desk is drawn again, so a list or a button goes on answering to the keys. */
  function focused(): () => void {
    // by its label, or what is written on it
    const nameOf = (e: Element | null) => e?.getAttribute('aria-label') ?? e?.textContent;
    const now = document.activeElement, name = nameOf(now);
    if (!now || !name || !page.contains(now)) return () => undefined;
    const alike = () => [...page.querySelectorAll<HTMLElement>(now.tagName)].filter((e) => nameOf(e) === name);
    const at = alike().indexOf(now as HTMLElement);
    return () => alike()[at]?.focus({ preventScroll: true });
  }

  /** What is chosen in the start page's lists (the plan or topic a new one starts from) stays when the page is drawn again, as when the students' saves are read. */
  function picked(): () => void {
    const was = [...page.querySelectorAll<HTMLSelectElement>('select[id]')].map(({ id, value }) => ({ id, value }));
    return () => was.forEach(({ id, value }) => { const list = page.querySelector<HTMLSelectElement>(`select#${id}`); if (list) list.value = value; });
  }

  /** The plans desk: what is chosen is kept in sight and in focus, so the arrows go on from it. */
  function drawPlan(at: { id: string; state: PlanState }, board: Plan): void {
    const back = focused(), wrap = page.querySelector('.boardWrap'), seen = { left: wrap?.scrollLeft ?? 0, top: wrap?.scrollTop ?? 0, parts: page.querySelector('.parts')?.scrollTop ?? 0 };
    const onBoard = document.activeElement?.closest('.board') != null;
    const go = (next: Partial<PlanState>) => { at.state = { ...at.state, branch: false, loop: null, ...next }; };
    const props: PlanDeskProps = {
      plan: board, state: at.state,
      parts: { shipped: SHIPPED, mine: history.current.lessons.map((l) => l.source), catalog: LESSON_CATALOG, tests: TEST_SPECS, prize: PLAN_PRIZE, pieces },
      edit: (change, then) => {
        const next = editPlan(history.current, at.id, change);
        go(typeof then === 'function' ? then() : then ?? {});
        keep(next);
      },
      choose: (next) => { go(next); draw(); },
      rename: (name) => keep(namePlan(history.current, at.id, name)),
      leave: () => { plan = null; draw(); void readStudents(); },
      openLesson,
    };
    page.replaceChildren(drawPlanDesk(props));
    sheet = () => planSheet(board, props.plan.title ?? t('studio.plan.board'), (id) => boxName(board, id, props.parts), drawPlanDesk({ ...props, state: newPlanState() }).querySelector('.board'));
    back();
    const now = page.querySelector('.boardWrap'), parts = page.querySelector('.parts');
    if (now) { now.scrollLeft = seen.left; now.scrollTop = seen.top; }
    if (parts) parts.scrollTop = seen.parts;
    const chosen = page.querySelector<SVGElement>('.board .on');
    chosen?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (onBoard) chosen?.focus({ preventScroll: true });
  }

  /** The versions of the lesson open, for its bar and tools (rule 4). */
  function versionDesk(master: LessonSource): VersionDesk {
    const all = versionsOf(history.current, master.id), version = versionIn(history.current), seenAs = open?.seenAs ?? null;
    /** Another layer: the same step where it has one, nothing chosen on it. */
    const go = (to: { version?: string | null; seenAs?: string | null }) => { if (open) open = { ...open, seenAs: null, ...to, refused: null, desk: { step: open.desk.step, chosen: null, flow: open.desk.flow ?? false } }; };
    const change = (make: (studio: Studio, id: string) => Studio) => { if (version) keep(make(history.current, version.id)); };
    return {
      all, players, open: version, base: version && baseOf(history.current, version), view: version && seenAs === null ? versionView(writtenOn(history.current, version) ?? master, version) : null, seenAs, readOnly: seenAs !== null,
      stale: new Map(all.map((v) => [v.id, staleTexts(writtenOn(history.current, v) ?? master, v)])),
      lacking: new Map(all.flatMap((v) => { const lack = lacksNow(history.current, v); return lack === null ? [] : [[v.id, lack] as const]; })),
      refused: open?.refused ?? null,
      choose: (id) => { go({ version: id }); draw(); },
      seeAs: (player) => { go({ seenAs: player }); draw(); },
      add: () => {
        // on a version open, the new one is built on it
        const next = newVersion(history.current, master.id, version?.id ?? null);
        go({ version: next.variants.at(-1)!.id });
        keep(next);
      },
      remove: () => { const id = version?.id; go({ version: null }); if (id) keep(removeVersion(history.current, id)); },
      rename: (name) => change((s, id) => nameVersion(s, id, name)),
      give: (player, on) => change((s, id) => giveVersion(s, id, player, on)),
      takeMaster: (step, block) => change((s, id) => takeMaster(s, id, step, block)),
      keepWords: (text) => change((s, id) => keepWords(s, id, text.step, text.block)),
    };
  }

  const onStudentPage = () => student !== null && !open && !plan;
  function drawStudent(at: NonNullable<typeof student>): void {
    const back = focused();
    page.replaceChildren(drawStudentPage({
      ...studentsDesk(), student: at.id, form: at.form, said: at.said, busy,
      open: openStudent,
      leave: () => { student = null; draw(); void readStudents(); },
      change: (next) => { Object.assign(at.form, next); at.said = null; draw(); },
      tick: (id, on) => { if (on) at.form.to.add(id); else at.form.to.delete(id); draw(); },
      give: (draft, what) => {
        const to = players.map((p) => p.id).filter((id) => at.form.to.has(id));
        // the next giving starts anew: this student, from today
        void changeStudents(to, (c, player) => giveDraft(c, draft, player), t('studio.students.gave', { what, names: namesOf(to) }), () => { at.form = newGiveForm(at.id, dayString(new Date())); });
      },
      takeBack: (id, assignment, name) => {
        void changeStudents([at.id], (c, player) => {
          const held = assignment && heldNow(c, assignment, player);
          return assignment && !held ? c : takeBackGiven(c, id, held, player);
        }, t('teacher.plans.takenBack', { plan: name }));
      },
      days: (assignment, opens, due, name) => { void changeStudents([at.id], (c, player) => changeDays(c, assignment, player, opens, due), t('studio.students.daysChanged', { what: name })); },
    }));
    back();
  }

  /** What the page open now prints (rule 9): a lesson, or a plan; the start page and a student's page print as they stand. */
  let sheet: (() => HTMLElement) | null = null;
  window.addEventListener('beforeprint', () => { document.querySelector('.printSheet')?.remove(); if (sheet) document.body.append(sheet()); });
  window.addEventListener('afterprint', () => document.querySelector('.printSheet')?.remove());

  function draw(): void {
    drawAfter = pressing;
    if (pressing) return showSaved();
    // the live page has its own Undo and saves nothing
    top.classList.toggle('teaching', live !== null);
    top.replaceChildren(
      h('h1', {}, t('studio.title')),
      h('button', { class: 'ghost', title: t('studio.undo'), 'aria-label': t('studio.undo'), disabled: onStudentPage() ? busy || givings.back.length === 0 : !history.canUndo, onclick: undo }, '↶'),
      h('button', { class: 'ghost', title: t('studio.redo'), 'aria-label': t('studio.redo'), disabled: onStudentPage() ? busy || givings.forward.length === 0 : !history.canRedo, onclick: redo }, '↷'),
      savedSign,
      h('button', { class: 'ghost', title: t('studio.lock'), 'aria-label': t('studio.lock'), onclick: () => { const lock = () => { if (open) leaveLesson(); sessionStorage.removeItem(STUDIO_OPEN); closed(); }; if (live) live.desk.end(lock); else lock(); } }, '🔒'),
    );
    showSaved();
    sheet = null;
    // the live page draws itself
    if (live) return;
    const held = open && studioLesson(history.current, open.id);
    if (open && held) {
      const versions = versionDesk(held.source), shown = shownIn(history.current) ?? held.source;
      const { desk, seenAs } = open;
      const at = Math.min(desk.step, shown.steps.length - 1);
      const back = focused();
      // what the player looked at as gets: their version, or the master
      const playedVersion = seenAs === null ? versions.open?.id : versions.all.find((v) => v.players?.includes(seenAs) && !versions.lacking.has(v.id))?.id;
      const name = ownLessonName(history.current.lessons.map((l) => l.source), held.source.id);
      const deskAt = (state: DeskState): HTMLElement => drawDesk(shown, state,
        (change, then) => editOpen(change, then ?? {}),
        (next) => { if (open) { open.desk = { ...open.desk, note: null, upTo: null, option: 0, line: null, fresh: false, refused: null, root: null, ...next }; open.refused = null; } draw(); },
        leaveLesson, name,
        // Play this step: the game in a new tab, at this step of the lesson as kept (the tab takes this one's gate mark)
        (step) => { markStudioOpen(sessionStorage, Date.now()); window.open(previewAddress(held.source.id, step, lang, playedVersion ?? null), '_blank'); }, { exercises: EXERCISES, catalog: LESSON_CATALOG, playing: { on: piano.on, trouble: piano.trouble, toggle: togglePiano }, versions, teach: (step) => teach(held.source.id, step, playedVersion ?? null), picture });
      const picture = (step: number) => deskAt({ step, chosen: null }).querySelector('.stage');
      const flowSeen = page.querySelector('.flowWrap')?.scrollLeft ?? 0, onFlow = document.activeElement?.closest('.flow') != null;
      page.replaceChildren(deskAt({ ...desk, step: at }));
      sheet = () => lessonSheet(shown, name, picture);
      // the step's card is brought into its row, the page itself staying where it is
      const cards = page.querySelector<HTMLElement>('.stepCards'), card = page.querySelector<HTMLElement>('.stepCard.on');
      if (cards && card) cards.scrollLeft = card.offsetLeft - cards.offsetLeft - (cards.clientWidth - card.offsetWidth) / 2;
      back();
      // the flow stays where it was, the step chosen kept in sight and in focus, so the arrows go on from it
      const flow = page.querySelector('.flowWrap'), box = page.querySelector<SVGElement>('.flow .box.on');
      if (flow) flow.scrollLeft = flowSeen;
      box?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (onFlow) box?.focus({ preventScroll: true });
      return;
    }
    open = null;
    const board = plan && studioPlan(history.current, plan.id);
    if (plan && board) return drawPlan(plan, board);
    plan = null;
    if (student) return drawStudent(student);
    const pickAgain = picked();
    page.replaceChildren(...drawStartPage({ students: drawStudents(studentsDesk(), openStudent), studio: history.current, shipped: SHIPPED, catalog: LESSON_CATALOG, added, removed, undo, look, edit: (change) => { const next = change(history.current); keep(next); return next; }, open: openLesson, plans: [...OFFERED_PLANS.values()].map((p) => ({ plan: p, name: t(`plan.${p.id}` as StringKey) })), openPlan }));
    pickAgain();
    if (added) page.querySelector('.row.new')?.scrollIntoView({ block: 'nearest' });
  }
  keepStart();
  if (players.length > 0) wantPieces();
  void readStudents();
}

void start();
