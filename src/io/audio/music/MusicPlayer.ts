/**
 * Plays the quiet music (ft_1_41) on Web Audio: the tunes of `content/music/tunes.json`, note by note on the game's own
 * piano samples through a soft hall, over a humming sine bass. The tunes of the time of day come shuffled, with a while of
 * quiet between two (`src/core/sound/music.ts`); nothing is recorded, so nothing is downloaded but the piano's samples.
 */
import { LOWEST_NOTE, REST_S, nextTune, planTune, startTune, tuneDone, type MusicEvent, type Rng, type Tune, type TuneState } from '../../../core/sound/music';
import { LEAD_IN, leadIn, type Home } from '../../../core/sound/leadIn';
import { heardHere, type Heard } from '../../../core/island/earshot';
import type { SkyPhase } from '../../../core/sky/skyPhase';
import type { MeetingTune } from '../../../core/band/meeting';
import type { MusicSound, Together } from '../../audio';
import { phraseSeconds, planVoices, startVoices, type Hum, type Phrase, type PlaceNow, type Playing, type SceneVoice, type VoiceInstrument } from '../../../core/sound/sceneVoices';
import { SAMPLE_MIDIS, nearestSample, pianoTrim, playbackRate } from '../mapping';
import { ScenePlayers } from './ScenePlayers';
import { TogetherVoice } from './TogetherVoice';
import { hallOf } from './hall';

/** The music at full level, under the piano and the place sounds. AX-3 provisional: tuned by ear on the previews. */
export const MASTER = 0.8;
/** Seconds the music takes to fade out when its screen is left, and a change of loudness. */
const FADE_S = 2;
const LEVEL_S = 0.4;
/** Seconds after a screen with music opens before its first tune begins. */
const FIRST_WAIT_S = 3;
/** Seconds a tune's last notes ring on in the hall before it counts as over. */
const RING_S = 8;
/** Seconds in which one hum gives way to the next, at most. */
const HUM_SWELL_S = 3;
/** How far ahead of the audio clock notes are placed, and how often the plan is topped up (live play). */
const AHEAD_S = 2;
const TOP_UP_MS = 500;
/** A note this many seconds late is let go. */
const LATE_S = 1;
/** A tune heard this many seconds ago is still "that one". `AX-3 provisional:` */
const JUST_HEARD_S = 20;
/** What the student played is answered within this time, also after a talk; later nobody would hear it as an answer. `AX-3 provisional.` */
const ANSWER_S = 60;
/** Seconds between the moment the band's musicians begin and their first note. */
const TOGETHER_LEAD_S = 0.3;
/** Seconds between two tunes they play in a row. */
const ROW_REST_S = 3;
/** Whoever plays goes on for so many seconds while the next screen opens and finds out who is heard there. `AX-3 provisional:` */
const FOLLOW_S = 4;
/** Seconds in which music from a place comes nearer or goes farther off as the student walks. */
const WALK_S = 2;
/** Seconds of quiet between two tunes where somebody is heard who plays: a breath, for there is music wherever they are (rule 25). `AX-3 provisional:` */
const COMPANY_REST_S = { least: 4, most: 10 } as const;
/** So long at most their first tune waits for an instrument that is still being fetched, before a quiet one begins instead. */
const FETCH_WAIT_S = 8;
/** Left for a piece, its key is led into within this many seconds or not at all; the tune before is gone after so many, and the first chord begins a little sooner. */
const LEFT_JUST_NOW_S = 1.5;
const GIVES_WAY_S = 0.6;
const LEAD_AFTER_S = 0.4;
/** While nobody hears the music its chords go by this fast, so that one begins soon after it comes back and the student is not left waiting for an answer. */
const UNHEARD_S = 2;

/** One tune playing: its hall, its tone and where its plan has got to. */
export class TuneVoice {
  readonly state: TuneState;
  private readonly fader: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly sources = new Set<AudioScheduledSourceNode>();
  /** When its last chord ends. */
  end: number;
  /** Whether it was begun for somebody with a voice or one has played over it: then its chords last a phrase to its end. */
  paced = false;

  constructor(private readonly context: BaseAudioContext, readonly tune: Tune, private readonly samples: Map<number, AudioBuffer>, output: AudioNode, at: number, private readonly rng: Rng) {
    this.state = startTune(at);
    this.end = at;
    this.fader = context.createGain();
    this.fader.connect(output);
    // the piano through a soft hall: a lowpass for the time of day, then dry and wet side by side
    this.tone = context.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = tune.toneHz;
    const dry = context.createGain();
    dry.gain.value = 1 - tune.wet;
    const wet = context.createGain();
    wet.gain.value = tune.wet;
    const hall = context.createConvolver();
    hall.buffer = hallOf(context, tune.decay, rng);
    this.tone.connect(dry).connect(this.fader);
    this.tone.connect(hall).connect(wet).connect(this.fader);
  }

  /** Places the tune's chords that start before `until`; `begins` hears of each and answers how long it lasts. */
  schedule(until: number, begins: (played: number, at: number) => number): void {
    for (const event of planTune(this.tune, this.state, until, this.rng, begins)) this.play(event);
    this.end = this.state.chord;
  }

  get id(): string {
    return this.tune.id;
  }

  get done(): boolean {
    return tuneDone(this.tune, this.state);
  }

  play(event: MusicEvent): void {
    // after the timer was held back a long while (a hidden tab), the missed notes are let go rather than played at once
    if (event.at + (event.kind === 'hum' ? event.length : 0) < this.context.currentTime - LATE_S) return;
    const at = Math.max(event.at, this.context.currentTime);
    if (event.kind === 'note') {
      const sample = nearestSample(event.midi);
      const buffer = this.samples.get(sample);
      if (!buffer) return;
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate(event.midi, sample);
      const gain = this.context.createGain();
      gain.gain.value = event.velocity * pianoTrim(sample);
      const pan = this.context.createStereoPanner();
      // low notes a little left, high ones a little right, as at the piano
      pan.pan.value = Math.max(-0.6, Math.min(0.6, (event.midi - 66) / 30));
      source.connect(gain).connect(pan).connect(this.tone);
      // each note fades on its own, as with the pedal down
      const fade = at + 3 + this.rng() * 2;
      gain.gain.setTargetAtTime(0, fade, 1.2);
      this.start(source, at, fade + 7, pan);
      return;
    }
    // the hum: a sine on the bass, a second a breath off it so the two beat slowly, and a soft octave. It rises as the one
    // before falls, so the bass never thins out where the chord changes
    const hz = 440 * 2 ** ((event.midi - 69) / 12);
    const swell = Math.min(HUM_SWELL_S, event.length / 3);
    for (const [mult, level, detune] of [[1, 0.05, 0], [1, 0.03, 0.4], [2, 0.015, -0.3]] as const) {
      const osc = this.context.createOscillator();
      osc.frequency.value = hz * mult + detune;
      const gain = this.context.createGain();
      const top = level * this.tune.hum;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(top, at + swell);
      gain.gain.setValueAtTime(top, at + event.length);
      gain.gain.linearRampToValueAtTime(0, at + event.length + swell);
      const low = this.context.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 300;
      osc.connect(gain).connect(low).connect(this.fader);
      this.start(osc, at, at + event.length + swell + 0.2, low);
    }
  }

  private start(source: AudioScheduledSourceNode, at: number, stop: number, last: AudioNode): void {
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      last.disconnect();
    };
    source.start(at);
    source.stop(stop);
  }

  /** Fades out over `seconds` from time `at` on. */
  fadeFrom(at: number, seconds: number): void {
    this.fader.gain.setValueAtTime(1, at);
    this.fader.gain.linearRampToValueAtTime(0, at + seconds);
  }

  /** Fades out over `seconds`, stops every sound and lets the tune's nodes go. */
  fadeOut(seconds: number): void {
    const now = this.context.currentTime;
    this.fader.gain.cancelScheduledValues(now);
    this.fader.gain.setValueAtTime(this.fader.gain.value, now);
    this.fader.gain.linearRampToValueAtTime(0, now + seconds);
    for (const source of this.sources) source.stop(now + seconds + 0.05);
    setTimeout(() => this.dispose(), (seconds + 0.2) * 1000);
  }

  /** Lets the tune's hall, tone and fader go, once nothing of it sounds any more. */
  dispose(): void {
    this.fader.disconnect();
  }
}

export interface MusicPlayerOptions {
  /** Every tune there is. */
  tunes: readonly Tune[];
  /** The piano's samples, fetched the first time a tune is to play: one encoded file for each sampled key. */
  sample: (midi: number) => Promise<ArrayBuffer>;
  /** The characters' voices, and an instrument's recordings, fetched the first time its character is there (none: no voices). */
  voices?: readonly SceneVoice[];
  /** Makes up the figures of the characters who have tunes of their own (ft_1_82); without it all play the written ones. */
  hum?: Hum | undefined;
  /** How much of its music a character plays for this student (ft_1_82 rule 25); all of it without. */
  playingOf?: ((character: string) => Playing | undefined) | undefined;
  voiceSample?: (instrument: VoiceInstrument, midi: number) => Promise<ArrayBuffer>;
  /** Where the music goes; the context's speakers by default. */
  output?: AudioNode;
  rng?: Rng;
  /** Top the plan up on a timer (live play). Off for an offline render, which calls `tick` itself. */
  live?: boolean;
}

/** The music of the whole game: the time of day's tunes one after another with quiet between, while a screen with music shows. */
export class MusicPlayer implements MusicSound {
  private readonly master: GainNode;
  private readonly rng: Rng;
  /** Reads the time of day and the wind now, while a screen with music shows; null on one without. */
  private place: (() => PlaceNow) | null = null;
  private level = 0;
  private current: TuneVoice | TogetherVoice | null = null;
  /** When the last screen with music was left, and what played there; and the two chords that lead into a piece. */
  private left: { readonly at: number; readonly voice: TuneVoice | TogetherVoice | null } | null = null;
  private lead: { readonly voice: TuneVoice; readonly home: Home } | null = null;
  /** The band's tunes played so far, oldest first, and how many of the last were theirs in a row: they take turns with the quiet ones. */
  private readonly bandHeard: string[] = [];
  private bandRow = 0;
  /** How many of theirs in a row the last one of them allows. */
  private bandMost = 1;
  /** Since when an instrument of theirs is waited for. */
  private fetching: number | null = null;
  /** The tune that waits for its instruments, and for whom it was made. */
  private fetchedFor: { readonly tune: MeetingTune; readonly who: string } | null = null;
  /** The ids of the tunes played so far, oldest first, so each time of day goes through all its tunes before one again. */
  private readonly heard: string[] = [];
  /** No tune starts before this time on the audio clock (a rest between two, or the wait when a screen opens). */
  private waitUntil = 0;
  private samples: Map<number, AudioBuffer> | null = null;
  private loading: Promise<Map<number, AudioBuffer>> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly players: ScenePlayers;
  private readonly turns = startVoices();
  /** Each character's last phrases: which tune of its own, or null for one it made up, and when the first note sounds. */
  private readonly tunes = new Map<string, readonly { readonly tune: string | null; readonly at: number }[]>();
  /** What the student has played last and nobody has answered yet, and until when an answer still is one. */
  private asked: { readonly phrase: Phrase; readonly until: number } | null = null;
  /** Whether somebody with a voice stands here, and since when they wait to be heard; null once they were, or while nobody is here. */
  private voiced = false;
  private came: number | null = null;
  /** Reads who is in the scene now; null while somebody talks there. */
  private present: () => readonly string[] | null = () => [];
  /** Who was here before somebody began to talk: a tune of the band goes on unheard meanwhile. */
  private lastPresent: readonly string[] = [];
  /** Until when whoever plays goes on unseen, while the student walks from one screen to the next; null once it is known who is heard there. */
  private followed: number | null = null;
  /** Reads where those present play and how it is heard here, and the place whose music sounds now. */
  private from: () => Heard | null = () => null;
  private source: string | null = null;
  /** How far off they sound: their highest tones and their loudness. */
  private readonly air: BiquadFilterNode;
  private readonly distance: GainNode;
  /** What was set of them last. */
  private far: Pick<Heard, 'level' | 'toneHz'> = heardHere('');
  /** Counts the places that were given without a name: each is another one. */
  private unnamed = 0;
  /** What those of the student's band who are there play together. */
  private together: Together | undefined;

  constructor(private readonly context: BaseAudioContext, private readonly options: MusicPlayerOptions) {
    this.rng = options.rng ?? Math.random;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(options.output ?? context.destination);
    this.air = context.createBiquadFilter();
    this.air.type = 'lowpass';
    this.air.Q.value = 0;
    this.air.frequency.value = heardHere('').toneHz;
    this.players = new ScenePlayers(context, this.air, options.voiceSample ?? (() => Promise.reject(new Error('no voices'))), this.rng);
    this.distance = context.createGain();
    this.air.connect(this.distance).connect(this.master);
  }

  /** The time of day whose music plays now, or null where a screen has none (for tests and the debug page). */
  get phaseShown(): SkyPhase | null {
    return this.place?.().phase ?? null;
  }

  /** The tune playing now, if any (for tests and the debug page). */
  get tune(): string | null {
    return this.current?.id ?? null;
  }

  /** Who the scene says is there now, null while somebody talks, for the tests. */
  get whoIsHere(): readonly string[] | null {
    return this.present();
  }

  /** The key of the piece it led into last, until the student plays, for the tests. */
  get ledInto(): Home | null {
    return this.lead?.home ?? null;
  }

  /** Who is heard at this moment (ft_1_24.AC12). */
  get playingNow(): string | null {
    return this.level === 0 ? null : this.players.sounding;
  }

  /** Whether `character` is heard at this moment, also one of several who play together. */
  plays(character: string): boolean {
    return this.level > 0 && this.players.sounds(character);
  }

  /** Who has played something made up from tunes of its own (ft_1_82), for the tests. */
  get hummed(): readonly string[] {
    return [...this.turns.said.keys()];
  }

  /** Whether the student has played something nobody has answered yet, for the tests. */
  get owesAnswer(): boolean {
    return this.asked !== null;
  }

  /** Whether the voices are silent because somebody talks, for the tests. */
  get voicesHushed(): boolean {
    return this.players.silent;
  }

  /**
   * Music from now on, of the time of day `place` reads when each tune begins, or none (null): left for a screen without
   * music, the tune playing fades out; back on one, a tune begins a moment later. The tune playing is never cut by a new
   * hour: it ends, and the next is of the new hour.
   */
  play(place: (() => PlaceNow) | null): void {
    const was = this.place;
    this.place = place;
    if (place !== null) this.endLead(FADE_S);
    if (place === null) {
      this.giveWay();
      if (was !== null) this.left = { at: this.context.currentTime, voice: this.current };
      this.current?.fadeOut(FADE_S);
      this.current = null;
      this.players.stop(FADE_S);
      // with no music heard at all nobody's goes on: whoever is there afterwards begins anew
      this.source = null;
      this.voiced = false;
      this.bandRow = 0;
    } else if (was === null) this.waitUntil = this.context.currentTime + FIRST_WAIT_S;
    this.follow();
  }

  leadInto(home: Home): void {
    const now = this.context.currentTime, { left, samples } = this;
    this.left = null;
    // nobody hears it, or nothing of the piano is fetched yet: nothing is waited for
    if (this.place !== null || !left || now - left.at > LEFT_JUST_NOW_S || this.level === 0 || !samples) return;
    left.voice?.fadeOut(GIVES_WAY_S);
    this.players.stop(GIVES_WAY_S);
    const like = this.options.tunes.find((t) => t.id === this.heard.at(-1)) ?? this.options.tunes[0]!;
    const voice = new TuneVoice(this.context, like, samples, this.master, now, this.rng);
    for (const event of leadIn(home, now + LEAD_AFTER_S)) voice.play(event);
    voice.fadeFrom(now + LEAD_AFTER_S + LEAD_IN.home + LEAD_IN.holds, LEAD_IN.fades);
    this.lead = { voice, home };
  }

  giveWay(): void {
    this.endLead(GIVES_WAY_S / 2);
  }

  private endLead(seconds: number): void {
    this.lead?.voice.fadeOut(seconds);
    this.lead = null;
  }

  /** Who adds a voice to the music (ft_1_41.AC6): read as each chord begins; null while somebody talks, when every voice is silent. `together` is asked what those among them play together (ft_1_82 rule 17), `from` where they are heard from. Set as a screen opens: whoever was playing goes on if their place is heard here too, and fades out if not. */
  setPresent(present: () => readonly string[] | null, together?: Together, from?: () => Heard | null): void {
    if (this.followed === null) this.lastPresent = this.present() ?? this.lastPresent;
    this.together = together;
    this.present = present;
    const here = heardHere(`unnamed ${++this.unnamed}`);
    this.from = from ?? (() => here);
    if (from) this.followed = this.context.currentTime + FOLLOW_S;
    else this.moveTo(here);
  }

  /** The music heard is another place's from now on: whoever was playing fades out. */
  private moveTo(heard: Heard | null): void {
    this.source = heard?.at ?? null;
    this.followed = null;
    if (heard) this.hearAt(heard, 0);
    if (this.players.busy) this.players.stop(FADE_S);
    if (this.current instanceof TogetherVoice) {
      this.current = null;
      this.waitUntil = this.context.currentTime + FIRST_WAIT_S;
    }
    this.voiced = false;
    // they have not played to the student here yet, and owe the piano no turns
    this.bandRow = this.turns.run = this.turns.pause = 0;
    this.fetching = null;
    this.lastPresent = [];
  }

  /** As near as `heard` has it, reached over `seconds`; what fades out behind the student is let go first. */
  private hearAt({ level, toneHz }: Heard, seconds: number): void {
    if (this.far.level === level && this.far.toneHz === toneHz) return;
    this.far = { level, toneHz };
    const start = this.context.currentTime + (seconds === 0 && this.players.busy ? FADE_S : 0);
    for (const [param, to] of [[this.distance.gain, level], [this.air.frequency, toneHz]] as const) {
      param.cancelScheduledValues(start);
      param.setValueAtTime(param.value, start);
      param.linearRampToValueAtTime(to, start + Math.max(0.05, seconds));
    }
  }

  /** Who is heard: those present, or those who were while it is not yet known who is heard on the screen just opened. */
  private get here(): readonly string[] | null {
    return this.followed === null ? this.present() : this.lastPresent;
  }

  /** Finds out whose music is heard now: the same place's goes on, nearer or farther; another's begins anew. */
  private listen(now: number): void {
    // somebody talks: nobody has left
    if (this.present() === null) return;
    const heard = this.from();
    if (heard?.at === this.source && heard) {
      this.followed = null;
      this.hearAt(heard, WALK_S);
    } else if (heard || (this.followed !== null && now >= this.followed)) this.moveTo(heard);
    else if (this.followed === null) this.source = null;
  }

  /** The next of those present who can answers `phrase`, unless a minute goes by first; between two tunes it brings the next one sooner. */
  answer(phrase: Phrase): void {
    this.asked = { phrase, until: this.context.currentTime + ANSWER_S };
  }

  /** Whether the student waits for an answer at `now` that somebody here could give. */
  private owes(now: number): boolean {
    return this.asked !== null && now < this.asked.until && (this.here?.length ?? 0) > 0;
  }

  /** Somebody with a voice is here where nobody was: they are heard soon (ft_1_41.AC7), so a chord that would still go on long gives way to another tune. */
  private notice(now: number): void {
    const present = this.here;
    if (!present) return;
    const here = (this.options.voices ?? []).filter((v) => present.includes(v.character)), voiced = here.length > 0;
    // fetched as they are met, not with the first chord, which would pass without them
    if (this.level > 0) for (const { instrument } of here) void this.players.load(instrument);
    if (voiced === this.voiced) return;
    this.voiced = voiced;
    this.came = voiced ? now : null;
    if (!voiced || !(this.current instanceof TuneVoice)) return;
    // those who play together begin soon, and a quiet tune does not go on over them
    const tune = this.level > 0 && this.place ? this.together?.(present, this.place(), this.bandHeard, this.rng) : null;
    if (tune) {
      this.current.fadeOut(FADE_S);
      this.current = null;
      this.waitUntil = now + FIRST_WAIT_S;
      this.fetchedFor = { tune, who: present.join() };
      return;
    }
    // a tune begins with a chord of the piano alone: the one after this if this one is at its end, or if another is begun at once
    const alone = phraseSeconds(this.current.tune);
    if (this.current.end + (this.current.done ? alone : 0) > now + FIRST_WAIT_S + alone) {
      this.current.fadeOut(FADE_S);
      this.current = null;
      this.waitUntil = now + FIRST_WAIT_S;
    }
  }

  /** Whether the next tune is waited for at `now`, so that no quiet is kept: by the student for an answer, or by somebody who came and was not heard yet. */
  private awaited(now: number): boolean {
    return this.owes(now) || (this.came !== null && now >= this.came + FIRST_WAIT_S);
  }

  /** The tune of its own `character` was heard playing just now, by id; null for a phrase it made up, one still to come or one of a while ago. */
  tuneOf(character: string): string | null {
    const now = this.context.currentTime;
    return this.tunes.get(character)?.filter(({ at }) => at <= now && now - at < JUST_HEARD_S).at(-1)?.tune ?? null;
  }

  /** The overall loudness, 0 to 1, reached smoothly over `seconds`. */
  setLevel(level: number, seconds: number = LEVEL_S): void {
    this.level = Math.max(0, Math.min(1, level));
    // the student plays: what led into the key is over, and does not come back
    if (this.level === 0) this.endLead(seconds);
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(this.level * MASTER, now + seconds);
    this.follow();
  }

  /** Loads the piano's samples once; resolves to them, by key, when they are in (a file that fails is left out). */
  ready(): Promise<Map<number, AudioBuffer>> {
    this.loading ??= (async () => {
      const samples = new Map<number, AudioBuffer>();
      await Promise.all(SAMPLE_MIDIS.filter((m) => m >= LOWEST_NOTE - 2).map(async (midi) => {
        try {
          samples.set(midi, await this.context.decodeAudioData(await this.options.sample(midi)));
        } catch {
          // a missing key: its neighbours play it, a little further off pitch, or the note is left out
        }
      }));
      this.samples = samples;
      return samples;
    })();
    return this.loading;
  }

  /**
   * One step at time `now` (s): the tune playing gets its chords up to `now + AHEAD_S`; once it has rung out, a rest; after
   * the rest, the next tune. An offline render calls this itself through the render's length.
   */
  tick(now: number = this.context.currentTime): void {
    if (this.place === null) return;
    this.listen(now);
    this.players.hush(this.present() === null);
    this.notice(now);
    // the student has just played something: they leave their tune, unheard still, and one of them answers
    if (this.current instanceof TogetherVoice && this.owes(now)) {
      this.current.fadeOut(LEVEL_S);
      this.current = null;
    }
    if (this.current) {
      this.goOn(this.current, now);
      if (this.current.done && now >= this.current.end && this.awaited(now)) {
        this.current.fadeOut(FADE_S);
        this.current = null;
      } else if (this.current instanceof TogetherVoice && this.current.done && this.bandRow < this.current.row && this.present() !== null && now >= this.current.end) {
        // the next of theirs follows, with no quiet between
        this.waitUntil = now + (this.current.rest ?? ROW_REST_S);
        this.current = null;
      } else if (this.current.done && now >= this.current.end + RING_S) {
        this.current.dispose();
        this.current = null;
        const { least, most } = this.voiced ? COMPANY_REST_S : REST_S;
        this.waitUntil = now + least + this.rng() * (most - least);
      }
      return;
    }
    // a muted player starts nothing, and nothing is fetched for it
    if (this.level === 0 || (now < this.waitUntil && !this.awaited(now))) return;
    if (!this.samples) {
      void this.ready();
      return;
    }
    if (this.meet(now) || this.fetching !== null) return;
    const tune = nextTune(this.options.tunes, this.place().phase, this.heard, this.rng);
    if (!tune) return;
    this.heard.push(tune.id);
    if (this.heard.length > 64) this.heard.splice(0, this.heard.length - 64);
    this.came = null;
    this.bandRow = 0;
    this.current = new TuneVoice(this.context, tune, this.samples, this.master, now, this.rng);
    this.current.paced = this.voiced;
    this.goOn(this.current, now);
  }

  /** Two or more of the student's band stand here: every other tune is one they play together, or more of them in a row (`MeetingTune.row`). Whether one began at `now`. */
  private meet(now: number): boolean {
    const present = this.here, place = this.place?.(), since = this.fetching ?? now, waiting = this.fetchedFor;
    this.fetching = this.fetchedFor = null;
    if (!present || !place || this.owes(now) || (this.bandRow > 0 && this.bandRow >= this.bandMost)) return false;
    // asked once, for a jam takes time to make: the same tune waits for its instruments while the same ones are here
    const tune = waiting?.who === present.join() ? waiting.tune : this.together?.(present, place, this.bandHeard, this.rng);
    if (!tune) return false;
    const missing = [...new Set(tune.stretches.flatMap(({ plays }) => plays.map((p) => p.instrument)))].filter((i) => !this.players.has(i));
    if (missing.length > 0) {
      for (const instrument of missing) void this.players.load(instrument);
      // one still on its way after that is heard the next time
      if (now - since < FETCH_WAIT_S) {
        this.fetching = since;
        this.fetchedFor = { tune, who: present.join() };
      }
      return false;
    }
    this.bandHeard.push(tune.id);
    this.bandRow++;
    this.bandMost = tune.row ?? 1;
    this.came = null;
    this.current = new TogetherVoice(tune, this.players, now + TOGETHER_LEAD_S);
    this.goOn(this.current, now);
    return true;
  }

  /** `character` begins at `at` to play `tune` of its own, or something it made up. */
  private noteTune(character: string, tune: string | null, at: number): void {
    this.tunes.set(character, [...(this.tunes.get(character) ?? []).slice(-2), { tune, at }]);
  }

  private goOn(voice: TuneVoice | TogetherVoice, now: number): void {
    if (voice instanceof TogetherVoice) {
      const present = this.here ?? this.lastPresent;
      this.lastPresent = present;
      for (const { character, tune, at } of voice.schedule(now + AHEAD_S, present)) this.noteTune(character, tune, at);
      return;
    }
    voice.schedule(now + AHEAD_S, (played, at) => this.sing(voice, played, at));
  }

  /** The voices of those present over one chord, and how long it lasts; an instrument not heard before is fetched, and joins at a later chord. */
  private sing(voice: TuneVoice, played: number, at: number): number {
    const { tune } = voice;
    const present = this.here;
    const here = (this.options.voices ?? []).filter((v) => present?.includes(v.character));
    // somebody talks, or the student plays: nothing is fetched, no turn is used up, and the voices come back with the next phrase
    if (here.length > 0 && this.level === 0) return UNHEARD_S;
    if (!present) return phraseSeconds(tune);
    // where somebody was just met the chords stay short, so that the next one met need not wait
    if (here.length === 0) return voice.paced ? phraseSeconds(tune) : tune.chordSeconds;
    const student = this.asked && at < this.asked.until ? this.asked.phrase : undefined;
    const { seconds, turn, joins, answered } = planVoices(tune, played, at, present, here, this.turns, this.rng, { ready: (instrument) => this.players.has(instrument), hum: this.options.hum, now: this.place?.(), student, playingOf: this.options.playingOf });
    // nobody plays along with a phrase that came too late to be played
    const sounds = turn !== null && this.players.play(turn);
    if (sounds && joins) this.players.play(joins);
    if (sounds && answered && student) this.asked = null;
    if (sounds) {
      voice.paced = true;
      this.came = null;
    }
    if (turn) this.noteTune(turn.character, turn.tune ?? null, turn.notes[0]!.at);
    return seconds;
  }

  private follow(): void {
    if (this.options.live === false) return;
    const wanted = this.place !== null;
    if (wanted && this.timer === null) {
      this.timer = setInterval(() => this.tick(), TOP_UP_MS);
    } else if (!wanted && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
