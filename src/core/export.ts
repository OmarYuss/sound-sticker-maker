import { CanvasSink } from 'mediabunny';
import { toPixels, type Crop } from './crop';
import { FPS, SIZE, createCanvas, encodeMp4, findVideoOptions, setupAac } from './encoder';
import type { VideoOptions } from './encoder';
import { MediaError } from './errors';
import type { Sound } from './sound';
import type { Visual } from './source';
import { drawText, loadFont, type TextOverlay } from './text';
import type { Trim } from './trim';

export interface ExportSettings {
  trim: Trim;
  crop: Crop;
  volume: number;
  sound: Sound | null;
  soundStart: number;
  text: TextOverlay;
}

type Paint = (time: number) => void | Promise<void>;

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

export function gifCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return {
    canvas,
    put: (pixels: Uint8ClampedArray<ArrayBuffer>) => ctx.putImageData(new ImageData(pixels, width, height), 0, 0),
  };
}

function createPainter(visual: Visual, canvas: HTMLCanvasElement, trim: Trim, crop: Crop) {
  const ctx = canvas.getContext('2d')!;
  const box = toPixels(visual, crop);
  const draw = (source: CanvasImageSource) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(source, box.left, box.top, box.width, box.height, 0, 0, SIZE, SIZE);
  };

  if (visual.kind === 'picture') {
    draw(visual.canvas);
    return { paint: (() => {}) as Paint, close: () => {} };
  }
  if (visual.kind === 'gif') {
    const { gif } = visual;
    const frame = gifCanvas(gif.width, gif.height);
    let first = true;
    const paint: Paint = (time) => {
      if (!gif.seek(time) && !first) return;
      first = false;
      frame.put(gif.pixels);
      draw(frame.canvas);
    };
    return { paint, close: () => {} };
  }

  const sink = new CanvasSink(visual.track, { width: SIZE, height: SIZE, fit: 'fill', crop: box, poolSize: 2 });
  const frames = sink.canvasesAtTimestamps(frameTimes(trim));
  let painted = false;
  const paint: Paint = async () => {
    const { value, done } = await frames.next();
    if (value) {
      ctx.drawImage(value.canvas, 0, 0);
      painted = true;
    } else if (done && !painted) {
      throw new Error('No frames decoded');
    }
  };
  return { paint, close: () => void frames.return() };
}

export async function exportSticker(
  visual: Visual,
  { trim, crop, volume, sound, soundStart, text }: ExportSettings,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<File> {
  const options = await prepareEncoders();
  if (!options) throw new MediaError('noEncoder');
  signal.throwIfAborted();

  let close = () => {};
  try {
    const canvas = createCanvas();
    const ctx = canvas.getContext('2d')!;
    const picture = createCanvas();
    const caption = createCanvas();
    await loadFont(text.value);
    drawText(caption, text);
    const painter = createPainter(visual, picture, trim, crop);
    close = painter.close;
    const audio = sound && volume > 0 ? await sound.render(soundStart, trim.length, volume) : null;
    const paint: Paint = async (time) => {
      await painter.paint(time);
      ctx.drawImage(picture, 0, 0);
      ctx.drawImage(caption, 0, 0);
      onProgress(time / trim.length);
    };
    const buffer = await encodeMp4(trim.length, audio, { canvas, options, paint }, signal);
    return new File([buffer], 'sound-sticker.mp4', { type: 'video/mp4' });
  } catch (cause) {
    if (signal.aborted) throw signal.reason;
    throw new MediaError('exportFailed', { cause });
  } finally {
    close();
  }
}
