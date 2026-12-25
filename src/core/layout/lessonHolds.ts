/**
 * How long each key of a lesson's phrase was held, over the staff (ft_1_39 slice 4): the touch trainer's bars (`touchMarks.ts`), each as
 * long as its note, with the band the writing asks for: the start of it for a dot or a lift, most of it for a plain note, its end
 * under a slur, wide enough to see; a fermata's bar is twice its length. Pure: views only draw what this returns.
 */
import type { Chart } from '../chart/schema';
import { FERMATA_FACTOR } from '../lessons/sounds';
import { LESSON_TOUCH, type HoldAsk, type NoteTouched } from '../lessons/touch';
import { TOUCH_RULES } from '../trainer/touch';
import type { StaffLayout } from './staffTypes';
import { touchMarks, type TouchMark } from './touchMarks';

/** The band of each ask, by the touch trainer's limits as they are set now. */
const bands = (): Readonly<Record<HoldAsk, TouchMark['band']>> => ({
  tight: { from: 0, to: TOUCH_RULES.staccatoFrom }, apart: { from: TOUCH_RULES.portatoFrom, to: TOUCH_RULES.legatoFrom }, full: { from: TOUCH_RULES.tenutoFrom, to: 1 },
  short: { from: 0, to: TOUCH_RULES.portatoFrom }, held: { from: TOUCH_RULES.portatoFrom, to: 1 }, joined: { from: TOUCH_RULES.tenutoFrom, to: 1 }, lifted: { from: 0, to: TOUCH_RULES.legatoFrom },
  long: { from: LESSON_TOUCH.fermata / FERMATA_FACTOR, to: 1 },
});

/** What went wrong with a hold that was not as asked; one asked to be apart may be either. */
const MISSED: Readonly<Record<Exclude<HoldAsk, 'apart'>, 'short' | 'long'>> = { tight: 'long', full: 'short', short: 'long', lifted: 'long', held: 'short', joined: 'short', long: 'short' };

/** A bar over each note that was asked a hold, by its place on the staff. */
export function holdBars(layout: StaffLayout, chart: Chart, notes: readonly NoteTouched[]): TouchMark[] {
  const asked = bands();
  return touchMarks(layout, chart, [], notes.map((note) => (note.ask === null ? null : 'staccato'))).map((mark) => {
    const { ask, held, heldRight } = notes[mark.note]!, band = asked[ask!];
    const share = held === null ? null : Math.min(1, ask === 'long' ? held / FERMATA_FACTOR : held);
    return { ...mark, band, held: share, unjudged: held === null, verdict: share === null ? null : heldRight ? 'right' : ask === 'apart' ? (share < band.from ? 'short' : 'long') : MISSED[ask!] };
  });
}
