/**
 * The lead line of a recording (ft_Y_23): the notes of a band or a piano, read by the model all at once, become the one line
 * of the tune, so the draft is a melody and not a pile of chords. Pure.
 *
 * AX-3 provisional, the simplest rule that follows how a tune is heard: notes that start together are one moment, and the
 * moment's lead is the highest of its strong notes (a lead guitar or violin sits above its band; a note far weaker than the
 * strongest is an overtone or an echo); a lower note starting while a lead still sounds is the accompaniment and does not cut
 * it; a lead ends where the next begins. The other notes of a moment are kept as `others`, so the person can see what else
 * was heard there and choose another.
 */
import type { AudioNote } from './audioNotes';

export interface LeadNote {
  start: number;
  end: number;
  midi: number;
  strength: number;
  /** Other pitches heard at the same moment, highest first. */
  others: number[];
}

export interface LeadOptions {
  /** The pitches kept, MIDI numbers (a tune is mostly above the band's bass). */
  lowMidi: number;
  highMidi: number;
  /** Notes starting within this many seconds of a moment's first note belong to it. */
  momentSeconds: number;
  /** A moment's candidates are the notes at least this share as strong as its strongest. */
  strongShare: number;
  /** A lead shorter than this (after the next one cut it) is dropped. */
  minSeconds: number;
  /** A note this many semitones or more below a lead that still sounds is accompaniment. */
  accompanimentDrop: number;
}

export const LEAD_DEFAULTS: Readonly<LeadOptions> = { lowMidi: 55, highMidi: 96, momentSeconds: 0.07, strongShare: 0.8, minSeconds: 0.06, accompanimentDrop: 7 };

export function leadLine(notes: readonly AudioNote[], options: Partial<LeadOptions> = {}): LeadNote[] {
  const o = { ...LEAD_DEFAULTS, ...options };
  const heard = notes.filter((n) => n.midi >= o.lowMidi && n.midi <= o.highMidi).sort((a, b) => a.start - b.start || b.midi - a.midi);
  const leads: LeadNote[] = [];
  for (let i = 0; i < heard.length; ) {
    let j = i + 1;
    while (j < heard.length && heard[j]!.start - heard[i]!.start <= o.momentSeconds) j++;
    const moment = heard.slice(i, j);
    i = j;
    const top = Math.max(...moment.map((n) => n.strength));
    const lead = moment.filter((n) => n.strength >= o.strongShare * top).reduce((a, b) => (b.midi > a.midi ? b : a));
    const sounding = leads[leads.length - 1];
    if (sounding && sounding.end > lead.start + o.minSeconds && lead.midi <= sounding.midi - o.accompanimentDrop) continue;
    if (sounding) sounding.end = Math.min(sounding.end, lead.start);
    leads.push({
      start: lead.start,
      end: lead.end,
      midi: lead.midi,
      strength: lead.strength,
      others: moment.filter((n) => n !== lead).map((n) => n.midi).sort((a, b) => b - a),
    });
  }
  return leads.filter((l) => l.end - l.start >= o.minSeconds);
}
