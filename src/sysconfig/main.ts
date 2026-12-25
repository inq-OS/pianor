/**
 * The System config page (`system.html`, ft_1_63, d368): every number the game's rules are tuned by, and the ones a grown-up
 * may change on this computer without a new build. Reached from the admin menu, never from a player's screens. Plain and
 * sharp (d338), English only like the timing lab. `?device=virtual` runs it against the simulated EZ-220.
 *
 * - Values you can change (rule 2): the tunables in closed groups with a filter, each with the code's value, its bounds and its note. A change is shown as old to
 *   new before Save writes it (d286); the game takes it when it next starts (Back to the game reloads it).
 * - Players' touch (rule 3, core_23): a player's softest and loudest press on the attached keyboard, measured here and
 *   kept per keyboard model.
 * - Every parameter (rule 1): the sweep of the code, read-only, filtered by a word.
 */
import type { KeyValueStore } from '../core/progression';
import { peekPlayers } from '../core/progression/repository';
import { learnProgressSchema } from '../core/learn/progress';
import { notesSpread } from '../core/learn/pulse';
import { type ParameterRow } from '../core/system/parameters';
import { configChanges, systemConfigReadable, SYSTEM_CONFIG_KEY, EMPTY_SYSTEM_CONFIG, exportSystemConfig, importSystemConfig, playerRange, withPlayerRange, withValue, type SystemConfig } from '../core/system/systemConfig';
import { brokenOrders, checkValue, currentValue, defaultValue, tunableById, TUNABLE_GROUPS, TUNABLES, type Tunable } from '../core/system/tunables';
import { KEYBOARD_MODELS, loudnessOf, measureTouch, NOTHING_SEEN, seeVelocity, TOUCH_MEASURE_RULES, type KeyboardModel, type VelocitySeen } from '../core/velocity/velocity';
import { DISK_COPY_FAILED_KEY, DISK_COPY_SEEN_KEY } from '../io/admin/diskCopyWatch';
import { createSystemConfigStore, postConfigBackup, type ConfigBackup, type SystemConfigStore } from '../io/admin/systemConfigStore';
import { browserConfigChannel, TrialKeeper } from '../io/admin/trialKeeper';
import { TRIAL_RULES, type Trial } from '../core/system/trial';
import { showTrialPrompt } from '../trialPrompt';
import { touchPicture, type Picture, type PictureRect } from '../core/system/touchPicture';
import type { TouchRules } from '../core/trainer/touch';
import { PLAYBACK_VELOCITY } from '../core/chart/playback';
import { KNOWN_KEYBOARD_NAME } from '../io/midi/keyboardProfiles';
import { WebMidiKeyboard } from '../io/midi/WebMidiKeyboard';
import { VirtualEz220 } from '../io/mock/VirtualEz220';
import { chooseSaveStore } from '../io/storage/chooseSaveStore';
import { openIndexedDbStore } from '../io/storage/IndexedDbStore';
import { LocalStorageStore } from '../io/storage/LocalStorageStore';
import type { DelayRun } from '../core/timing/delays';
import { measuredDelay, type MeasuredDelay } from '../core/timing/measuredDelay';
import { NO_PIANOS, parsePianoSetups, PIANO_SETUPS_KEY, pianoKey, type PianoSetups } from '../core/piano/pianoSetup';
import { createTimingStore } from '../io/debug/timingStore';
import { sweepParameters } from './sweep';

const params = new URLSearchParams(location.search);
const device = params.get('device') === 'virtual' ? new VirtualEz220() : null;

// ---------------------------------------------------------------------------------------------------------------- DOM

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
const button = (label: string, onClick: () => void, quiet = false) => el('button', { type: 'button', className: quiet ? 'quiet' : '', onclick: onClick }, label);
const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10000) / 10000));

// ---------------------------------------------------------------------------------------------------------------- state

let store: SystemConfigStore | null = null;
let keeper: TrialKeeper | null = null;
/** The record as saved. */
let saved: SystemConfig = EMPTY_SYSTEM_CONFIG;
/** The values being tried (rule 9), or null. */
let trial: Trial | null = null;
/** The record in force: the trial's, else the saved one. */
const inForce = (): SystemConfig => trial?.config ?? saved;
/** Values typed but not tried yet, by tunable id: a number, or null for back to the code's value. */
const pending = new Map<string, number | null>();
/** What was typed and not taken, by tunable id: it stays in its field, with why, until it is typed right or forgotten. */
const notTaken = new Map<string, { text: string; why: string }>();
let players: { id: string; name: string; learning: unknown }[] = [];
let keyboard: WebMidiKeyboard | null = null;
let midiProblem = '';
let status = 'Opening…';

const root = document.getElementById('system')!;
const statusLine = el('p', { className: 'status' });
const diskLine = el('p', { className: 'bad', id: 'disk-failed' });
const valuesSection = el('section');
const touchSection = el('section');
const allSection = el('section');
const backupSection = el('section');
/** The running trial, on top at every scroll position. */
const trialBar = el('div', { style: 'position:sticky;top:0;z-index:5;background:#fff7d6;border:1px solid #e0c96a;border-radius:6px;padding:4px 12px;margin:6px 0' });
root.append(
  el('header', {}, el('h1', {}, 'System config'), el('a', { href: './' }, 'Open the game here')),
  el('p', { className: 'hint' }, `Every number the game's rules are tuned by. A change is tried live in the running game (in another tab too) for ${TRIAL_RULES.minutes} minutes; then the game asks to save it, try longer or revert, and reverts by itself after ${TRIAL_RULES.answerSeconds} seconds with no answer. Saved values are kept on this computer.`),
  statusLine, diskLine, trialBar, valuesSection, touchSection, backupSection, allSection,
);

function setStatus(text: string): void {
  status = text;
  renderStatus();
}

function keyboardModel(): KeyboardModel {
  return keyboard?.profile().id ?? 'unknown';
}

function renderStatus(): void {
  const midi = keyboard ? `${keyboard.getStatus().name ?? 'no keyboard'} (${keyboardModel()})` : midiProblem || 'MIDI not open';
  statusLine.textContent = `${status} · keyboard: ${midi}`;
}

// ---------------------------------------------------------------------------------------------------------------- changed values

/** The value a tunable shows: typed, else saved, else the code's. */
function shownValue(tunable: Tunable): number {
  if (pending.has(tunable.id)) return pending.get(tunable.id) ?? defaultValue(tunable);
  return inForce().values[tunable.id] ?? defaultValue(tunable);
}

/** The groups held open or shut by hand; the others are open while they hold a changed value. */
const groupOpen = new Map<string, boolean>();
/** What the values are narrowed to: a word, and only those that differ from the code. */
const valueFilter = el('input', { type: 'search', id: 'value-filter', size: 44, placeholder: 'Filter: a name, feature or word' });
const onlyChanged = el('input', { type: 'checkbox', id: 'only-changed' });
valueFilter.oninput = () => renderValues();
onlyChanged.onchange = () => renderValues();

const isChanged = (tunable: Tunable): boolean => shownValue(tunable) !== defaultValue(tunable);

function groupBlock(group: Tunable['group']): HTMLElement | string {
  const word = valueFilter.value.trim().toLowerCase();
  const words = word.split(/\s+/);
  const all = TUNABLES.filter((t) => t.group === group);
  const shown = all.filter((t) => (!onlyChanged.checked || isChanged(t)) && words.every((w) => `${t.id} ${t.source} ${t.feature} ${t.note}`.toLowerCase().includes(w)));
  const narrowed = word !== '' || onlyChanged.checked;
  if (narrowed && shown.length === 0) return '';
  const changed = all.filter(isChanged).length;
  const open = narrowed || (groupOpen.get(group) ?? changed > 0);
  const summary = el('summary', {}, `${group} (${narrowed ? `${shown.length} of ${all.length}` : all.length}${changed > 0 ? `, ${changed} changed` : ''})`);
  // the click, not the toggle event: that one also comes when the page draws a group open
  summary.onclick = () => {
    if (!narrowed) groupOpen.set(group, !block.open);
  };
  const block = el('details', { open }, summary, tunableTable(shown), group === 'playback' ? touchSvg() : '');
  block.dataset['group'] = group;
  return block;
}

/** Draws again what `draw` replaces and keeps the field the keyboard is in, so Tab goes from value to value. */
function keepingFocus(draw: () => void): void {
  const at = document.activeElement;
  const id = at instanceof HTMLInputElement ? at.dataset['tunable'] : undefined;
  draw();
  if (at === valueFilter) valueFilter.focus();
  else if (at === onlyChanged) onlyChanged.focus();
  else if (id !== undefined) {
    const field = valuesSection.querySelector<HTMLInputElement>(`input[data-tunable="${id}"]`);
    field?.focus();
    // as Tab leaves it: typing replaces the value
    field?.select();
  }
}

const typedChanges = () => [...pending].filter(([id, value]) => (value ?? undefined) !== inForce().values[id]);
/** The orders the values shown break: the rules refuse such values as a whole, so they are never tried. */
const brokenNow = () => brokenOrders(Object.fromEntries(TUNABLES.map((t) => [t.id, shownValue(t)])));
const mayTry = (): boolean => typedChanges().length > 0 && notTaken.size === 0 && brokenNow().length === 0;

let pointerDown = false;
let redrawDue = false;
/**
 * Draws the values again once the Tab or the press that ended the typing has done its work: a field changes while the
 * pointer is still going down on a button, and a button replaced before the pointer comes up never hears its click.
 */
function redrawAfterInput(): void {
  if (pointerDown) redrawDue = true;
  else setTimeout(renderValues);
}
document.addEventListener('pointerdown', () => {
  pointerDown = true;
}, true);
for (const end of ['pointerup', 'pointercancel'] as const) {
  document.addEventListener(end, () => {
    pointerDown = false;
    if (redrawDue) setTimeout(renderValues);
    redrawDue = false;
  }, true);
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
  // the field's own change comes first
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
  void tryTyped();
});

function renderValues(): void {
  keepingFocus(drawValues);
}

function drawValues(): void {
  const base = inForce();
  const changes = typedChanges();
  const refused = Object.keys(base.values).filter((id) => !TUNABLES.some((t) => t.id === id));
  const broken = brokenNow();
  const groups = TUNABLE_GROUPS.map(groupBlock);
  valuesSection.replaceChildren(
    el('h2', {}, `Values you can change (${TUNABLES.length}, ${TUNABLES.filter(isChanged).length} changed)`),
    el('p', { className: 'hint' }, 'Yellow: differs from the code. Type values, check the list at the bottom, then Try (Ctrl+Enter): they go live at once and are saved only when you say so.'),
    el('div', { className: 'row' }, valueFilter, ' ', el('label', {}, onlyChanged, ' only changed')),
    ...groups,
    groups.every((g) => g === '') ? el('p', { className: 'hint' }, 'No value matches.') : '',
    el('div', { className: 'to-try' },
      el('div', { className: 'row' },
        el('b', {}, changes.length === 0 ? 'Nothing typed. ' : `${changes.length} to try `),
        Object.assign(button('Try', () => void tryTyped()), { disabled: !mayTry(), title: 'Ctrl+Enter', id: 'try' }),
        button('Forget typed', () => {
          pending.clear();
          notTaken.clear();
          renderValues();
        }, true),
        button('All back to the code', () => {
          for (const tunable of TUNABLES) if (base.values[tunable.id] !== undefined) pending.set(tunable.id, null);
          renderValues();
        }, true)),
      ...broken.map((order) => el('p', { className: 'bad' }, `Not in order, so not taken: ${order.map((id) => `${id} (${num(shownValue(tunableById(id)!))})`).join(' must be under ')}`)),
      changes.length === 0 ? '' : el('div', { className: 'changes' }, el('table', { id: 'to-try' }, ...changes.map(([id, value]) => {
        const tunable = TUNABLES.find((t) => t.id === id)!;
        const from = base.values[id] ?? defaultValue(tunable);
        return el('tr', {}, el('td', {}, id), el('td', { className: 'num' }, num(from)), el('td', {}, '→'), el('td', { className: 'num' }, value === null ? `${num(defaultValue(tunable))} (code)` : num(value)), el('td', {}, tunable.unit));
      })))),
    refused.length > 0 ? el('p', { className: 'bad' }, `Values the game no longer knows (ignored): ${refused.join(', ')}`) : '',
  );
}

const FILLS: Record<PictureRect['fill'], string> = {
  staccatissimo: '#7b3fa0', staccato: '#c0392b', portato: '#e08a1e', tenuto: '#1f9d55', legato: '#2b6cff', note: '#5b5b70', accent: '#1b1b2f', gap: '#ecece6', axis: '#5b5b70',
};

/**
 * The articulations as the values shown in the touch and playback groups would make them (typed ones too), redrawn with every
 * change; under the playback group, the last of the two.
 */
function touchSvg(): SVGSVGElement {
  const shown = (group: 'touch' | 'playback') => Object.fromEntries(TUNABLES.filter((t) => t.group === group).map((t) => [t.key, shownValue(t)]));
  const marks = shown('playback') as { staccatissimoShare: number; staccatoShare: number; portatoShare: number; accentVelocity: number; marcatoVelocity: number };
  return drawPicture(touchPicture(shown('touch') as unknown as TouchRules, { velocity: PLAYBACK_VELOCITY, ...marks }));
}

function drawPicture(picture: Picture): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(picture.width));
  svg.setAttribute('height', String(picture.height));
  svg.setAttribute('viewBox', `0 0 ${picture.width} ${picture.height}`);
  svg.id = 'touch-picture';
  for (const r of picture.rects) {
    const rect = document.createElementNS(NS, 'rect');
    for (const [k, v] of Object.entries({ x: r.x, y: r.y, width: r.w, height: r.h })) rect.setAttribute(k, String(v));
    rect.setAttribute('fill', FILLS[r.fill]);
    svg.appendChild(rect);
  }
  for (const t of picture.texts) {
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', String(t.x));
    text.setAttribute('y', String(t.y));
    text.setAttribute('font-size', '12');
    text.setAttribute('font-family', 'system-ui, sans-serif');
    if (t.end) text.setAttribute('text-anchor', 'end');
    text.textContent = t.text;
    svg.appendChild(text);
  }
  return svg;
}

/** The running trial: what it changes against the saved record, when the game asks, and the three answers. */
function renderTrial(): void {
  trialBar.style.display = trial ? '' : 'none';
  trialBar.replaceChildren(trialBlock());
}

function trialBlock(): HTMLElement | string {
  if (!trial) return '';
  const changes = configChanges(saved, trial.config);
  return el('div', { id: 'trial', className: 'row' },
    el('p', { className: 'value' }, `Trying ${changes.length} change${changes.length === 1 ? '' : 's'} live; the game asks at ${new Date(trial.until).toLocaleTimeString()}.`),
    button('Save them', () => void keeper?.answer('save')),
    button('Revert', () => void keeper?.answer('revert').then(() => setStatus('Reverted to the saved values')), true),
    button(`${TRIAL_RULES.minutes} more minutes`, () => void keeper?.answer('more'), true),
    changes.length > 0 ? el('div', { className: 'changes' }, el('table', {}, ...changes.map((c) => el('tr', {}, el('td', {}, c.what), el('td', { className: 'num' }, c.from), el('td', {}, '→'), el('td', { className: 'num' }, c.to))))) : '');
}

function tunableTable(tunables: Tunable[]): HTMLTableElement {
  return el('table', {},
    el('tr', {}, ...['Name', 'Value', 'Unit', 'Code', 'Bounds', '', 'What it does', 'Context (read-only)'].map((h) => el('th', {}, h))),
    ...tunables.map((tunable, i) => {
      const first = i === 0 || tunables[i - 1]!.holder !== tunable.holder;
      const value = shownValue(tunable);
      const input = el('input', { type: 'number', min: String(tunable.min), max: String(tunable.max), step: String(tunable.step), value: notTaken.get(tunable.id)?.text ?? num(value) });
      input.dataset['tunable'] = tunable.id;
      // Try can take the press that ends the typing
      input.oninput = () => valuesSection.querySelector<HTMLButtonElement>('#try')!.disabled = false;
      input.onchange = () => {
        const typed = Number(input.value);
        if (input.value.trim() === '' || checkValue(tunable, typed) !== null) {
          const why = input.value.trim() === '' ? 'Not taken: empty' : `Not taken: outside ${num(tunable.min)} to ${num(tunable.max)}`;
          notTaken.set(tunable.id, { text: input.value, why });
          pending.delete(tunable.id);
          setStatus(`${tunable.id}: ${why}`);
          redrawAfterInput();
          return;
        }
        notTaken.delete(tunable.id);
        pending.set(tunable.id, typed === defaultValue(tunable) ? null : typed);
        redrawAfterInput();
      };
      const delay = measuredDelay(tunable, delayRuns);
      const bad = notTaken.get(tunable.id);
      const row = el('tr', { className: bad ? 'refused' : value !== defaultValue(tunable) ? 'changed' : '' },
        el('td', { title: tunable.source }, tunable.id),
        el('td', {}, input),
        el('td', {}, tunable.unit),
        el('td', { className: 'num' }, num(defaultValue(tunable))),
        el('td', { className: 'num', style: 'white-space:nowrap' }, `${num(tunable.min)} … ${num(tunable.max)}`),
        el('td', {},
          delay?.fits && delay.ms !== value && !tapTested(tunable.id) ? button(`Try ${delay.ms} ms`, () => void tryDelay(tunable, delay)) : '',
          value !== defaultValue(tunable) ? button('Code', () => {
            notTaken.delete(tunable.id);
            pending.set(tunable.id, null);
            renderValues();
          }, true) : ''),
        el('td', { className: 'note' }, bad ? el('b', { className: 'bad' }, `${bad.why}. `) : '', `${tunable.note} (${tunable.feature})`),
        // the context belongs to the rules object: once, beside its first field
        first ? el('td', { className: 'note', rowSpan: tunables.filter((t) => t.holder === tunable.holder).length }, ...contextOf(tunable).flatMap((line, i) => (i === 0 ? [line] : [el('br'), line]))) : '');
      return row;
    }));
}

/** The timing lab's results on this computer, for the delay's context. */
let delayRuns: DelayRun[] = [];

/** The pianos set up on this computer (ft_1_89). */
let pianos: PianoSetups = NO_PIANOS;

/** The delay the attached piano's tap test found: it goes before the values here (`keysLateMs`). */
function ownDelay(): PianoSetups['pianos'][string]['delay'] {
  const port = keyboard?.port();
  return (port && pianos.pianos[pianoKey(port)]?.delay) ?? null;
}

/** Whether that tap test stands in for this delay. */
const tapTested = (id: string): boolean => ownDelay()?.click === (id === 'input.midi.lateMs' ? 'computer' : id === 'input.midi.keyboardClickLateMs' ? 'piano' : null);

/** The timing lab's delay tried live with one press (rule 11); what is typed elsewhere stays typed. */
async function tryDelay(tunable: Tunable, delay: MeasuredDelay): Promise<void> {
  const from = inForce().values[tunable.id] ?? defaultValue(tunable);
  pending.delete(tunable.id);
  notTaken.delete(tunable.id);
  await tryConfig(withValue(inForce(), tunable.id, delay.ms === defaultValue(tunable) ? null : delay.ms), `Trying ${tunable.id} ${num(from)} → ${delay.ms} ms live; nothing saved yet`);
}

/** What a tunable is shown with: its related constants as they are now, and what was measured. */
function contextOf(tunable: Tunable): string[] {
  if (rows.length === 0) rows = sweepParameters();
  const lines = tunable.context.map((name) => {
    const row = rows.find((r) => r.name === name);
    return row ? `${name} = ${row.value}` : name;
  });
  if (tunable.measured === 'delay' || tunable.measured === 'keyboardDelay') {
    const own = tunable.measured === 'delay' ? 'input.midi.lateMs' : 'input.midi.keyboardClickLateMs';
    const delay = measuredDelay(tunableById(own)!, delayRuns);
    lines.unshift(delay ? `timing lab: ${delay.ms} ms (${delay.from})${delay.fits ? '' : ', out of bounds: measure again'}` : 'timing lab: no result on this computer');
    if (tapTested(own)) lines.unshift(`${own} is not used now: the attached piano's own tap test counts (${ownDelay()!.lateMs} ms)`);
  }
  if (tunable.measured === 'notesSpread') {
    // each player's own evenness in Notes, which the Pulse bands are set against (ft_1_64)
    const spreads = players.flatMap((player) => {
      const learning = typeof player.learning === 'object' && player.learning !== null ? Object.values(player.learning) : [];
      const spread = notesSpread(learning.flatMap((p) => {
        const read = learnProgressSchema.safeParse(p);
        return read.success ? [read.data] : [];
      }));
      return spread ? [`${player.name}: Notes spread ${spread.percent}% (${spread.runs} runs)`] : [];
    });
    lines.unshift(...(spreads.length > 0 ? spreads : ['no player has a steady Notes run yet']));
  }
  if (tunable.measured === 'velocity') {
    // what the attached keyboard sent, beside its own model's range only
    const own = !tunable.id.startsWith('input.velocity.') || tunable.id.startsWith(`input.velocity.${keyboardModel()}.`);
    lines.unshift(own ? `seen on this page (${keyboardModel()}): ${seen.presses} presses, ${seen.soft ?? '–'} to ${seen.loud ?? '–'}` : 'not the attached keyboard');
  }
  return lines;
}

/** Tries `next` live (rule 9); nothing is saved until the answer. */
async function tryConfig(next: SystemConfig, done: string): Promise<void> {
  if (!keeper) return;
  try {
    await keeper.tryConfig(next);
  } catch {
    setStatus('Not tried: this browser\'s storage refused it');
    return;
  }
  setStatus(done);
}

async function tryTyped(): Promise<void> {
  // the button can be pressed while a value is still being typed: what that value turned out to be decides
  if (!mayTry()) return;
  let next = inForce();
  for (const [id, value] of pending) next = withValue(next, id, value);
  pending.clear();
  await tryConfig(next, `Trying ${Object.keys(next.values).length} changed values live; nothing saved yet`);
}

/** Everything drawn again from the keeper's record and trial. */
function renderEverything(): void {
  renderTrial();
  renderValues();
  renderTouch();
  renderBackup();
  renderAll(true);
}

// ---------------------------------------------------------------------------------------------------------------- players' touch

type Measure = { player: string; end: 'soft' | 'loud'; soft: number[]; loud: number[] } | null;
let measure: Measure = null;
let measured: { player: string; model: KeyboardModel; soft: number; loud: number } | null = null;
let seen: VelocitySeen = NOTHING_SEEN;
let lastVelocity = 0;
let measureNote = '';

function renderTouch(): void {
  const model = keyboardModel();
  const meter = (share: number) => el('span', { className: 'meter', style: `width:${Math.round(share * 200)}px` });
  touchSection.replaceChildren(
    el('h2', {}, 'Players\' touch'),
    el('p', { className: 'hint' }, `How hard each player presses on this keyboard model (${model}). Until measured, loudness runs over the keyboard's own range. Play any key to see its velocity; Measure asks for soft presses, then hard ones.`),
    el('p', {},
      `Last press: velocity ${lastVelocity || '–'} `, meter(lastVelocity ? loudnessOf(lastVelocity, model, null) : 0),
      ` · seen ${seen.presses} presses, ${seen.soft ?? '–'} to ${seen.loud ?? '–'} `,
      button('Clear', () => {
        seen = NOTHING_SEEN;
        renderTouch();
      }, true)),
    players.length === 0 ? el('p', { className: 'hint' }, 'No players on this computer yet.') : el('table', {},
      el('tr', {}, ...['Player', `Range on ${model}`, ''].map((h) => el('th', {}, h))),
      ...players.map((player) => {
        const range = playerRange(inForce(), player.id, model);
        return el('tr', {},
          el('td', {}, player.name),
          el('td', { className: 'num' }, range ? `${range.soft} to ${range.loud}` : 'not measured'),
          el('td', {},
            button('Measure', () => {
              measure = { player: player.id, end: 'soft', soft: [], loud: [] };
              measured = null;
              measureNote = '';
              renderTouch();
            }, true),
            range ? button('Forget', () => void storeTouch(player.id, model, null), true) : ''));
      })),
    measureBlock(model),
  );
}

function measureBlock(model: KeyboardModel): HTMLElement | string {
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id;
  if (measure) {
    const got = measure.end === 'soft' ? measure.soft.length : measure.loud.length;
    return el('div', { className: 'row' },
      el('p', { className: 'value' }, `${name(measure.player)}: press any key ${measure.end === 'soft' ? 'as SOFTLY' : 'as HARD'} as you can, ${got}/${TOUCH_MEASURE_RULES.presses}`),
      button('Stop', () => {
        measure = null;
        renderTouch();
      }, true));
  }
  if (measured) {
    const result = measured;
    return el('div', { className: 'row' },
      el('p', {}, `${name(result.player)} on ${model}: ${result.soft} to ${result.loud} (now ${playerRange(inForce(), result.player, model) ? `${playerRange(inForce(), result.player, model)!.soft} to ${playerRange(inForce(), result.player, model)!.loud}` : 'not measured'})`),
      button('Try it', () => void storeTouch(result.player, result.model, { soft: result.soft, loud: result.loud })),
      button('Discard', () => {
        measured = null;
        renderTouch();
      }, true));
  }
  return measureNote ? el('p', { className: 'bad' }, measureNote) : '';
}

function onPress(velocity: number): void {
  lastVelocity = velocity;
  seen = seeVelocity(seen, velocity);
  if (measure) {
    const list = measure.end === 'soft' ? measure.soft : measure.loud;
    list.push(velocity);
    if (list.length >= TOUCH_MEASURE_RULES.presses) {
      if (measure.end === 'soft') measure.end = 'loud';
      else {
        const result = measureTouch(measure.soft, measure.loud);
        if (result.ok) measured = { player: measure.player, model: keyboardModel(), ...result.range };
        else measureNote = result.reason === 'too-few' ? 'Too few presses: measure again.' : `Soft and hard lie less than ${TOUCH_MEASURE_RULES.minSpread} apart: is the keyboard's Touch switched off?`;
        measure = null;
      }
    }
  }
  renderTouch();
  // the velocities seen stand beside the keyboard ranges: redrawn unless a value is being typed
  if (!(document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'number')) renderValues();
}

async function storeTouch(player: string, model: KeyboardModel, range: { soft: number; loud: number } | null): Promise<void> {
  measured = null;
  await tryConfig(withPlayerRange(inForce(), player, model, range), range ? 'Touch tried live; save it with the other values' : 'Touch forgotten (tried live)');
}

// ---------------------------------------------------------------------------------------------------------------- backup

let backups: ConfigBackup[] = [];
/** A record offered in place of the saved one (from a file or a backup), shown as its changes until taken or discarded. */
let offered: { from: string; config: SystemConfig } | null = null;

function renderBackup(): void {
  const picker = el('input', { type: 'file', accept: '.json,application/json' });
  picker.onchange = () => {
    const file = picker.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      const read = importSystemConfig(text);
      if (!read.ok) {
        setStatus(`Not imported: ${read.error}`);
        return;
      }
      offered = { from: file.name, config: read.config };
      renderBackup();
    });
  };
  const changes = offered ? configChanges(inForce(), offered.config) : [];
  backupSection.replaceChildren(
    el('h2', {}, 'Backup'),
    el('p', { className: 'hint' }, 'Export writes the saved values (not a trial). Every save keeps the record it replaces (the newest 20 here), and the game\'s own server, where it runs, keeps a copy on disk in logs/system-config/. An import or an earlier version is tried first, like a typed value.'),
    el('div', { className: 'row' },
      button('Export to a file', () => {
        const link = el('a', { href: URL.createObjectURL(new Blob([exportSystemConfig(saved)], { type: 'application/json' })), download: 'pianor-system-config.json' });
        link.click();
        URL.revokeObjectURL(link.href);
      }),
      el('label', {}, 'Import a file: ', picker)),
    offered ? el('div', { className: 'row' },
      el('p', { className: 'value' }, `From ${offered.from}: ${changes.length === 0 ? 'the same as saved' : `${changes.length} changes`}`),
      changes.length > 0 ? el('table', {}, ...changes.map((c) => el('tr', {}, el('td', {}, c.what), el('td', { className: 'num' }, c.from), el('td', {}, '→'), el('td', { className: 'num' }, c.to)))) : '',
      changes.length > 0 ? button('Try it', () => {
        const take = offered!.config;
        const from = offered!.from;
        offered = null;
        pending.clear();
        void tryConfig(take, `Trying ${from} live; nothing saved yet`);
      }) : '',
      button('Discard', () => {
        offered = null;
        renderBackup();
      }, true)) : '',
    backups.length === 0 ? el('p', { className: 'hint' }, 'No earlier versions yet.') : el('details', {},
      el('summary', {}, `Earlier versions (${backups.length})`),
      el('table', {},
        el('tr', {}, ...['Replaced', 'Changed values', 'Players measured', ''].map((h) => el('th', {}, h))),
        ...backups.map((b) => el('tr', {},
          el('td', {}, new Date(b.replacedAt).toLocaleString()),
          el('td', { className: 'num' }, String(Object.keys(b.config.values).length)),
          el('td', { className: 'num' }, String(Object.keys(b.config.touch).length)),
          el('td', {}, button('Show', () => {
            offered = { from: `the version replaced ${new Date(b.replacedAt).toLocaleString()}`, config: b.config };
            renderBackup();
          }, true)))))),
  );
}

// ---------------------------------------------------------------------------------------------------------------- every parameter

let rows: ParameterRow[] = [];
let filter = '';

/** Draws the sweep; `again` sweeps the code again first (after a save, so values show as now). */
function renderAll(again = false): void {
  if (again || rows.length === 0) rows = sweepParameters();
  const word = filter.trim().toLowerCase();
  const shown = rows.filter((r) => word === '' || `${r.name} ${r.file} ${r.note} ${r.value}`.toLowerCase().includes(word));
  const areas = [...new Set(shown.map((r) => r.area))];
  const search = el('input', { type: 'search', placeholder: 'Filter: a name, file or word', value: filter });
  search.oninput = () => {
    filter = search.value;
    renderAll();
    allSection.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  };
  allSection.replaceChildren(
    el('h2', {}, `Every parameter (${shown.length} of ${rows.length})`),
    el('p', { className: 'hint' }, 'Found in the code itself: read-only here; the ones marked "above" can be changed there. A change to any other needs a new build.'),
    search,
    ...areas.map((area) => el('details', { open: word !== '' },
      el('summary', {}, `${area} (${shown.filter((r) => r.area === area).length})`),
      el('table', {},
        el('tr', {}, ...['Name', 'Value', 'What it is', 'File'].map((h) => el('th', {}, h))),
        ...shown.filter((r) => r.area === area).map((r) => el('tr', { className: r.tunables.some((t) => currentValue(t) !== defaultValue(t)) ? 'changed' : '' },
          el('td', {}, r.name, r.tunables.length > 0 ? el('span', { className: 'hint' }, ' (above)') : ''),
          el('td', {}, r.value),
          el('td', { className: 'note' }, r.note),
          el('td', { className: 'hint' }, r.file)))))),
  );
}

// ---------------------------------------------------------------------------------------------------------------- start

async function openStore(): Promise<KeyValueStore> {
  let local: KeyValueStore | null;
  try {
    localStorage.setItem('pianor/probe', '1');
    localStorage.removeItem('pianor/probe');
    local = new LocalStorageStore(localStorage);
  } catch {
    local = null;
  }
  return (await chooseSaveStore({ openIdb: () => openIndexedDbStore(indexedDB), local })).store;
}

async function openMidi(): Promise<void> {
  try {
    keyboard = await WebMidiKeyboard.create({ ...(device ? { requestAccess: () => Promise.resolve(device.access) } : {}), preferName: KNOWN_KEYBOARD_NAME });
    keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0) onPress(event.velocity);
    });
    keyboard.onStatus(() => {
      renderStatus();
      renderTouch();
      renderValues();
    });
  } catch (error) {
    midiProblem = error instanceof Error ? error.message : 'MIDI could not be opened';
  }
  renderStatus();
  renderTouch();
  renderValues();
}

/** The game's disk copies fail (`diskCopyWatch`): said here in words, for the grown-up; the game itself shows its sign. */
async function renderDisk(kv: KeyValueStore): Promise<void> {
  const since = await kv.get(DISK_COPY_FAILED_KEY).catch(() => null);
  diskLine.textContent = since === null ? '' : `Since ${new Date(since).toLocaleString()} the game's copies on disk (play logs, saved config) are not written. Is the game's own server still running, and is there room on the disk? The saves in this browser are not touched by it.`;
}

renderValues();
renderTouch();
renderBackup();
renderAll();
void openMidi();
void openStore().then(async (kv) => {
  store = createSystemConfigStore(kv);
  const kept = store;
  keeper = new TrialKeeper({
    store: kept, channel: browserConfigChannel(),
    onChange: (_config, running) => {
      const before = trial;
      saved = keeper?.saved() ?? saved;
      trial = running;
      // a trial that ended without being saved (reverted, by a press or by the clock): its values come back as typed, to try again
      if (before && !running && JSON.stringify(before.config.values) !== JSON.stringify(saved.values)) {
        for (const tunable of TUNABLES) {
          const value = before.config.values[tunable.id];
          if (value !== saved.values[tunable.id]) pending.set(tunable.id, value ?? null);
        }
        setStatus('Reverted to the saved values; the tried ones are back under To try');
      }
      renderEverything();
    },
    onSaved: (config) => {
      // Save says which copies it wrote: this browser's always, the disk file only where the game's own server runs
      void postConfigBackup(exportSystemConfig(config)).then((onDisk) => {
        // a disk copy kept once is what lets the game's lost-save sign cry when the next one fails
        if (onDisk) void kv.set(DISK_COPY_SEEN_KEY, '1').catch(() => undefined);
        setStatus(`Saved; kept in this browser${onDisk ? ' and on disk (logs/system-config/)' : ', not on disk (no game server here)'}`);
      });
      void kept.backups().then((b) => {
        backups = b;
        renderBackup();
      });
    },
    onAsk: (revertAt) => showTrialPrompt(revertAt, { title: 'Keep the new system config values?', revert: 'Revert ({seconds})', more: `${TRIAL_RULES.minutes} more minutes`, save: 'Save them' },
      { font: 'system-ui, sans-serif', back: '#ffffff', ink: '#1b1b2f', accent: '#2b6cff' }, (answer) => void keeper?.answer(answer)),
  });
  players = await peekPlayers(kv);
  delayRuns = await createTimingStore(kv).runs().catch(() => []);
  pianos = parsePianoSetups(await kv.get(PIANO_SETUPS_KEY).catch(() => null));
  backups = await kept.backups();
  // the timing lab and the game write in tabs of their own: read again when this one is looked at
  await renderDisk(kv);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    void renderDisk(kv);
    void createTimingStore(kv).runs().then((runs) => {
      delayRuns = runs;
      renderValues();
    }).catch(() => undefined);
  });
  await keeper.start();
  saved = keeper.saved();
  const unreadable = !systemConfigReadable(await kv.get(SYSTEM_CONFIG_KEY).catch(() => null));
  trial = keeper.trial();
  renderEverything();
  setStatus(unreadable ? 'The stored record could not be read (broken or from another version): started from the code\'s values' : `${Object.keys(saved.values).length} changed values saved${trial ? ', a trial running' : ''}`);
}).catch(() => setStatus('This browser\'s storage could not be opened'));

/** For the end-to-end tests: the simulated keyboard and the page's state. */
(window as unknown as { __system: unknown }).__system = { device, saved: () => saved, trial: () => trial, models: KEYBOARD_MODELS };
