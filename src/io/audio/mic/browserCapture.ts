import { MS_PER_SECOND } from '../../../core/chart';
import { CaptureError, type Capture } from './MicrophoneKeyboard';

/** Samples per chunk sent from the audio thread: 21 ms at 48 kHz, eight of the browser's 128-sample blocks. */
const CHUNK = 1024;

/**
 * The capture worklet, as source text: it runs on the browser's audio thread (like an audio interrupt: 128 samples at a
 * time, never blocking) and only gathers the first channel into chunks, each sent with the audio-clock time of its first
 * sample; a block with no input is one of zeros, so the time stays true and the listener sees the hole. A Blob URL keeps it one small string, with no separate file for the build to place.
 */
const WORKLET = `
class PianorCapture extends AudioWorkletProcessor {
  constructor() { super(); this.chunk = new Float32Array(${CHUNK}); this.nothing = new Float32Array(128); this.filled = 0; this.startTime = 0; }
  process(inputs) {
    const channel = (inputs[0] && inputs[0][0]) || this.nothing;
    for (let i = 0; i < channel.length; i++) {
      if (this.filled === 0) this.startTime = currentTime + i / sampleRate;
      this.chunk[this.filled++] = channel[i];
      if (this.filled === this.chunk.length) {
        this.port.postMessage({ samples: this.chunk, time: this.startTime }, [this.chunk.buffer]);
        this.chunk = new Float32Array(${CHUNK});
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor('pianor-capture', PianorCapture);
`;

const loaded = new WeakSet<BaseAudioContext>();

async function loadWorklet(context: AudioContext): Promise<void> {
  if (loaded.has(context)) return;
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  try {
    await context.audioWorklet.addModule(url);
    loaded.add(context);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Opens the microphone into the game's audio context (ft_Y_25). The browser's voice processing (echo cancellation, noise
 * suppression, automatic gain) is turned off: it is made for speech and would smear a piano's strikes and cut its held tones.
 * The time of each chunk is the audio clock's, the same clock as the song's (`AudioSongClock`).
 */
export async function openBrowserMicrophone(context: AudioContext, onSamples: (samples: Float32Array, startMs: number) => void): Promise<Capture> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || !('audioWorklet' in context)) throw new CaptureError('unsupported');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    throw new CaptureError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' ? 'unsupported' : 'failed');
  }
  try {
    await loadWorklet(context);
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    throw new CaptureError('failed');
  }
  let source: MediaStreamAudioSourceNode;
  let node: AudioWorkletNode;
  let silent: GainNode;
  try {
    source = context.createMediaStreamSource(stream);
    node = new AudioWorkletNode(context, 'pianor-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    // a node is only run while it leads to the speakers: through a silent gain, so nothing of the microphone is heard
    silent = context.createGain();
    silent.gain.value = 0;
    source.connect(node);
    node.connect(silent);
    silent.connect(context.destination);
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    throw new CaptureError('failed');
  }
  node.port.onmessage = (event: MessageEvent<{ samples: Float32Array; time: number }>) => onSamples(event.data.samples, event.data.time * MS_PER_SECOND);
  const track = stream.getAudioTracks()[0];
  return {
    label: track?.label || 'microphone',
    lateMs: ((track?.getSettings() as { latency?: number } | undefined)?.latency ?? 0) * MS_PER_SECOND,
    stop: () => {
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      silent.disconnect();
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}
