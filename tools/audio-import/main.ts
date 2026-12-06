import { pickNotes, SAMPLE_RATE, type AudioNote } from '../../src/core/import/audioNotes';
import { beatsAt, draftFrom, guessGrid, guessKey, secondsAt, studioDraft, type AudioDraft, type Grid } from '../../src/core/import/audioPiece';
import { leadLine, LEAD_DEFAULTS, type LeadNote } from '../../src/core/import/melody';
import { checkOf, ownPieceFile, SOURCES } from '../../src/core/import/studio';
import { midiToSpelling } from '../../src/core/chart/pitch';
import { keyName } from '../../src/core/editor/key';
import { noteLabel } from '../../src/core/text/noteName';
import { decodeAudio, readAudio, type Reading } from '../../src/io/audio/transcribe';

/**
 * The audio import utility (`npm run audio-import`, ft_Y_23, experimental), a program of its own beside the game: the import studio's audio source. Drop a recording, see the
 * notes the model heard, the lead line chosen from them and the draft as it would be written (bar lines drawn over the
 * recording, d286), correct the tempo, the first beat, the meter, swing, the range and the key, listen to the recording and the
 * draft, and download an own piece file for the piece maker's Import. The file is read in this browser and never leaves the
 * computer; nothing is saved until the download.
 */

const DIM = '#9a9ab8';
const PX_PER_SECOND = 70;
const HEIGHT = 340;
const LOW = 36;
const HIGH = 96;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (css) node.style.cssText = css;
  if (text) node.textContent = text;
  return node;
}

function field(label: string, input: HTMLElement, testid: string): HTMLLabelElement {
  input.dataset.testid = testid;
  const wrap = el('label', 'margin-right:14px;white-space:nowrap');
  wrap.append(`${label} `, input);
  return wrap;
}

const num = (value: number, step: number, min: number, max: number, width = 70) =>
  Object.assign(el('input', `width:${width}px`), { type: 'number', value: String(value), step: String(step), min: String(min), max: String(max) });

const nameOf = (midi: number) => {
  const s = midiToSpelling(midi);
  return `${noteLabel(s, 'B')}${s.octave}`;
};

interface State {
  samples: Float32Array;
  reading: Reading;
  picked: AudioNote[];
  leads: LeadNote[];
  draft: AudioDraft;
  grid: Grid;
}

async function start(): Promise<void> {
  document.title = 'Pianor: a piece from a recording';
  document.body.style.cssText = 'margin:0;background:#1b1b2f;color:#eee;font:13px monospace;padding:16px';
  const hint = el('div', `color:${DIM}`, 'Experimental. Drop a recording (mp3, wav, ogg, m4a or flac). It is read in this browser with the Basic Pitch model and never leaves the computer. The draft is the lead line only (the tune), in the right hand; check it against the recording before you keep it.');
  const file = Object.assign(el('input', 'margin:8px 0;display:block'), { type: 'file', accept: SOURCES.audio.extensions.join(',') });
  file.dataset.testid = 'audio-file';
  const status = el('div', `color:${DIM};margin:4px 0`);
  status.dataset.testid = 'audio-status';
  const title = Object.assign(el('input', 'width:200px'), { value: 'A recording' });
  const bpm = num(120, 0.1, 30, 500, 80);
  const offset = num(0, 0.01, -60, 600, 80);
  const beats = Object.assign(el('select'), { innerHTML: '<option>4</option><option>3</option><option>2</option>' });
  const swing = Object.assign(el('input'), { type: 'checkbox' });
  const low = num(LEAD_DEFAULTS.lowMidi, 1, 21, 108, 56);
  const high = num(LEAD_DEFAULTS.highMidi, 1, 21, 108, 56);
  const strict = Object.assign(el('input', 'width:90px;vertical-align:middle'), { type: 'range', min: '0.2', max: '0.9', step: '0.05', value: '0.5' });
  const share = num(LEAD_DEFAULTS.strongShare, 0.05, 0.3, 1, 56);
  const key = el('select');
  for (let fifths = -7; fifths <= 7; fifths++) for (const mode of ['major', 'minor'] as const) key.append(Object.assign(el('option'), { value: `${fifths}:${mode}`, textContent: keyName(fifths, mode, 'B') }));
  const back = el('button', '', '◀ beat');
  const forward = el('button', '', 'beat ▶');
  const controls = el('div', 'margin:8px 0;line-height:2');
  controls.append(
    field('title', title, 'audio-title'), field('beats a minute', bpm, 'audio-bpm'), field('first beat at (s)', offset, 'audio-offset'), back, ' ', forward, ' ',
    field('meter', beats, 'audio-beats'), field('swing', swing, 'audio-swing'), el('br'),
    field('lowest note', low, 'audio-low'), field('highest note', high, 'audio-high'), field('onset strictness', strict, 'audio-strict'), field('lead share', share, 'audio-share'), field('key', key, 'audio-key'),
  );
  controls.hidden = true;
  const scroller = el('div', 'overflow-x:auto;border:1px solid #444;background:#12121f;margin:8px 0');
  const canvas = el('canvas');
  canvas.dataset.testid = 'audio-roll';
  scroller.append(canvas);
  scroller.hidden = true;
  const play = el('button', '', 'Play the recording');
  const playDraft = el('button', '', 'Play the draft');
  const stop = el('button', '', 'Stop');
  const download = el('button', '', 'Download the piece file');
  download.dataset.testid = 'audio-download';
  const buttons = el('div', 'margin:6px 0');
  buttons.append(play, ' ', playDraft, ' ', stop, ' ', download);
  buttons.hidden = true;
  const summary = el('pre', `color:${DIM};white-space:pre-wrap`);
  summary.dataset.testid = 'audio-summary';
  const heard = el('pre', `color:${DIM};white-space:pre-wrap`);
  heard.dataset.testid = 'audio-heard';
  const heardBox = el('details');
  heardBox.append(el('summary', '', 'The notes the model heard (start, end, note, strength)'), heard);
  document.body.append(el('h2', 'margin:0 0 6px', 'A piece from a recording'), hint, file, status, controls, scroller, buttons, summary, heardBox);

  let state: State | null = null;
  let context: AudioContext | null = null;
  let sources: AudioScheduledSourceNode[] = [];

  const gridOf = (): Grid => ({ bpm: Number(bpm.value) || 120, offset: Number(offset.value) || 0, beats: Number(beats.value) as Grid['beats'], swing: swing.checked });

  function rebuild(guess = false): void {
    if (!state) return;
    const picked = pickNotes(state.reading.note, state.reading.onset, { onsetThreshold: Number(strict.value) });
    const leads = leadLine(picked, { lowMidi: Number(low.value), highMidi: Number(high.value), strongShare: Number(share.value) });
    if (guess) {
      const g = guessGrid(leads, Number(beats.value) as Grid['beats']);
      if (g) {
        bpm.value = g.bpm.toFixed(1);
        offset.value = g.offset.toFixed(2);
      }
      const k = guessKey(leads);
      key.value = `${k.fifths}:${k.mode}`;
    }
    const grid = gridOf();
    const [fifths, mode] = key.value.split(':') as [string, 'major' | 'minor'];
    const draft = draftFrom(leads, grid, { title: title.value.trim() || 'A recording', fifths: Number(fifths), mode });
    state = { ...state, picked, leads, grid, draft };
    draw();
    const check = checkOf(studioDraft(draft, grid));
    const lines = [
      `${check.bars} bars at ♩=${draft.piece.bpm}, ${draft.piece.beats}/4, ${keyName(draft.piece.fifths, draft.piece.mode, 'B')}`,
      check.problemBars.length ? `bars with a note left out: ${check.problemBars.join(', ')}` : 'no bar has a note left out',
      `${draft.piece.notes.length} notes written from ${leads.length} lead notes (the model heard ${picked.length} notes in all)`,
      ...draft.dropped.map((d) => `left out: ${nameOf(d.midi)} at ${d.at.toFixed(2)} s, ${d.why}`),
    ];
    summary.textContent = lines.join('\n');
    heard.textContent = picked.map((n) => `${n.start.toFixed(3)} ${n.end.toFixed(3)} ${n.midi} ${n.strength.toFixed(2)}`).join('\n');
  }

  function draw(): void {
    if (!state) return;
    const { samples, picked, leads, grid, draft } = state;
    const seconds = samples.length / SAMPLE_RATE;
    canvas.width = Math.ceil(seconds * PX_PER_SECOND);
    canvas.height = HEIGHT;
    const g = canvas.getContext('2d')!;
    const x = (s: number) => s * PX_PER_SECOND;
    const y = (midi: number) => HEIGHT - 8 - ((midi - LOW) / (HIGH - LOW)) * (HEIGHT - 16);
    const step = HEIGHT / (HIGH - LOW);
    g.fillStyle = '#12121f';
    g.fillRect(0, 0, canvas.width, HEIGHT);
    // bars and beats of the grid
    const barBeats = grid.beats;
    for (let b = Math.floor(beatsAt(0, { ...grid, swing: false })); ; b++) {
      const t = secondsAt(b, { ...grid, swing: false });
      if (t > seconds) break;
      if (t < 0) continue;
      const bar = b >= 0 && b % barBeats === 0;
      g.strokeStyle = bar ? '#6a6a9a' : '#2a2a44';
      g.beginPath();
      g.moveTo(x(t), 0);
      g.lineTo(x(t), HEIGHT);
      g.stroke();
      if (bar) {
        g.fillStyle = '#8a8ab8';
        g.fillText(String(b / barBeats + 1), x(t) + 3, 10);
      }
    }
    // every note the model heard, faint; the lead line, blue; the draft as written, orange
    g.fillStyle = 'rgba(160,160,190,0.35)';
    for (const n of picked) g.fillRect(x(n.start), y(n.midi) - step / 2, Math.max(2, x(n.end - n.start)), step);
    g.fillStyle = '#4a8cff';
    for (const l of leads) g.fillRect(x(l.start), y(l.midi) - step / 2, Math.max(2, x(l.end - l.start)), step);
    g.strokeStyle = '#ffa030';
    g.lineWidth = 2;
    for (const s of draft.snapped) {
      const t0 = secondsAt(s.unit / 4, grid);
      const t1 = secondsAt((s.unit + s.units) / 4, grid);
      g.strokeRect(x(t0), y(s.midi) - step / 2 - 1, Math.max(2, x(t1 - t0)), step + 2);
    }
    g.fillStyle = '#ff5050';
    for (const d of draft.dropped) g.fillRect(x(d.at), 0, 2, 14);
    g.lineWidth = 1;
    scroller.hidden = false;
  }

  function stopAll(): void {
    for (const s of sources) {
      try { s.stop(); } catch { /* already stopped */ }
    }
    sources = [];
  }

  function audio(): AudioContext {
    context ??= new AudioContext();
    return context;
  }

  play.onclick = () => {
    if (!state) return;
    stopAll();
    const ctx = audio();
    const buffer = ctx.createBuffer(1, state.samples.length, SAMPLE_RATE);
    buffer.copyToChannel(state.samples as Float32Array<ArrayBuffer>, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0, scroller.scrollLeft / PX_PER_SECOND);
    sources = [source];
  };
  playDraft.onclick = () => {
    if (!state) return;
    stopAll();
    const ctx = audio();
    const playFrom = scroller.scrollLeft / PX_PER_SECOND;
    for (const s of state.draft.snapped) {
      const t0 = secondsAt(s.unit / 4, state.grid) - playFrom;
      const t1 = secondsAt((s.unit + s.units) / 4, state.grid) - playFrom;
      if (t1 <= 0) continue;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 440 * 2 ** ((s.midi - 69) / 12);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + Math.max(0, t0));
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + Math.max(0, t0) + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + Math.max(0, t0));
      osc.stop(ctx.currentTime + t1 + 0.05);
      sources.push(osc);
    }
  };
  stop.onclick = stopAll;
  download.onclick = () => {
    if (!state) return;
    const made = ownPieceFile(state.draft.piece, 'audio import');
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([made.text], { type: 'application/json' })), download: made.fileName });
    link.click();
    URL.revokeObjectURL(link.href);
    status.textContent = `Downloaded ${made.fileName}: in the piece maker choose Import and pick it.`;
  };
  for (const input of [title, bpm, offset, beats, swing, low, high, strict, share, key]) input.addEventListener('change', () => rebuild());
  back.onclick = () => {
    offset.value = String((Number(offset.value) - 60 / (Number(bpm.value) || 120)).toFixed(2));
    rebuild();
  };
  forward.onclick = () => {
    offset.value = String((Number(offset.value) + 60 / (Number(bpm.value) || 120)).toFixed(2));
    rebuild();
  };

  async function readFile(): Promise<void> {
    const chosen = file.files?.[0];
    if (!chosen) return;
    stopAll();
    try {
      status.textContent = 'Decoding…';
      const samples = await decodeAudio(await chosen.arrayBuffer());
      status.textContent = 'Reading the notes (the first time loads the model)…';
      const reading = await readAudio(samples, (share) => {
        status.textContent = `Reading the notes… ${Math.round(share * 100)}%`;
      });
      title.value = chosen.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 60) || 'A recording';
      state = { samples, reading, picked: [], leads: [], grid: gridOf(), draft: null as unknown as AudioDraft };
      controls.hidden = false;
      buttons.hidden = false;
      rebuild(true);
      status.textContent = `Read ${(samples.length / SAMPLE_RATE).toFixed(1)} s. Blue: the lead line. Orange: the draft. Grey: everything else the model heard. Red marks: left out.`;
    } catch (e) {
      status.textContent = `Not read: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  file.addEventListener('change', () => void readFile());
}

void start();
