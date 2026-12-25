import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Crop } from '../core/crop';
import { SIZE } from '../core/encoder';
import type { Sound } from '../core/sound';
import type { Visual } from '../core/source';
import { drawText, loadFont, type TextLayout, type TextOverlay } from '../core/text';
import type { Trim } from '../core/trim';
import { useI18n } from '../i18n';
import { cropStyle } from './cropStyle';
import { Picture } from './Picture';
import { playBuffer, unlockAudio } from './player';
import { releaseVideo } from './releaseVideo';

const SETTLE_DELAY = 150;

interface Props {
  visual: Visual;
  url: string;
  trim: Trim;
  crop: Crop;
  volume: number;
  /** Sound played instead of the video's own. */
  sound: Sound | null;
  soundStart: number;
  text: TextOverlay;
  disabled: boolean;
  onText: (change: Partial<TextOverlay>) => void;
  onUnplayable: () => void;
  children?: ReactNode;
}

export function Stage(props: Props) {
  const { visual, url, trim, crop, volume, sound, soundStart, text, disabled, onText, onUnplayable } = props;
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLCanvasElement>(null);
  const textBox = useRef<TextLayout | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const showGif = useRef<(time: number) => void>(() => {});
  const voice = useRef<ReturnType<typeof playBuffer>>(null);
  const level = useRef(volume);
  const [playing, setPlaying] = useState(false);
  const { start, length } = trim;
  const setShowGif = useCallback((show: (time: number) => void) => (showGif.current = show), []);

  useEffect(() => {
    let stale = false;
    const draw = () => {
      if (!stale && caption.current) textBox.current = drawText(caption.current, text);
    };
    draw();
    void loadFont(text.value).then(draw);
    return () => {
      stale = true;
    };
  }, [text]);

  useEffect(() => {
    const element = video.current;
    return () => {
      if (element) releaseVideo(element);
    };
  }, []);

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
      if (stopped) return;
      let time = (performance.now() - began) / 1000;
      if (element) {
        time = element.currentTime - start;
        if (!element.seeking && (time >= length || time < -0.2 || element.ended)) {
          restart();
          if (element.paused) void element.play().catch(() => {});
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
      if (sound) {
        await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
        if (stopped) return;
        clip = await sound.render(soundStart, length);
        if (stopped) return;
      }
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

  function grab(event: PointerEvent<HTMLDivElement>) {
    const box = textBox.current;
    if (!box || disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    onText({ x: box.x / SIZE, y: box.y / SIZE });
    last.current = { x: event.clientX, y: event.clientY };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!last.current) return;
    const size = event.currentTarget.clientWidth;
    const inside = (value: number) => Math.min(1, Math.max(0, value));
    onText({
      x: inside(text.x + (event.clientX - last.current.x) / size),
      y: inside(text.y + (event.clientY - last.current.y) / size),
    });
    last.current = { x: event.clientX, y: event.clientY };
  }

  const drop = () => (last.current = null);
  const hasText = !!text.value.trim();
  const style = cropStyle(visual, crop);

  return (
    <div className="preview">
      <div
        className={`stage${hasText ? ' has-text' : ''}`}
        dir="ltr"
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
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
          <Picture visual={visual} style={style} onReady={setShowGif} />
        )}
        <canvas ref={caption} className="caption" width={SIZE} height={SIZE} />
        <div className="marker" ref={marker} />
      </div>
      {hasText && <p className="hint">{t('dragText')}</p>}
      <div className="pair">
        <button type="button" className="button" onClick={togglePlay} disabled={disabled}>
          {playing ? t('pause') : t('play')}
        </button>
        {props.children}
      </div>
    </div>
  );
}
