import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny';
import type { InputAudioTrack } from 'mediabunny';
import { SAMPLE_RATE } from './encoder';
import { MediaError } from './errors';

const MAX_SOUND_BYTES = 200 * 1024 * 1024;
const MAX_FULL_DECODE_BYTES = 60 * 1024 * 1024;

export interface Sound {
  duration: number;
  render: (start: number, length: number, volume?: number) => Promise<AudioBuffer>;
}

function mix(length: number, volume: number) {
  const ctx = new OfflineAudioContext(2, Math.ceil(length * SAMPLE_RATE), SAMPLE_RATE);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  const add = (buffer: AudioBuffer, when: number, offset: number) => {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(gain);
    node.start(when, offset);
  };
  return { add, finish: () => ctx.startRendering() };
}

function fromTrack(track: InputAudioTrack, duration: number): Sound {
  return {
    duration,
    async render(start, length, volume = 1) {
      const { add, finish } = mix(length, volume);
      for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(start, start + length)) {
        add(buffer, Math.max(0, timestamp - start), Math.max(0, start - timestamp));
      }
      return finish();
    },
  };
}

function fromBuffer(buffer: AudioBuffer): Sound {
  return {
    duration: buffer.duration,
    render(start, length, volume = 1) {
      const { add, finish } = mix(length, volume);
      add(buffer, 0, start);
      return finish();
    },
  };
}

/** Safari before version 26 has no AudioDecoder, so the whole file is decoded with Web Audio there. */
export async function soundFromTrack(track: InputAudioTrack, file: Blob): Promise<Sound | null> {
  if (await track.canDecode()) return fromTrack(track, await track.computeDuration());
  return decodeWhole(file);
}

async function decodeWhole(file: Blob): Promise<Sound | null> {
  if (file.size > MAX_FULL_DECODE_BYTES) return null;
  try {
    return fromBuffer(await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(await file.arrayBuffer()));
  } catch {
    return null;
  }
}

export async function openSound(file: Blob): Promise<Sound> {
  if (file.size > MAX_SOUND_BYTES) throw new MediaError('tooLarge');
  let sound: Sound | null = null;
  try {
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    const track = (await input.canRead()) ? await input.getPrimaryAudioTrack() : null;
    sound = track ? await soundFromTrack(track, file) : await decodeWhole(file);
  } catch (cause) {
    throw new MediaError('badSound', { cause });
  }
  if (!sound || !(sound.duration > 0)) throw new MediaError('badSound');
  return sound;
}
