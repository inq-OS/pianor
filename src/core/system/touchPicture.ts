/**
 * The picture of the articulations on the System config page (ft_1_63 rule 2): how the judge tells the touches apart (the
 * held share of the time to the next press, and the gaps) and how the game itself plays a mark (length and loudness), drawn
 * from the values in force or typed, so a change is seen before it is tried. Pure layout: the page only draws the shapes.
 *
 * Loudness is drawn as a note's height (its velocity); the attack is the sampled piano's own and no value changes it, so it
 * is not drawn.
 */
import { TOUCHES, type Touch, type TouchRules } from '../trainer/touch';

export interface PictureRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A colour role: one per touch, or `note`, `gap`, `axis`. */
  fill: Touch | 'note' | 'accent' | 'gap' | 'axis';
}

export interface PictureText {
  x: number;
  y: number;
  text: string;
  /** Right-aligned at x when true. */
  end?: boolean;
}

export interface Picture {
  width: number;
  height: number;
  rects: PictureRect[];
  texts: PictureText[];
}

/** How the game plays a marked note: its normal velocity, a staccato's share of the written length, an accent's extra velocity. */
export interface PlaybackMarks {
  velocity: number;
  staccatissimoShare: number;
  staccatoShare: number;
  portatoShare: number;
  accentVelocity: number;
  marcatoVelocity: number;
}

const W = 900;
const LEFT = 110;
const SCALE = 480;
/** Where the notes beside the bars start. */
const NOTES_X = LEFT + SCALE + 14;
const ROW = 26;

/** The band of each touch on the held share, from the rules: [from, to). */
export function touchBands(rules: TouchRules): Record<Touch, [number, number]> {
  return {
    staccatissimo: [0, rules.staccatoFrom],
    staccato: [rules.staccatoFrom, rules.portatoFrom],
    portato: [rules.portatoFrom, rules.tenutoFrom],
    tenuto: [rules.tenutoFrom, rules.legatoFrom],
    legato: [rules.legatoFrom, 1],
  };
}

const pct = (share: number) => `${Math.round(share * 100)}%`;

/**
 * The picture: a scale of the held share with each touch's band; then, per touch, three notes in a row held the middle of its
 * band, with the gap the judge asks of it; then the game's own playing of a plain, a staccato, a portato and an accented note.
 */
export function touchPicture(rules: TouchRules, playback: PlaybackMarks): Picture {
  const rects: PictureRect[] = [];
  const texts: PictureText[] = [];
  const bands = touchBands(rules);
  const x = (share: number) => LEFT + Math.max(0, Math.min(1, share)) * SCALE;
  let y = 16;
  texts.push({ x: 0, y, text: 'Judged: key held, share of the time to the next press' });
  y += 8;
  for (const touch of TOUCHES) {
    const [from, to] = bands[touch];
    rects.push({ x: x(from), y, w: Math.max(0, x(to) - x(from)), h: 14, fill: touch });
  }
  for (const share of [rules.staccatoFrom, rules.portatoFrom, rules.tenutoFrom, rules.legatoFrom]) texts.push({ x: x(share), y: y + 28, text: pct(share), end: false });
  texts.push({ x: LEFT - 6, y: y + 11, text: '0%', end: true });
  y += 40;
  // three notes per touch: each slot is one press to the next; the key is held the middle of the band
  for (const touch of TOUCHES) {
    const [from, to] = bands[touch];
    const held = touch === 'legato' ? 1 : (from + to) / 2;
    texts.push({ x: 0, y: y + 11, text: touch });
    for (let n = 0; n < 3; n++) {
      const start = n / 3;
      rects.push({ x: x(start), y, w: (held * SCALE) / 3, h: 14, fill: touch });
    }
    const gapNote = touch === 'portato' ? `gap ≥ ${rules.portatoGapMs} ms` : touch === 'legato' ? `or gap < ${rules.legatoGapMs} ms` : touch === 'tenuto' ? `or portato with gap < ${rules.portatoGapMs} ms` : touch === 'staccato' ? `or held ≥ ${rules.staccatoMs} ms` : '';
    texts.push({ x: NOTES_X, y: y + 11, text: `${pct(from)}–${pct(to)}${gapNote ? `, ${gapNote}` : ''}` });
    y += ROW - 4;
  }
  texts.push({ x: 0, y: y + 12, text: `Not judged: a slot under ${rules.slipMs} ms (slip), or over ${rules.pauseFactor}× the usual beat (pause)` });
  y += 34;
  // the game's own playing: length across, loudness up (velocity out of 127)
  texts.push({ x: 0, y, text: 'Played by the game: length across, loudness (velocity) up' });
  y += 8;
  const tall = 40;
  const notes: { label: string; length: number; velocity: number; fill: PictureRect['fill'] }[] = [
    { label: 'plain', length: 1, velocity: playback.velocity, fill: 'note' },
    { label: 'staccatissimo', length: playback.staccatissimoShare, velocity: playback.velocity, fill: 'staccatissimo' },
    { label: 'staccato', length: playback.staccatoShare, velocity: playback.velocity, fill: 'staccato' },
    { label: 'portato', length: playback.portatoShare, velocity: playback.velocity, fill: 'portato' },
    { label: 'accent', length: 1, velocity: Math.min(127, playback.velocity + playback.accentVelocity), fill: 'accent' },
    { label: 'marcato', length: 1, velocity: Math.min(127, playback.velocity + playback.marcatoVelocity), fill: 'accent' },
  ];
  const slot = SCALE / notes.length;
  notes.forEach((note, i) => {
    const h = (note.velocity / 127) * tall;
    const left = LEFT + i * slot;
    rects.push({ x: left, y: y + tall - h, w: note.length * (slot - 8), h, fill: note.fill });
    rects.push({ x: left, y: y + tall, w: slot - 8, h: 1, fill: 'axis' });
    texts.push({ x: left, y: y + tall + 14, text: note.label });
    texts.push({ x: left, y: y + tall + 28, text: `${pct(note.length)} long, velocity ${note.velocity}` });
  });
  y += tall + 36;
  return { width: W, height: y, rects, texts };
}
