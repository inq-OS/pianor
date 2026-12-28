import type Phaser from 'phaser';
import { C, css } from './pixel/palette';
import { STAFF_FONT } from './staff/staffFont';

/** Sent to a text field when its text is done, by a way of writing without an Enter (ft_1_90 rule 20); a field that is kept in its own way prevents the default. */
export const WRITING_DONE = 'pianorwritingdone';

/** Where the field lies, in art pixels of the scene's root, and how the root sits on the canvas. */
export interface FieldPlace {
  scene: Phaser.Scene;
  root: { x: number; y: number };
  /** Screen pixels per art pixel. */
  scale: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TextFieldOptions {
  value: string;
  /** Read out by a screen reader, and shown while the field is empty. */
  label: string;
  maxLength: number;
  /** The text typed (trimmed), kept by Enter (`entered`) or by leaving. The field is taken away first. */
  onDone: (value: string, entered: boolean) => void;
  /** Esc, or the screen leaving: nothing is kept. */
  onCancel: () => void;
  /** A field for words, not a name: it opens with the cursor after them, and leaving it any way but Esc keeps what was typed (`onDone`). */
  keepOnLeave?: boolean;
  /** Several lines, each `row` art pixels high: Enter begins a new one, so it is kept by leaving it. */
  row?: number;
}

/**
 * A text field for a title or a name (a song's, a part's, ft_1_36 rule 12), laid over the place it names in the game's
 * ink on paper, focused at once with its text selected so typing replaces it. Enter keeps what was typed, Esc keeps
 * nothing; the field goes when the scene shuts down. Returns a function that takes the field away
 * (with `keepOnLeave`, keeping what was typed).
 */
export function openTextField(place: FieldPlace, options: TextFieldOptions): () => void {
  const { scene } = place;
  const { row } = options;
  const input = row === undefined ? document.createElement('input') : document.createElement('textarea');
  if (input instanceof HTMLInputElement) input.type = 'text';
  input.id = 'text-field';
  input.maxLength = options.maxLength;
  input.value = options.value;
  input.placeholder = options.label;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', options.label);
  if (row === undefined) input.setAttribute('enterkeyhint', 'done');
  const lay = () => {
    const rect = scene.game.canvas.getBoundingClientRect();
    const zoom = rect.width / scene.scale.width;
    const at = (v: number, origin: number) => (origin + v * place.scale) * zoom;
    const height = place.h * place.scale * zoom;
    const line = (row ?? 0) * place.scale * zoom;
    // 16px at least, so a tablet does not zoom in on focus
    input.style.cssText = `position:absolute;left:${rect.left + window.scrollX + at(place.x, place.root.x)}px;top:${rect.top + window.scrollY + at(place.y, place.root.y)}px;`
      + `width:${place.w * place.scale * zoom}px;height:${height}px;box-sizing:border-box;font:${Math.max(16, row === undefined ? Math.min(28, Math.round(height * 0.6)) : Math.round(line * 0.58))}px${row === undefined ? '' : `/${line}px`} ${STAFF_FONT};font-weight:bold;`
      + `border:2px solid ${css(C.redDark)};border-radius:3px;background:${css(C.white)};color:${css(C.ink)};padding:0 ${row === undefined ? 6 : Math.round(line * 0.25)}px;resize:none;z-index:5`;
  };
  lay();
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    window.removeEventListener('resize', lay);
    input.remove();
  };
  const keep = (entered: boolean) => {
    if (!open) return;
    const value = row === undefined ? input.value.trim().replace(/\s+/g, ' ') : input.value.trim();
    close();
    options.onDone(value, entered);
  };
  input.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    // the field's own keys: no key reaches the screen or the computer-keyboard piano while it is open
    e.stopPropagation();
    if (e.key === 'Enter' && row === undefined) {
      e.preventDefault();
      keep(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
      options.onCancel();
    }
  });
  input.addEventListener(WRITING_DONE, (e) => {
    e.preventDefault();
    keep(true);
  });
  window.addEventListener('resize', lay);
  scene.events.once('shutdown', () => {
    if (open && options.keepOnLeave) keep(false);
    else if (open) {
      close();
      options.onCancel();
    }
  });
  document.body.append(input);
  input.focus({ preventScroll: true });
  if (options.keepOnLeave) input.setSelectionRange(input.value.length, input.value.length);
  else input.select();
  return options.keepOnLeave ? () => keep(false) : close;
}
