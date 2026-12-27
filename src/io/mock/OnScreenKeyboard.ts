import type { NoteEvent } from '../../core/judge/types';
import { Emitter } from '../emitter';
import { EZ220_HIGH, EZ220_LOW } from '../ez220';
import type { KeyboardInput, KeyboardStatus, KeyLightOutput, Unsubscribe } from '../keyboard';
import { keyboardLayout, midiName } from './keyboardLayout';

/** How much of a key's height its sticker takes, from the foot. */
const STICKER = '24%';
/** A triangle pointing down at the top middle of a key, edged dark: a background layer over the key's own. */
const arrowhead = (colour: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 20"><path d="M2 1.5H22L12 18.5Z" fill="${colour}" stroke="#1e1b2e" stroke-width="2" stroke-linejoin="round"/></svg>`)}") center 6px / auto 30% no-repeat`;

export interface OnScreenKeyboardOptions {
  low?: number;
  high?: number;
  velocity?: number;
  now?: () => number;
}

/**
 * A clickable 61-key piano made of plain DOM elements (mouse, touch and pen), and a `KeyLightOutput` that
 * shows lit keys. It needs no hardware, so the game is playable and testable anywhere.
 * Styling is inline so it works without a stylesheet; `data-midi`, `data-lit` and `data-down` attributes
 * let tests and e2e checks find and inspect keys.
 */
export class OnScreenKeyboard implements KeyboardInput, KeyLightOutput {
  readonly id = 'on-screen';
  readonly supported = true;

  readonly element: HTMLDivElement;
  private readonly notes = new Emitter<NoteEvent>();
  private readonly statuses = new Emitter<KeyboardStatus>();
  private readonly keyEls = new Map<number, HTMLElement>();
  private readonly pointers = new Map<number, number>(); // pointer id -> midi
  private readonly now: () => number;
  private readonly velocity: number;
  private lit = new Set<number>();
  /** A coloured sticker at the foot of some keys (a young player's note colours, ft_1_61 rule 10), by MIDI number. */
  private stickers: ReadonlyMap<number, string> = new Map();
  /** The arrowhead at the top of the keys asked for, CSS colours by MIDI number. */
  private pointed: ReadonlyMap<number, string> = new Map();
  /** The name written on each key with a sticker (the row's one octave), by MIDI number. */
  private names: ReadonlyMap<number, string> = new Map();
  private disposed = false;
  /** The whole range of keys made, and the part of it shown now (`setRange`). */
  private readonly range: { low: number; high: number };
  private shownRange: { low: number; high: number } | null = null;
  /** The keys last asked to be lit, before folding into the part shown. */
  private litAsked: readonly number[] = [];

  constructor(parent: HTMLElement, options: OnScreenKeyboardOptions = {}) {
    const low = options.low ?? EZ220_LOW;
    const high = options.high ?? EZ220_HIGH;
    this.now = options.now ?? (() => performance.now());
    this.velocity = options.velocity ?? 80;

    this.range = { low, high };
    const geometry = keyboardLayout(low, high);
    const doc = parent.ownerDocument;
    this.element = doc.createElement('div');
    this.element.setAttribute('data-testid', 'on-screen-keyboard');
    Object.assign(this.element.style, {
      position: 'relative', width: '100%', height: '140px', userSelect: 'none', touchAction: 'none', background: '#222',
    });

    for (const key of geometry.keys) {
      const el = doc.createElement('div');
      el.setAttribute('data-midi', String(key.midi));
      el.setAttribute('data-black', String(key.black));
      Object.assign(el.style, {
        position: 'absolute', top: '0', boxSizing: 'border-box', cursor: 'pointer',
        height: key.black ? '62%' : '100%', zIndex: key.black ? '2' : '1',
        border: '1px solid #222', borderRadius: '0 0 4px 4px',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        // the shipped staff font (STAFF_FONT in game/ui/staff/staffFont.ts; io may not import game, so the family is named here, d288)
        fontWeight: 'bold', fontSize: '10px', fontFamily: '"Pianor Mono", monospace', color: key.black ? '#ddd' : '#555', paddingBottom: '3px',
      });
      if (!key.black && key.midi % 12 === 0) el.textContent = midiName(key.midi);
      this.keyEls.set(key.midi, el);
      this.element.appendChild(el);
      this.paint(key.midi);
    }
    this.setRange(null);

    this.element.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.element.addEventListener('pointerup', (e) => this.onPointerEnd(e));
    this.element.addEventListener('pointercancel', (e) => this.onPointerEnd(e));
    this.element.addEventListener('pointerleave', (e) => this.onPointerEnd(e));
    this.element.addEventListener('contextmenu', (e) => e.preventDefault());
    parent.appendChild(this.element);
  }

  getStatus(): KeyboardStatus {
    return { state: 'connected', name: 'On-screen keyboard' };
  }

  onNote(listener: (event: NoteEvent) => void): Unsubscribe {
    return this.notes.on(listener);
  }

  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe {
    return this.statuses.on(listener);
  }

  setLitKeys(midis: readonly number[]): void {
    this.litAsked = midis;
    const before = this.lit;
    this.lit = new Set(midis.map((midi) => this.fold(midi)));
    for (const midi of new Set([...before, ...this.lit])) this.paint(midi);
  }

  /** A key outside the part shown, moved by octaves into it where it fits (the same letter, one octave shown); else as it is. */
  private fold(midi: number): number {
    const part = this.shownRange;
    if (!part || (midi >= part.low && midi <= part.high)) return midi;
    let m = midi;
    while (m < part.low) m += 12;
    while (m > part.high) m -= 12;
    return m >= part.low ? m : midi;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const midi of new Set(this.pointers.values())) this.emit('off', midi);
    this.pointers.clear();
    this.element.remove();
    this.notes.clear();
    this.statuses.clear();
  }

  private midiAt(e: PointerEvent): number | null {
    const target = (e.target as HTMLElement | null)?.closest?.('[data-midi]');
    const value = target?.getAttribute('data-midi');
    return value === null || value === undefined ? null : Number(value);
  }

  private onPointerDown(e: PointerEvent): void {
    const midi = this.midiAt(e);
    if (midi === null || this.pointers.has(e.pointerId)) return;
    e.preventDefault();
    const held = this.isHeld(midi); // a second finger on a key already down is not a second press, as on a real key
    this.pointers.set(e.pointerId, midi);
    this.paint(midi);
    if (!held) this.emit('on', midi);
  }

  private onPointerEnd(e: PointerEvent): void {
    const midi = this.pointers.get(e.pointerId);
    if (midi === undefined) return;
    this.pointers.delete(e.pointerId);
    this.paint(midi);
    if (!this.isHeld(midi)) this.emit('off', midi);
  }

  private isHeld(midi: number): boolean {
    return [...this.pointers.values()].includes(midi);
  }

  private emit(kind: 'on' | 'off', midi: number): void {
    this.notes.emit({ kind, midi, velocity: kind === 'on' ? this.velocity : 0, timeMs: this.now(), source: 'on-screen' });
  }

  /**
   * Show only the keys from `low` to `high` (white keys both), spread over the keyboard's width, or every key again with null:
   * the youngest student's one octave (ft_1_61 rule 9). The keys hidden play nothing, as nothing can press them; a key asked
   * to be lit outside the part shown lights on its letter inside it.
   */
  setRange(range: { low: number; high: number } | null): void {
    this.shownRange = range;
    const { low, high } = range ?? this.range;
    const geometry = keyboardLayout(low, high);
    const shown = new Map(geometry.keys.map((k) => [k.midi, k]));
    for (const [midi, el] of this.keyEls) {
      const key = shown.get(midi);
      el.style.display = key ? 'flex' : 'none';
      if (!key) continue;
      el.style.left = `${(key.x / geometry.whiteCount) * 100}%`;
      el.style.width = `${(key.width / geometry.whiteCount) * 100}%`;
    }
    this.setLitKeys(this.litAsked);
  }

  /** Where key `midi` is on the page now, or null when it is not shown. */
  keyRect(midi: number): DOMRect | null {
    const el = this.keyEls.get(midi);
    return !el || el.style.display === 'none' || !this.element.isConnected ? null : el.getBoundingClientRect();
  }

  /** Put a coloured sticker at the foot of each key given (CSS colours by MIDI number), with a big name over it where one is given, or take them all off with null. */
  setKeyColours(colours: ReadonlyMap<number, string> | null, names: ReadonlyMap<number, string> | null = null): void {
    this.stickers = colours ?? new Map();
    this.names = names ?? new Map();
    for (const [midi, el] of this.keyEls) {
      if (el.getAttribute('data-black') === 'false') {
        const name = this.names.get(midi);
        el.textContent = name ?? (midi % 12 === 0 ? midiName(midi) : '');
        // over the sticker, big enough to read from the piano stool
        Object.assign(el.style, name === undefined ? { fontSize: '10px', color: '#555', paddingBottom: '3px' } : { fontSize: '4vh', color: '#1e1b2e', paddingBottom: '38px' });
      }
      this.paint(midi);
    }
  }

  /** An arrowhead at the top of each key given (CSS colours by MIDI number): the key asked for (ft_1_61 rule 9); null takes them off. */
  setPointed(keys: ReadonlyMap<number, string> | null): void {
    const before = [...this.pointed.keys()];
    this.pointed = keys ?? new Map();
    for (const midi of new Set([...before, ...this.pointed.keys()])) this.paint(midi);
  }

  /** The keys pale while the game plays (its turn, ft_1_61 rule 12); they still play. */
  setPale(pale: boolean): void {
    this.element.style.opacity = pale ? '0.45' : '';
  }

  private paint(midi: number): void {
    const el = this.keyEls.get(midi);
    if (!el) return;
    const black = el.getAttribute('data-black') === 'true';
    const down = this.isHeld(midi);
    const lit = this.lit.has(midi);
    el.setAttribute('data-lit', String(lit));
    el.setAttribute('data-down', String(down));
    const sticker = this.stickers.get(midi);
    // over stickers a key lights whole in its own colour, and one with none (a black key) in white: the plain light's yellow is
    // another note's colour (ft_1_61 rule 10)
    const stickers = this.stickers.size > 0;
    const base = down ? (sticker ? '#c8c8d0' : '#6aa8ff') : lit ? (sticker ?? (stickers ? '#ffffff' : '#ffd23f')) : black ? '#111' : '#fdfdfd';
    el.setAttribute('data-colour', sticker ?? '');
    // the sticker stays while the key is lit or held, so the key keeps its colour
    el.style.boxShadow = lit && stickers ? 'inset 0 0 0 3px #fff, inset 0 0 0 5px #222' : '';
    const pointer = this.pointed.get(midi);
    el.setAttribute('data-pointed', pointer ?? '');
    el.style.background = `${pointer ? `${arrowhead(pointer)}, ` : ''}${sticker ? `linear-gradient(to top, ${sticker} 0 ${STICKER}, ${base} ${STICKER})` : base}`;
  }
}
