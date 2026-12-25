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
export const FPS = 30;
export const SAMPLE_RATE = 48000;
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
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', ...VIDEO, ...options });
  output.addVideoTrack(source, { frameRate: FPS });
  let timer = 0;
  const encode = async () => {
    await output.start();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#fff' : '#000';
      ctx.fillRect(0, 0, SIZE, SIZE);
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

export interface FrameSource {
  canvas: HTMLCanvasElement;
  paint: (time: number, index: number) => void | Promise<void>;
  options: VideoOptions;
}

export async function encodeMp4(
  duration: number,
  audio: AudioBuffer | null,
  frame?: FrameSource,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const audioSource = audio && new AudioBufferSource({ codec: 'aac', ...AUDIO });
  const videoSource =
    frame && new CanvasSource(frame.canvas, { codec: 'avc', keyFrameInterval: 1, ...VIDEO, ...frame.options });
  if (videoSource) output.addVideoTrack(videoSource, { frameRate: FPS });
  if (audioSource) output.addAudioTrack(audioSource);

  const addAudio = async () => {
    if (!audioSource || !audio) return;
    await audioSource.add(audio);
    audioSource.close();
  };
  const addVideo = async () => {
    if (!videoSource || !frame) return;
    const frames = Math.max(1, Math.round(duration * FPS));
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      await frame.paint(i / FPS, i);
      await videoSource.add(i / FPS, 1 / FPS);
    }
    videoSource.close();
  };
  try {
    await output.start();
    await Promise.all([addAudio(), addVideo()]);
    signal?.throwIfAborted();
    await output.finalize();
  } catch (error) {
    void output.cancel().catch(() => {});
    throw error;
  }
  return target.buffer!;
}
