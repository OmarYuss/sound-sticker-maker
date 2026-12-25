import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import type { InputAudioTrack, InputVideoTrack } from 'mediabunny';
import { MediaError } from './errors';

export const MAX_FILE_BYTES = 500 * 1024 * 1024;

export interface VideoSourceInfo {
  file: File;
  video: InputVideoTrack;
  audio: InputAudioTrack | null;
  width: number;
  height: number;
  duration: number;
}

export async function openVideo(file: File): Promise<VideoSourceInfo> {
  if (file.size > MAX_FILE_BYTES) throw new MediaError('tooLarge');
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  if (!(await input.canRead())) throw new MediaError('unsupported');
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new MediaError('noVideo');
    if (!(await video.canDecode())) throw new MediaError('undecodable');
    const audio = await input.getPrimaryAudioTrack();
    const [width, height, duration] = await Promise.all([
      video.getDisplayWidth(),
      video.getDisplayHeight(),
      video.computeDuration(),
    ]);
    return { file, video, audio: audio && (await audio.canDecode()) ? audio : null, width, height, duration };
  } catch (error) {
    throw error instanceof MediaError ? error : new MediaError('unsupported', { cause: error });
  }
}
