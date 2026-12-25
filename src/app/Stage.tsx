import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { pan, toSquare, type Crop } from '../core/crop';
import { gifCanvas } from '../core/export';
import type { Sound } from '../core/sound';
import type { Visual } from '../core/source';
import type { Trim } from '../core/trim';
import { useI18n } from '../i18n';
import { playBuffer, unlockAudio } from './player';

interface Props {
  visual: Visual;
  url: string;
  trim: Trim;
  crop: Crop;
  volume: number;
  /** Sound played instead of the video's own. */
  sound: Sound | null;
  soundStart: number;
  disabled: boolean;
  onCrop: (crop: Crop) => void;
  onUnplayable: () => void;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-0.02, 0],
  ArrowRight: [0.02, 0],
  ArrowUp: [0, -0.02],
  ArrowDown: [0, 0.02],
};

export function Stage({ visual, url, trim, crop, volume, sound, soundStart, disabled, onCrop, onUnplayable }: Props) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const showGif = useRef<(time: number) => void>(() => {});
  const voice = useRef<ReturnType<typeof playBuffer>>(null);
  const level = useRef(volume);
  const [playing, setPlaying] = useState(false);
  const { left, top, side } = toSquare(visual, crop);
  const { start, length } = trim;

  useEffect(() => {
    if (visual.kind === 'video') return;
    let canvas: HTMLCanvasElement;
    if (visual.kind === 'picture') {
      canvas = visual.canvas;
    } else {
      const { gif } = visual;
      const frame = gifCanvas(gif.width, gif.height);
      canvas = frame.canvas;
      gif.seek(0);
      frame.put(gif.pixels);
      showGif.current = (time) => {
        if (gif.seek(time)) frame.put(gif.pixels);
      };
    }
    const holder = picture.current;
    holder?.replaceChildren(canvas);
    return () => {
      showGif.current = () => {};
      holder?.replaceChildren();
    };
  }, [visual]);

  useEffect(() => {
    if (video.current) video.current.currentTime = start;
  }, [start]);

  useEffect(() => {
    level.current = volume;
    if (video.current) video.current.volume = volume;
    voice.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (disabled) setPlaying(false);
  }, [disabled]);

  useEffect(() => {
    if (!playing) return;
    const element = video.current;
    let frame = 0;
    let stopped = false;
    let clip: AudioBuffer | null = null;
    let began = performance.now();

    const restart = () => {
      began = performance.now();
      if (element) element.currentTime = start;
      voice.current?.stop();
      voice.current = clip && playBuffer(clip, level.current);
    };
    const tick = () => {
      let time = (performance.now() - began) / 1000;
      if (element) {
        time = element.currentTime - start;
        if (!element.seeking && (time >= length || time < -0.2 || element.ended)) {
          restart();
          if (element.ended) void element.play().catch(() => {});
        }
      } else {
        if (time >= length) {
          restart();
          time = 0;
        }
        showGif.current(time);
      }
      if (marker.current) marker.current.style.transform = `scaleX(${Math.min(1, Math.max(0, time / length))})`;
      frame = requestAnimationFrame(tick);
    };
    const begin = async () => {
      if (sound) clip = await sound.render(soundStart, length);
      if (stopped) return;
      restart();
      if (element) await element.play();
      tick();
    };
    begin().catch(() => {
      if (!stopped) setPlaying(false);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      element?.pause();
      voice.current?.stop();
      voice.current = null;
    };
  }, [playing, start, length, sound, soundStart]);

  function togglePlay() {
    unlockAudio();
    // iPhone only allows playback that begins directly in the tap.
    if (!playing) void video.current?.play().catch(() => {});
    setPlaying(!playing);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!last.current || disabled) return;
    const size = event.currentTarget.clientWidth;
    onCrop(pan(visual, crop, (event.clientX - last.current.x) / size, (event.clientY - last.current.y) / size));
    last.current = { x: event.clientX, y: event.clientY };
  }

  function nudge(event: KeyboardEvent) {
    const step = ARROWS[event.key];
    if (!step || disabled) return;
    event.preventDefault();
    onCrop(pan(visual, crop, ...step));
  }

  const style = {
    width: `${(visual.width / side) * 100}%`,
    height: `${(visual.height / side) * 100}%`,
    left: `${(-left / side) * 100}%`,
    top: `${(-top / side) * 100}%`,
  };

  return (
    <div className="preview">
      <div
        className="stage"
        dir="ltr"
        tabIndex={0}
        role="group"
        aria-label={t('frame')}
        onKeyDown={nudge}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={move}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      >
        {visual.kind === 'video' ? (
          <video
            ref={video}
            className="picture"
            src={url}
            playsInline
            preload="auto"
            muted={!!sound}
            onLoadedMetadata={(event) => (event.currentTarget.currentTime = start)}
            onError={onUnplayable}
            style={style}
          />
        ) : (
          <div ref={picture} className="picture" style={style} />
        )}
        <div className="marker" ref={marker} />
      </div>
      <p className="hint">{t('frame')}</p>
      <button type="button" className="button" onClick={togglePlay} disabled={disabled}>
        {playing ? t('pause') : t('play')}
      </button>
    </div>
  );
}
