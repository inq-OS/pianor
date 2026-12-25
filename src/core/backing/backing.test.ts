import progressionsJson from '../../../content/backing/progressions.json';
import { BAND_LEVELS, EMPTY_BOOK, bandGain, backingBookSchema, levelOf, levelBeside, trackAt, withTrack } from './book';
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart/schema';
import { METERS, pulsesPerBar } from '../chart/time';
import { chordChoices, chordInKey, degreeIn, inOtherMode, numeralOf, parseNumeral } from './degree';
import { addBar, addTurn, barsOf, fillSection, inStyle, removeChord, removeTurn, setChord, setTempo, splitChord, toKey, trackFrom } from './edit';
import { backingChart } from './feel';
import { chordSpellings, fittingNotes } from './fittingNotes';
import { placeAt, roundOf, shownNow } from './round';
import { BACKING_LIMITS, FEELS, backingTrackSchema, barsText, loadProgressions, parseBars, playedBars, type BackingTrack } from './track';

const progressions = loadProgressions(progressionsJson);
/** A progression as an own track plays it: a style's own in that style's meter. */
const tracked = (p: (typeof progressions)[number]) => (p.feel ? inStyle(trackFrom(p), p.feel, progressions)! : trackFrom(p));
const named = (id: string) => progressions.find((p) => p.id === id)!;
const C = { fifths: 0, mode: 'major' } as const;
const am = { fifths: 0, mode: 'minor' } as const;
const track = (bars: string, more: Partial<BackingTrack> = {}): BackingTrack => ({ ...trackFrom({ id: 'x', mode: 'major', step: 1, bars }), ...more });
const chord = (text: string) => parseNumeral(text)!;

describe('a chord by its place in the key (ft_1_81 rule 1)', () => {
  it('ft_1_81.AC1 reads and writes a numeral', () => {
    for (const text of ['I', 'ii7', 'V7', 'bVII', 'iiø7', 'vii°', '#iv°7', 'Imaj7', 'i6', 'V+']) expect(numeralOf(chord(text))).toBe(text);
    for (const text of ['', 'H', 'IIII', 'V9', 'bb']) expect(parseNumeral(text)).toBeNull();
  });

  it('ft_1_81.AC1 is another chord in another key, spelled as that key writes it', () => {
    expect(chordInKey(C, chord('V7'))).toEqual({ root: { step: 'G', alter: 0 }, suffix: '7', tones: [7, 11, 2, 5] });
    expect(chordInKey({ fifths: -3, mode: 'major' }, chord('IV')).root).toEqual({ step: 'A', alter: -1 });
    expect(chordInKey(C, chord('bVII')).root).toEqual({ step: 'B', alter: -1 });
  });

  it('ft_1_81.AC1 every root and chord kind of every key comes back from its place in the key', () => {
    for (let fifths = -7; fifths <= 7; fifths++) for (const mode of ['major', 'minor'] as const) for (let root = 0; root < 12; root++) {
      const found = chordInKey({ fifths, mode }, degreeIn({ fifths, mode }, root, 'm7'));
      expect(found.tones[0]).toBe(root);
    }
  });

  it('ft_1_81.AC4 a key of the other mode takes the chord that does the same there, and back', () => {
    const minor = (text: string) => numeralOf(inOtherMode(chord(text), 'minor'));
    expect(['I', 'IV', 'V7', 'vi', 'ii7', 'I7', 'I6', 'bVII', 'II7'].map(minor)).toEqual(['i', 'iv', 'V7', 'VI', 'iiø7', 'i7', 'i6', 'VII', 'II7']);
    expect(['i', 'iv', 'V7', 'v', 'VI', 'i6', '#vii°', 'III+'].map((text) => numeralOf(inOtherMode(chord(text), 'major')))).toEqual(['I', 'IV', 'V7', 'V', 'vi', 'I6', 'vii°', 'bIII+']);
  });

  it('offers seven chords of each kind to choose from', () => {
    for (const mode of ['major', 'minor'] as const) expect(chordChoices(mode).map((row) => row.length)).toEqual([7, 7, 7, 7, 7]);
    // the rows from outside the key hold nothing the others have
    for (const mode of ['major', 'minor'] as const) {
      const [own, sevenths, dominants, ...outside] = chordChoices(mode).map((row) => row.map(numeralOf));
      const inside = new Set([...own!, ...sevenths!, ...dominants!]);
      expect(outside.flat().filter((n) => inside.has(n))).toEqual([]);
      expect(new Set(outside.flat()).size).toBe(14);
    }
    expect(chordChoices('minor')[0]!.map(numeralOf)).toEqual(['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII']);
  });
});

describe('bars as text (ft_1_81 rule 2)', () => {
  it('ft_1_81.AC1 shares a bar out among its chords, and says so where they are uneven', () => {
    const bars = parseBars('I | IV V | % | I:3 V:1', 4)!;
    expect(bars.map((b) => b.map((c) => `${numeralOf(c.chord)}${c.beats}`).join(' '))).toEqual(['I4', 'IV2 V2', 'IV2 V2', 'I3 V1']);
    expect(barsText(bars)).toBe('I | IV V | IV V | I:3 V:1');
    expect(parseBars('I V', 3)!.map((b) => b.map((c) => c.beats))).toEqual([[2, 1]]);
  });

  it('refuses what is no chord, a bar that does not add up and an empty one', () => {
    for (const text of ['', 'I | | V', 'I:3 V:2', 'X', '%', 'I I I I I', 'I:0 V:4']) expect(parseBars(text, 4)).toBeNull();
  });

  it('ft_1_81.AC2 every progression of the library makes a track in every meter it is offered in, with every feel', () => {
    for (const p of progressions) for (const meter of METERS) for (const feel of FEELS) {
      const beats = pulsesPerBar(meter);
      if (!parseBars(p.bars, beats)) continue;
      const made = { ...trackFrom(p), meter: { num: meter.num, den: meter.den }, feel };
      expect(backingTrackSchema.safeParse(made).error).toBeUndefined();
      expect(chartSchema.safeParse(backingChart(made)).error).toBeUndefined();
    }
  });
});

describe('a track and its form (ft_1_81 rule 3)', () => {
  const two = { ...track('I | IV'), sections: [{ name: 'A', bars: 'I | IV' }, { name: 'B', bars: 'V' }], form: ['A', 'A', 'B', 'A'] };

  it('ft_1_81.AC3 plays its sections in the order of the form', () => {
    expect(playedBars(two).map((b) => `${b.section}${b.bar}${b.turn}`)).toEqual(['A00', 'A10', 'A01', 'A11', 'B02', 'A03', 'A13']);
  });

  it('refuses a form of a section that is not there, two sections of one name and a meter the game does not play', () => {
    const wrong = [{ ...two, form: ['A', 'C'] }, { ...two, sections: [two.sections[0]!, two.sections[0]!] }, { ...two, meter: { num: 13, den: 16 } }, { ...two, form: [] }, { ...two, sections: [{ name: 'A', bars: 'nothing' }], form: ['A'] }];
    for (const t of wrong) expect(backingTrackSchema.safeParse(t).success).toBe(false);
  });

  it('ft_1_81.AC3 grows by a turn or a new section, and drops a section with its last turn', () => {
    const more = addTurn(two, 'B', named('blues'))!;
    expect(more.form.join('')).toBe('AABAB');
    const third = addTurn(two, null, named('blues'))!;
    expect(third.sections.at(-1)).toMatchObject({ name: 'C', from: 'blues' });
    expect(third.form.at(-1)).toBe('C');
    expect(removeTurn(third, 4)).toEqual(two);
    expect(removeTurn(track('I'), 0)).toBeNull();
    let full: BackingTrack = track('I');
    for (let next = addTurn(full, 'A', named('blues')); next; next = addTurn(full, 'A', named('blues'))) full = next;
    expect(full.form).toHaveLength(BACKING_LIMITS.form);
    let many: BackingTrack = track('I');
    for (let next = addTurn(many, null, named('blues')); next; next = addTurn(many, null, named('blues'))) many = next;
    expect(many.sections).toHaveLength(BACKING_LIMITS.sections);
    expect(backingTrackSchema.safeParse(many).success).toBe(true);
  });

  it('ft_1_81.AC16 a section grows by a bar and shrinks by one, down to its last and up to the most it holds', () => {
    const one = track('I | IV V');
    const bars = (t: BackingTrack | null) => t?.sections[0]!.bars;
    expect(bars(addBar(one, 'A', 0))).toBe('I | I | IV V');
    expect(bars(addBar(one, 'A', 1))).toBe('I | IV V | IV V');
    expect(bars(removeChord(one, 'A', 0, 0))).toBe('IV V');
    expect(removeChord(track('I'), 'A', 0, 0)).toBeNull();
    expect(addBar(track(Array.from({ length: BACKING_LIMITS.bars }, () => 'I').join(' | ')), 'A', 3)).toBeNull();
  });

  it('ft_1_81.AC16 a chord is split in two and taken out again, and the bar keeps its beats', () => {
    const one = track('I | IV V');
    const bars = (t: BackingTrack | null) => t?.sections[0]!.bars;
    expect(bars(splitChord(one, 'A', 0, 0))).toBe('I I | IV V');
    expect(bars(splitChord(one, 'A', 1, 1))).toBe('I | IV V V');
    expect(splitChord(track('I I I I'), 'A', 0, 2)).toBeNull();
    expect(bars(splitChord({ ...one, meter: { num: 3, den: 4 } }, 'A', 0, 0))).toBe('I I | IV V');
    expect(bars(removeChord(one, 'A', 1, 0))).toBe('I | V');
    expect(bars(removeChord(track('I:1 IV:2 V:1'), 'A', 0, 1))).toBe('I:3 V:1');
    // a bar changed by hand is no longer the library's progression
    expect(splitChord(trackFrom(progressions[0]!), 'A', 0, 0)!.sections[0]).not.toHaveProperty('from');
  });

  it('ft_1_81.AC4 changes a chord, a section, the key and the tempo', () => {
    const changed = setChord(two, 'A', 1, 0, chord('ii7'));
    expect(changed.sections[0]).toEqual({ name: 'A', bars: 'I | ii7' });
    expect(fillSection(two, 'B', named('blues')).sections[1]).toMatchObject({ from: 'blues' });
    expect(toKey(two, { fifths: 2, mode: 'major' })).toMatchObject({ fifths: 2, sections: two.sections });
    expect(barsOf(toKey(two, am), 'A').flat().map((c) => numeralOf(c.chord))).toEqual(['i', 'iv']);
    expect(setTempo({ ...two, bpm: 92 }, 1).bpm).toBe(95);
    expect(setTempo({ ...two, bpm: 30 }, -1).bpm).toBe(30);
  });
});

describe('the parts (ft_1_81 rule 4)', () => {
  const heard = (t: BackingTrack, part: string) => backingChart(t).notes.filter((n) => n.track === part);

  it('ft_1_81.AC2 keeps the bass and the chords in their own bands, and the chords near one another', () => {
    for (const p of progressions) for (const feel of FEELS) {
      const t = { ...tracked(p), feel, sound: 'piano' as const };
      for (const n of heard(t, 'bass')) expect(n.midi).toBeGreaterThanOrEqual(28);
      // a walking third may reach over the band, never into the chords' own
      for (const n of heard(t, 'bass')) expect(n.midi).toBeLessThan(50);
      for (const n of heard(t, 'chords')) expect(n.midi).toBeGreaterThanOrEqual(50);
      for (const n of heard(t, 'chords')) expect(n.midi).toBeLessThanOrEqual(71);
    }
  });

  it('every note of a chord part is the chord\'s, and a held bar sounds all of it', () => {
    const t = track('V7', { feel: 'held' });
    expect(new Set(heard(t, 'chords').map((n) => n.midi % 12))).toEqual(new Set([7, 11, 5]));
    expect(heard(t, 'bass').map((n) => n.midi % 12)).toEqual([7]);
  });

  it('a walking bass plays every beat and steps by a half step into the next bar\'s root', () => {
    const bass = heard(track('ii7 | V7 | Imaj7 | Imaj7', { feel: 'walk' }), 'bass');
    expect(bass).toHaveLength(16);
    expect([1, 2].map((bar) => Math.abs(bass[bar * 4]!.midi - bass[bar * 4 - 1]!.midi))).toEqual([1, 1]);
  });

  it('a waltz has its bass on the first beat and the chord on the other two', () => {
    const t = track('I', { meter: { num: 3, den: 4 } });
    expect(heard(t, 'bass').map((n) => n.tick)).toEqual([0]);
    expect([...new Set(heard(t, 'chords').map((n) => n.tick))]).toEqual([480, 960]);
  });
});

describe('a round in time (ft_1_81 rule 5)', () => {
  it('ft_1_81.AC5 lasts whole bars, and nothing sounds past its end', () => {
    for (const feel of FEELS) {
      const round = roundOf({ ...track('I | IV V'), feel, bpm: 120 });
      expect(round).toMatchObject({ bars: 2, barMs: 2000 });
      for (const n of round.notes) {
        expect(n.startMs).toBeGreaterThanOrEqual(0);
        expect(n.endMs).toBeLessThanOrEqual(4000 + 1e-6);
        expect(n.endMs).toBeGreaterThan(n.startMs);
      }
    }
  });

  it('a song\'s tune moves with the key, the nearer way', () => {
    const tune = { key: C, notes: [{ tick: 0, end: 480, midi: 60 }, { tick: 9999, end: 10000, midi: 60 }] };
    const played = (fifths: number) => roundOf(track('I', { fifths }), tune).notes.filter((n) => n.part === 'tune').map((n) => n.midi);
    expect(played(0)).toEqual([60]);
    expect(played(2)).toEqual([62]);
    expect(played(1)).toEqual([55]);
  });

  it('finds the bar and the chord a moment lies in, round after round', () => {
    const t = track('I | IV V', { bpm: 120 });
    const round = roundOf(t);
    expect([0, 2100, 3100, 4100].map((ms) => placeAt(round, ms))).toEqual([{ bar: 0, chord: 0 }, { bar: 1, chord: 0 }, { bar: 1, chord: 1 }, { bar: 0, chord: 0 }]);
  });
});

describe('the notes that fit (ft_1_81 rule 6)', () => {
  const written = (key: typeof C | typeof am, text: string) => fittingNotes(key, chord(text)).chart.notes.map((n) => n.spelling.step + ({ '-1': 'b', 0: '', 1: '#' } as Record<string, string>)[String(n.spelling.alter)]!).join(' ');

  it('ft_1_81.AC6 are the scale with the chord\'s marked, and a chord\'s own note in place of the scale\'s', () => {
    expect(fittingNotes(C, chord('V')).chord).toEqual([1, 4, 6]);
    expect(written(C, 'V')).toBe('C D E F G A B C');
    expect(written(C, 'VI7')).toBe('C# D E F G A B C#');
    expect(written(am, 'V7')).toBe('A B C D E F G# A');
    expect(written(C, 'IV7')).toBe('C D Eb F G A B C');
  });

  it('spells a chord in thirds, and a sixth as a sixth', () => {
    expect(chordSpellings(C, chord('i6'))).toEqual([{ step: 'C', alter: 0 }, { step: 'E', alter: -1 }, { step: 'G', alter: 0 }, { step: 'A', alter: 0 }]);
    expect(chordSpellings(C, chord('iiø7')).map((s) => s.step + s.alter)).toEqual(['D0', 'F0', 'A-1', 'C0']);
  });

  it('ft_1_81.AC6 writes a chord note that would need three flats with the letter below', () => {
    // C flat, E double flat, G double flat, and A flat for B triple flat, which no staff writes
    expect(chordSpellings({ fifths: -4, mode: 'minor' }, chord('bv°7')).map((s) => s.step + s.alter)).toEqual(['C-1', 'E-2', 'G-2', 'A-1']);
  });

  it('ft_1_81.AC5 the bar shown is the one that sounds, though a change waits; only a section just opened stays open before the band is there', () => {
    const two = fillSection(addTurn(trackFrom(named('three-chords')), null, named('home-and-fifth'))!, 'B', named('round-of-four'));
    const round = roundOf(two);
    const at = (bar: number, waits: 'change' | 'jump' | null) => ({ round, ms: (bar + 0.5) * round.barMs, bar: bar + 0.5, begun: true, waits });
    const see = (track: BackingTrack, open: number, sounding: Parameters<typeof shownNow>[2]) => {
      const { bar, chord, lit } = shownNow(track, open, sounding);
      return [bar.section, bar.bar, numeralOf(chord), lit];
    };
    expect(see(two, 0, null)).toEqual(['A', 0, 'I', null]);
    expect(see(two, 1, { ...at(0, null), begun: false })).toEqual(['B', 0, 'I', null]);
    expect(see(two, 0, at(5, null))).toEqual(['B', 1, 'V', 0]);
    // a faster tempo asked for at the end of A: B sounds next and is shown
    expect(see(setTempo(two, 1), 0, at(5, 'change'))).toEqual(['B', 1, 'V', 0]);
    // section B pressed while A sounds
    expect(see(two, 1, at(1, 'jump'))).toEqual(['B', 0, 'I', null]);
    // a bar with other chords from the next bar on: the bar stays, its old chord still sounds
    expect(see(fillSection(two, 'A', named('turnaround')), 0, at(1, 'change'))).toEqual(['A', 1, 'IV', null]);
    // the section that sounds was taken out
    expect(see(removeTurn(two, 1)!, 0, at(6, 'change'))).toEqual(['A', 0, 'I', null]);
  });
});

describe('the tracks kept with the player (ft_1_81 rule 9)', () => {
  it("ft_1_81.AC8 a song's changed chords are there again after saving, beside own tracks and other songs, until the song's own are asked for", () => {
    const track = trackFrom(named('three-chords'));
    const changed = fillSection(track, 'A', named('turnaround'));
    let book = withTrack(withTrack(withTrack(EMPTY_BOOK, { own: 0 }, track), { song: 'one' }, track), { song: 'two' }, track);
    book = backingBookSchema.parse(JSON.parse(JSON.stringify(withTrack(book, { song: 'one' }, changed))));
    expect(changed).not.toEqual(track);
    expect(trackAt(book, { song: 'one' })).toEqual(changed);
    expect(trackAt(book, { song: 'two' })).toEqual(track);
    expect(trackAt(book, { own: 0 })).toEqual(track);
    const back = withTrack(book, { song: 'one' }, null);
    expect(trackAt(back, { song: 'one' })).toBeNull();
    expect(trackAt(back, { song: 'two' })).toEqual(track);
  });
});

describe('how loud the band is (ft_1_81 rule 21)', () => {
  it('ft_1_81.AC21 is as it was balanced until it is set, each step louder than the one before, with an end on either side', () => {
    expect(bandGain(EMPTY_BOOK)).toBe(1);
    const gains = BAND_LEVELS.map((level) => bandGain({ ...EMPTY_BOOK, level }));
    expect(gains.every((gain, i) => i === 0 || gain > gains[i - 1]!)).toBe(true);
    expect(BAND_LEVELS.map((level) => levelBeside({ ...EMPTY_BOOK, level }, 1))).toEqual([2, 3, 4, 5, null]);
    expect(BAND_LEVELS.map((level) => levelBeside({ ...EMPTY_BOOK, level }, -1))).toEqual([null, 1, 2, 3, 4]);
  });

  it('ft_1_81.AC21 stays while tracks change, and a book kept before it had one reads as it was', () => {
    const quiet = withTrack({ ...EMPTY_BOOK, level: 1 }, { song: 'x' }, null);
    expect(levelOf(backingBookSchema.parse(quiet))).toBe(1);
    expect(levelOf(backingBookSchema.parse({ own: [], last: 0, songs: {} }))).toBe(3);
  });
});
