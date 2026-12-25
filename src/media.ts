import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  type VideoEncodingAdditionalOptions,
  canEncodeAudio,
} from 'mediabunny';

export const SIZE = 512;
const FPS = 30;
const SAMPLE_RATE = 48000;
const AUDIO = { numberOfChannels: 2, sampleRate: SAMPLE_RATE, quality: new Quality({ bitrate: 128_000 }) };
const VIDEO = { quality: new Quality({ bitrate: 1_500_000 }) };

export type AacEncoder = 'native' | 'wasm';

export type VideoOptions = Pick<VideoEncodingAdditionalOptions, 'fullCodecString' | 'hardwareAcceleration'>;

const TRIAL_TIMEOUT_MS = 4000;
const VIDEO_CANDIDATES: { name: string; options: VideoOptions }[] = [
  { name: 'default', options: {} },
  { name: 'high, software', options: { fullCodecString: 'avc1.64001e', hardwareAcceleration: 'prefer-software' } },
  { name: 'main', options: { fullCodecString: 'avc1.4d001e' } },
  { name: 'baseline', options: { fullCodecString: 'avc1.42e01e' } },
  { name: 'baseline, software', options: { fullCodecString: 'avc1.42e01e', hardwareAcceleration: 'prefer-software' } },
  { name: 'baseline, hardware', options: { fullCodecString: 'avc1.42e01e', hardwareAcceleration: 'prefer-hardware' } },
];

export async function setupAac(forceWasm: boolean): Promise<AacEncoder> {
  if (!forceWasm && (await canEncodeAudio('aac', AUDIO))) return 'native';
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
  registerAacEncoder();
  return 'wasm';
}

async function trialEncode(options: VideoOptions): Promise<void> {
  const canvas = createCanvas();
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', ...VIDEO, ...options });
  output.addVideoTrack(source, { frameRate: FPS });
  let timer = 0;
  const encode = async () => {
    await output.start();
    for (let i = 0; i < 5; i++) {
      draw(canvas, String(i), i / 5);
      await source.add(i / FPS, 1 / FPS);
    }
    await output.finalize();
  };
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('timed out')), TRIAL_TIMEOUT_MS);
  });
  try {
    await Promise.race([encode(), timeout]);
  } catch (error) {
    void output.cancel().catch(() => {});
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// Browsers can report a configuration as supported and still fail to start it.
export async function findVideoOptions(log: (line: string) => void): Promise<VideoOptions | null> {
  if (typeof VideoEncoder === 'undefined') {
    log('H.264: VideoEncoder is missing');
    return null;
  }
  for (const { name, options } of VIDEO_CANDIDATES) {
    try {
      await trialEncode(options);
      log(`H.264 ${name}: works`);
      return options;
    } catch (error) {
      log(`H.264 ${name}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return null;
}

export function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  return canvas;
}

export function draw(canvas: HTMLCanvasElement, label: string, progress = 0.5): void {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(56 + progress * (SIZE - 112), 420, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 180px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, SIZE / 2, 210);
}

export function renderNotes(seconds: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, seconds * SAMPLE_RATE, SAMPLE_RATE);
  const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  for (let i = 0; i < seconds; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 440 * 2 ** (scale[i % scale.length] / 12);
    gain.gain.setValueAtTime(0, i);
    gain.gain.linearRampToValueAtTime(0.7, i + 0.02);
    gain.gain.linearRampToValueAtTime(0, i + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start(i);
    osc.stop(i + 0.75);
  }
  return ctx.startRendering();
}

export async function encodeMp4(
  audio: AudioBuffer,
  frame?: { canvas: HTMLCanvasElement; paint: (time: number) => void; options: VideoOptions },
): Promise<ArrayBuffer> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const audioSource = new AudioBufferSource({ codec: 'aac', ...AUDIO });
  const videoSource = frame && new CanvasSource(frame.canvas, { codec: 'avc', keyFrameInterval: 1, ...VIDEO, ...frame.options });
  if (videoSource) output.addVideoTrack(videoSource, { frameRate: FPS });
  output.addAudioTrack(audioSource);

  await output.start();
  const addAudio = audioSource.add(audio).then(() => audioSource.close());
  const addVideo = async () => {
    if (!videoSource || !frame) return;
    const frames = Math.round(audio.duration * FPS);
    for (let i = 0; i < frames; i++) {
      frame.paint(i / FPS);
      await videoSource.add(i / FPS, 1 / FPS);
    }
    videoSource.close();
  };
  await Promise.all([addAudio, addVideo()]);
  await output.finalize();
  return target.buffer!;
}
