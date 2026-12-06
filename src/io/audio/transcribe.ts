import * as ort from 'onnxruntime-web/wasm';
import modelUrl from './basicPitch/nmp.onnx?url';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { joinWindows, PITCHES, SAMPLE_RATE, WINDOW_FRAMES, WINDOW_SAMPLES, windowAudio, type Posteriors } from '../../core/import/audioNotes';

/**
 * Reading a recording in the browser (ft_Y_23, experimental): decode the file, run the Basic Pitch model (Spotify, Apache-2.0,
 * 230 KB, in `basicPitch/`) with ONNX Runtime Web, and hand the answers to the pure note picking in `core/import/audioNotes`.
 * Nothing leaves the computer. Only the dev page imports this, so the runtime (about 15 MB of WebAssembly) is not in the game.
 */

/** The names the model's inputs and outputs have in the ONNX file. */
const INPUT = 'serving_default_input_2:0';
const NOTE = 'StatefulPartitionedCall:1';
const ONSET = 'StatefulPartitionedCall:2';

/** The file's audio as mono samples at the model's rate; the browser decodes mp3, wav, ogg, m4a and flac itself. */
export async function decodeAudio(bytes: ArrayBuffer): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buffer = await context.decodeAudioData(bytes.slice(0));
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i]! += channel[i]! / buffer.numberOfChannels;
  }
  return mono;
}

let session: Promise<ort.InferenceSession> | null = null;

function model(): Promise<ort.InferenceSession> {
  if (!session) {
    ort.env.wasm.numThreads = 1; // one thread needs no cross-origin isolation, which the game's pages do not have
    ort.env.wasm.wasmPaths = { wasm: wasmUrl };
    session = ort.InferenceSession.create(modelUrl);
    session.catch(() => {
      session = null;
    });
  }
  return session;
}

export interface Reading {
  note: Posteriors;
  onset: Posteriors;
}

/** Runs the model over the whole recording, window by window; `progress` is called with the share done, 0 to 1. */
export async function readAudio(samples: Float32Array, progress: (share: number) => void = () => {}): Promise<Reading> {
  const net = await model();
  const windows = windowAudio(samples);
  const notes: Float32Array[] = [];
  const onsets: Float32Array[] = [];
  for (const [i, window] of windows.entries()) {
    const out = await net.run({ [INPUT]: new ort.Tensor('float32', window, [1, WINDOW_SAMPLES, 1]) });
    notes.push(Float32Array.from(out[NOTE]!.data as Float32Array));
    onsets.push(Float32Array.from(out[ONSET]!.data as Float32Array));
    if (notes[i]!.length !== WINDOW_FRAMES * PITCHES) throw new Error('the model answered with an unexpected shape');
    progress((i + 1) / windows.length);
  }
  return { note: joinWindows(notes, samples.length), onset: joinWindows(onsets, samples.length) };
}
