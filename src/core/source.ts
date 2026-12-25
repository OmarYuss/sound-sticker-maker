import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import type { InputVideoTrack } from 'mediabunny';
import { MediaError } from './errors';
import { GifAnimation } from './gif';
import { soundFromTrack, type Sound } from './sound';

const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const MAX_PICTURE_BYTES = 50 * 1024 * 1024;
const MAX_PICTURE_SIDE = 2048;

interface Base {
  file: File;
  width: number;
  height: number;
}

export interface VideoVisual extends Base {
  kind: 'video';
  track: InputVideoTrack;
  duration: number;
  sound: Sound | null;
  soundUnreadable: boolean;
}

export interface PictureVisual extends Base {
  kind: 'picture';
  canvas: HTMLCanvasElement;
}

export interface GifVisual extends Base {
  kind: 'gif';
  gif: GifAnimation;
}

export type Visual = VideoVisual | PictureVisual | GifVisual;

async function openVideo(file: File): Promise<VideoVisual> {
  if (file.size > MAX_VIDEO_BYTES) throw new MediaError('tooLarge');
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  if (!(await input.canRead())) throw new MediaError('unsupported');
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new MediaError('noVideo');
  if (!(await track.canDecode())) throw new MediaError('undecodable');
  const audio = await input.getPrimaryAudioTrack();
  const [width, height, duration, sound] = await Promise.all([
    track.getDisplayWidth(),
    track.getDisplayHeight(),
    track.computeDuration(),
    audio && soundFromTrack(audio, file),
  ]);
  return { kind: 'video', file, track, width, height, duration, sound, soundUnreadable: !!audio && !sound };
}

async function openPicture(file: File): Promise<PictureVisual> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_PICTURE_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((image.naturalWidth || 512) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || 512) * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { kind: 'picture', file, canvas, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function openVisual(file: File): Promise<Visual> {
  try {
    const magic = new TextDecoder().decode(await file.slice(0, 4).arrayBuffer());
    const isGif = magic === 'GIF8';
    if (!isGif && !file.type.startsWith('image/')) return await openVideo(file);
    if (file.size > MAX_PICTURE_BYTES) throw new MediaError('tooLarge');
    if (!isGif) return await openPicture(file);
    const gif = new GifAnimation(new Uint8Array(await file.arrayBuffer()));
    return { kind: 'gif', file, gif, width: gif.width, height: gif.height };
  } catch (cause) {
    throw cause instanceof MediaError ? cause : new MediaError('unsupported', { cause });
  }
}
