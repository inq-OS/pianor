/**
 * The teacher's lesson studio (ft_1_43, d328): a plain page of the game in the register's colours, opened from the teacher's
 * register behind the teacher's gate (`gate.ts`). Its first screen (rule 1) holds the teacher's own lessons and the shipped
 * lessons to copy; every change is kept in the studio document as it is made (rule 8) and can be undone. The lessons desk
 * comes next (ft_1_43 slice 1). The rules are in `src/core/studio/`; this file only draws and keeps.
 */
import './page.css';
import halfStep from '../../content/lessons/half-step.json';
import majorScale from '../../content/lessons/major-scale.json';
import wholeStep from '../../content/lessons/whole-step.json';
import { topicNameKey } from '../core/lessons/catalog';
import { lessonSourceSchema } from '../core/lessons/source';
import catalogJson from '../../content/lessons/catalog.json';
import { loadCatalog } from '../core/lessons/catalog';
import type { LessonSource } from '../core/lessons/source';
import { copyShippedLesson, draftLesson, newLesson, saveDrafts, saveLesson, studioLesson, type Studio } from '../core/studio/studio';
import { drawDesk, type DeskState } from './desk';
import { readStudio, writeStudio } from '../core/studio/studioStore';
import { setLanguage } from '../core/text/language';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { loadStaffFont } from '../game/ui/staff/staffFont';
import { chooseStore } from '../profileSetup';
import { STUDIO_OPEN, markStudioOpen, studioOpen } from './gate';
import { previewAddress } from './preview';
import { History, STEP_SYMBOL, myRows, shippedRows, type LessonRow } from './view';

const TOPICS = loadCatalog(catalogJson).areas.flatMap((a) => a.topics.map((topic) => topic.id));
const SHIPPED = [halfStep, wholeStep, majorScale].map((json) => lessonSourceSchema.parse(json));
const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'en' ? 'en' : 'et';
setLanguage(lang);
document.documentElement.lang = lang;
document.title = t('studio.title');

type Child = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | boolean | undefined | ((e: Event) => void)> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2), value);
    else if (name === 'class') node.className = String(value);
    else if (value !== undefined && value !== false && typeof value !== 'function') node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children) if (child !== null && child !== false) node.append(child);
  return node;
}

const page = document.getElementById('page')!;
const topicName = (topic: string) => {
  const key = topicNameKey(topic);
  return isStringKey(key) ? t(key) : topic;
};
const stepChips = (row: LessonRow) => h('span', { class: 'steps' }, ...row.steps.map((kind) => h('span', { class: 'chip', title: t(`studio.step.${kind}` as StringKey) }, STEP_SYMBOL[kind], ' ', t(`studio.step.${kind}` as StringKey))));

function closed(): void {
  document.body.replaceChildren(h('main', { id: 'page' }, h('div', { class: 'card' }, h('h2', {}, t('studio.title')), h('p', {}, t('studio.closed')))));
}

async function start(): Promise<void> {
  if (!studioOpen(sessionStorage, Date.now())) return closed();
  await loadStaffFont();
  const { store } = await chooseStore();
  const read = await readStudio(store);
  if (!read.ok) {
    page.replaceChildren(h('p', { class: 'trouble', role: 'alert' }, t('studio.damaged', { reason: read.errors.join('; ') })));
    return;
  }
  // a lesson left open when the tab was closed gets its next version now (core_17 rule 5), before anything is shown
  const started = saveDrafts(read.studio);
  const history = new History(started);
  /** The lesson the last edit added, tinted so the teacher sees where it went. */
  let added: string | null = null;
  /** The lesson open on the desk, the step and block chosen there, and the lesson as it was when it was opened. */
  let open: { id: string; desk: DeskState; opened: LessonSource } | null = null;
  let saving: Promise<void> = Promise.resolve();
  /** Edits not yet in the store: "Saved" shows only when none is left (rule 8: nothing shown as saved is lost on a closed tab). */
  let pending = 0;
  let failed = false;
  const savedSign = h('span', { class: 'saved', 'data-saved': 'yes' });
  const showSaved = () => {
    savedSign.dataset['saved'] = failed ? 'failed' : pending === 0 ? 'yes' : 'no';
    savedSign.replaceChildren(failed ? '✗ ' : pending === 0 ? '✓ ' : '… ', failed ? t('studio.notSaved') : pending === 0 ? t('studio.saved') : t('studio.saving'));
  };

  /** Every edit: kept at once, the gate's window renewed, the page drawn again; a tab whose window ran out closes instead. */
  const keep = (next: Studio | null) => {
    if (!studioOpen(sessionStorage, Date.now())) return closed();
    const before = new Set(history.current.lessons.map((l) => l.source.id));
    if (next) history.edit(next);
    added = history.current.lessons.find((l) => !before.has(l.source.id))?.source.id ?? null;
    markStudioOpen(sessionStorage, Date.now());
    const value = history.current;
    pending++;
    saving = saving.then(() => writeStudio(store, value)).then(() => { failed = false; }).catch(() => { failed = true; }).finally(() => { pending--; showSaved(); });
    draw();
  };
  const openLesson = (id: string) => {
    const held = studioLesson(history.current, id);
    if (!held) return;
    open = { id, desk: { step: 0, chosen: null }, opened: held.source };
    draw();
  };
  /** Leaving the desk makes the lesson's next version when it changed (core_17 rule 5); a draft keeps it till then. */
  const leaveLesson = () => {
    const held = open && studioLesson(history.current, open.id);
    const changed = held && open && JSON.stringify(held.source) !== JSON.stringify(open.opened);
    const at = open;
    open = null;
    if (held && (changed || held.draft) && at) keep(saveLesson(history.current, held.source)); else draw();
  };
  // the start's own version is kept as an edit is, so Saved shows only once it is in the store
  const keepStart = () => { if (started !== read.studio) keep(null); else draw(); };
  const undo = () => { history.undo(); keep(null); };
  const redo = () => { history.redo(); keep(null); };

  const top = h('header', { class: 'top' });
  document.body.prepend(top);
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
  });

  function draw(): void {
    top.replaceChildren(
      h('h1', {}, t('studio.title')),
      h('button', { class: 'ghost', title: t('studio.undo'), 'aria-label': t('studio.undo'), disabled: !history.canUndo, onclick: undo }, '↶'),
      h('button', { class: 'ghost', title: t('studio.redo'), 'aria-label': t('studio.redo'), disabled: !history.canRedo, onclick: redo }, '↷'),
      savedSign,
      h('button', { class: 'ghost', title: t('studio.lock'), 'aria-label': t('studio.lock'), onclick: () => { if (open) leaveLesson(); sessionStorage.removeItem(STUDIO_OPEN); closed(); } }, '🔒'),
    );
    showSaved();
    const held = open && studioLesson(history.current, open.id);
    if (open && held) {
      const desk = open.desk;
      const at = Math.min(desk.step, held.source.steps.length - 1);
      page.replaceChildren(drawDesk(h, held.source, { ...desk, step: at },
        (next, then) => { if (open) open.desk = { ...open.desk, ...then }; keep(draftLesson(history.current, next)); },
        (next) => { if (open) open.desk = { ...open.desk, ...next }; draw(); },
        leaveLesson, topicName(held.source.topic),
        // Play this step: the game in a new tab, at this step of the lesson as kept (the tab takes this one's gate mark)
        (step) => { markStudioOpen(sessionStorage, Date.now()); window.open(previewAddress(held.source.id, step, lang), '_blank'); }));
      return;
    }
    open = null;
    const mine = myRows(history.current);
    page.replaceChildren(
      h('section', { class: 'card', 'data-part': 'mine' },
        h('h2', {}, '✎ ', t('studio.mine')),
        h('div', { class: 'row newLesson' },
          h('select', { 'aria-label': t('studio.topic'), id: 'topic' }, ...TOPICS.map((id) => h('option', { value: id }, `${id} ${topicName(id)}`))),
          h('button', { class: 'primary', onclick: () => {
            const topic = (document.getElementById('topic') as HTMLSelectElement).value;
            const next = newLesson(history.current, topic);
            keep(next);
            openLesson(next.lessons[next.lessons.length - 1]!.source.id);
          } }, '✎ ', t('studio.newLesson'))),
        ...(mine.length === 0
          ? [h('p', { class: 'note' }, t('studio.none'))]
          : mine.map((row) => h('div', { class: row.id === added ? 'row new' : 'row', 'data-lesson': row.id },
            h('span', { class: 'name' }, topicName(row.topic)),
            h('span', { class: 'note' }, row.from ? t('studio.copyOf', { name: topicName(SHIPPED.find((s) => s.id === row.from!.lesson)?.topic ?? row.from.lesson), version: row.from.version }) : t('studio.version', { version: row.version })),
            stepChips(row),
            h('button', { onclick: () => openLesson(row.id) }, '✎ ', t('studio.open')))))),
      h('section', { class: 'card', 'data-part': 'shipped' },
        h('h2', {}, '♪ ', t('studio.shipped')),
        ...shippedRows(history.current, SHIPPED).map((row) => h('div', { class: 'row', 'data-shipped': row.id },
          h('span', { class: 'name' }, topicName(row.topic)),
          stepChips(row),
          h('button', { onclick: () => keep(copyShippedLesson(history.current, SHIPPED.find((s) => s.id === row.id)!, (key) => (isStringKey(key) ? t(key) : key))) }, '⧉ ', t('studio.copy'))))),
    );
  }
  keepStart();
}

void start();
