import { AudioBufferSink, CanvasSink } from 'mediabunny';
import type { InputAudioTrack } from 'mediabunny';
import { toPixels, type Crop } from './crop';
import { FPS, SAMPLE_RATE, SIZE, createCanvas, encodeMp4, findVideoOptions, setupAac } from './encoder';
import type { VideoOptions } from './encoder';
import { MediaError } from './errors';
import type { VideoSourceInfo } from './source';
import type { Trim } from './trim';

export interface ExportSettings {
  trim: Trim;
  crop: Crop;
  volume: number;
}

let encoders: Promise<VideoOptions | null> | undefined;

function prepareEncoders(): Promise<VideoOptions | null> {
  encoders ??= setupAac(false).then(() => findVideoOptions(() => {}));
  encoders.catch(() => (encoders = undefined));
  return encoders;
}

export function* frameTimes(trim: Trim): Generator<number> {
  const frames = Math.max(1, Math.round(trim.length * FPS));
  for (let i = 0; i < frames; i++) yield trim.start + i / FPS;
}

async function renderAudio(track: InputAudioTrack, { start, length }: Trim, volume: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(length * SAMPLE_RATE), SAMPLE_RATE);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(start, start + length)) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(gain);
    node.start(Math.max(0, timestamp - start), Math.max(0, start - timestamp));
  }
  return ctx.startRendering();
}

export async function exportVideo(
  source: VideoSourceInfo,
  { trim, crop, volume }: ExportSettings,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<File> {
  const options = await prepareEncoders();
  if (!options) throw new MediaError('noEncoder');
  signal.throwIfAborted();

  const canvas = createCanvas();
  const ctx = canvas.getContext('2d')!;
  const sink = new CanvasSink(source.video, {
    width: SIZE,
    height: SIZE,
    fit: 'fill',
    crop: toPixels(source, crop),
    poolSize: 2,
  });
  const frames = sink.canvasesAtTimestamps(frameTimes(trim));
  try {
    const audio = source.audio && volume > 0 ? await renderAudio(source.audio, trim, volume) : null;
    let painted = false;
    const buffer = await encodeMp4(
      trim.length,
      audio,
      {
        canvas,
        options,
        paint: async (time) => {
          const { value } = await frames.next();
          if (value) {
            ctx.drawImage(value.canvas, 0, 0);
            painted = true;
          }
          onProgress(time / trim.length);
        },
      },
      signal,
    );
    if (!painted) throw new Error('No frames decoded');
    return new File([buffer], 'sound-sticker.mp4', { type: 'video/mp4' });
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw new MediaError('exportFailed', { cause: error });
  } finally {
    void frames.return();
  }
}
