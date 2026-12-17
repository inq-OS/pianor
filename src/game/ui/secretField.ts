import type Phaser from 'phaser';
import { STAFF_FONT } from './staff/staffFont';

export interface SecretFieldOptions {
  /** The element's id (read by the tests). */
  id: string;
  /** Read out by a screen reader. */
  label: string;
  /** What is typed into the field: a tablet's or phone's own keyboard sends text, not key names. */
  onInput: (value: string) => void;
  /** The page moved under the field (a resize, a soft keyboard coming up): lay it over its box again. */
  relayout: () => void;
}

/**
 * A see-through password field a scene lays over the box it draws (`placeOver`), so a phone's or tablet's own keyboard has
 * somewhere to type: focused at once, and where the page cannot take the focus at once (a page in a frame), a press anywhere
 * on the screen gives it. The scene draws the box and the stars; the field goes when the scene shuts down.
 */
export function openSecretField(scene: Phaser.Scene, options: SecretFieldOptions): HTMLInputElement {
  const field = document.createElement('input');
  field.type = 'password';
  field.id = options.id;
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.setAttribute('autocapitalize', 'off');
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('aria-label', options.label);
  // see-through: 16px so a phone or tablet does not zoom in on focus
  field.style.cssText = `position:absolute;opacity:0;border:0;padding:0;margin:0;font:16px ${STAFF_FONT};background:transparent;color:transparent;caret-color:transparent;z-index:5`;
  field.addEventListener('input', () => options.onInput(field.value));
  document.body.append(field);
  field.focus({ preventScroll: true });
  const canvas = scene.game.canvas;
  const focusField = () => { if (document.activeElement !== field) field.focus({ preventScroll: true }); };
  canvas.addEventListener('pointerdown', focusField);
  const relayout = () => options.relayout();
  window.addEventListener('resize', relayout);
  window.visualViewport?.addEventListener('resize', relayout);
  scene.events.once('shutdown', () => {
    window.removeEventListener('resize', relayout);
    window.visualViewport?.removeEventListener('resize', relayout);
    canvas.removeEventListener('pointerdown', focusField);
    field.remove();
  });
  return field;
}

/** Whether `field` has the focus, so its own typing writes (and a window key listener should leave printable keys alone). */
export function typingInto(field: HTMLInputElement | null, event: KeyboardEvent): boolean {
  return field !== null && document.activeElement === field && (event.key.length === 1 || event.key === 'Backspace');
}
