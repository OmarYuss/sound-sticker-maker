import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { pan, toSquare, type Crop } from '../core/crop';
import type { VideoSourceInfo } from '../core/source';
import type { Trim } from '../core/trim';
import { useI18n } from '../i18n';

interface Props {
  source: VideoSourceInfo;
  url: string;
  trim: Trim;
  crop: Crop;
  volume: number;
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

export function Stage({ source, url, trim, crop, volume, disabled, onCrop, onUnplayable }: Props) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const { left, top, side } = toSquare(source, crop);
  const end = trim.start + trim.length;

  useEffect(() => {
    if (video.current) video.current.currentTime = trim.start;
  }, [trim.start]);

  useEffect(() => {
    if (video.current) video.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (disabled) video.current?.pause();
  }, [disabled]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const element = video.current;
      if (element && !element.seeking) {
        if (element.currentTime >= end || element.currentTime < trim.start - 0.2) element.currentTime = trim.start;
        const progress = (element.currentTime - trim.start) / trim.length;
        if (marker.current) marker.current.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing, trim.start, trim.length, end]);

  function togglePlay() {
    const element = video.current;
    if (!element) return;
    if (element.paused) void element.play().catch(() => {});
    else element.pause();
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!last.current || disabled) return;
    const size = event.currentTarget.clientWidth;
    onCrop(pan(source, crop, (event.clientX - last.current.x) / size, (event.clientY - last.current.y) / size));
    last.current = { x: event.clientX, y: event.clientY };
  }

  function nudge(event: KeyboardEvent) {
    const step = ARROWS[event.key];
    if (!step || disabled) return;
    event.preventDefault();
    onCrop(pan(source, crop, ...step));
  }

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
        <video
          ref={video}
          src={url}
          playsInline
          preload="auto"
          onLoadedMetadata={(event) => (event.currentTarget.currentTime = trim.start)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={(event) => {
            event.currentTarget.currentTime = trim.start;
            void event.currentTarget.play().catch(() => {});
          }}
          onError={onUnplayable}
          style={{
            width: `${(source.width / side) * 100}%`,
            height: `${(source.height / side) * 100}%`,
            left: `${(-left / side) * 100}%`,
            top: `${(-top / side) * 100}%`,
          }}
        />
        <div className="marker" ref={marker} />
      </div>
      <p className="hint">{t('frame')}</p>
      <button type="button" className="button" onClick={togglePlay} disabled={disabled}>
        {playing ? t('pause') : t('play')}
      </button>
    </div>
  );
}
