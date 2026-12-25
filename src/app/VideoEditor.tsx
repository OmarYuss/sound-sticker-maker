import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { CENTERED, MAX_ZOOM, pan, zoomTo, type Crop } from '../core/crop';
import type { Visual } from '../core/source';
import type { Trim } from '../core/trim';
import { useI18n } from '../i18n';
import { cropStyle } from './cropStyle';
import { Picture } from './Picture';
import { releaseVideo } from './releaseVideo';
import { createSeeker } from './seek';
import { Timeline } from './Timeline';

const RESUME_DELAY = 220;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-0.02, 0],
  ArrowRight: [0.02, 0],
  ArrowUp: [0, -0.02],
  ArrowDown: [0, 0.02],
};

interface Props {
  visual: Visual;
  url: string;
  trim: Trim;
  crop: Crop;
  volume: number;
  muted: boolean;
  onDone: (trim: Trim, crop: Crop) => void;
  onCancel: () => void;
  onUnplayable: () => void;
}

export function VideoEditor(props: Props) {
  const { visual, url, volume, muted, onDone, onCancel, onUnplayable } = props;
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const seeker = useRef<ReturnType<typeof createSeeker> | null>(null);
  const movePlayhead = useRef<(time: number) => void>(() => {});
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const resume = useRef(0);
  const [trim, setTrim] = useState(props.trim);
  const [crop, setCrop] = useState(props.crop);
  const [playing, setPlaying] = useState(visual.kind === 'video');
  const [scrubbing, setScrubbing] = useState(false);
  const range = useRef(trim);
  range.current = trim;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      clearTimeout(resume.current);
      element.close();
    };
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    element.volume = volume;
    const created = createSeeker(element);
    seeker.current = created;
    const hide = () => document.hidden && setPlaying(false);
    document.addEventListener('visibilitychange', hide);
    return () => {
      created.close();
      document.removeEventListener('visibilitychange', hide);
      releaseVideo(element);
    };
  }, [volume]);

  useEffect(() => {
    const element = video.current;
    if (!element || !playing || scrubbing) return;
    let frame = 0;
    let stopped = false;
    const tick = () => {
      if (stopped) return;
      const { start, length } = range.current;
      if (!element.seeking) {
        if (element.ended || element.currentTime >= start + length || element.currentTime < start - 0.1) {
          seeker.current?.to(start);
          if (element.paused) void element.play().catch(() => {});
        }
        movePlayhead.current(Math.min(Math.max(element.currentTime, start), start + length));
      }
      frame = requestAnimationFrame(tick);
    };
    element.play().then(tick, () => {
      if (!stopped) setPlaying(false);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      element.pause();
    };
  }, [playing, scrubbing]);

  const changeTrim = useCallback((next: Trim, edge: 'start' | 'end') => {
    range.current = next;
    setTrim(next);
    setScrubbing(true);
    const time = edge === 'start' ? next.start : Math.max(next.start, next.start + next.length - 0.05);
    seeker.current?.to(time);
    movePlayhead.current(time);
    clearTimeout(resume.current);
    resume.current = window.setTimeout(() => {
      seeker.current?.to(next.start);
      movePlayhead.current(next.start);
      setScrubbing(false);
    }, RESUME_DELAY);
  }, []);

  const setPlayhead = useCallback((move: (time: number) => void) => {
    movePlayhead.current = move;
    move(range.current.start);
  }, []);

  function gesture(event: PointerEvent<HTMLDivElement>) {
    const points = pointers.current;
    if (!points.has(event.pointerId)) return;
    const area = event.currentTarget.getBoundingClientRect();
    const measure = () => {
      const all = [...points.values()];
      const x = all.reduce((sum, point) => sum + point.x, 0) / all.length;
      const y = all.reduce((sum, point) => sum + point.y, 0) / all.length;
      return { x, y, spread: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    const before = measure();
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = measure();
    const focus = { x: (after.x - area.left) / area.width, y: (after.y - area.top) / area.height };
    setCrop((current) => {
      const moved = pan(visual, current, (after.x - before.x) / area.width, (after.y - before.y) / area.height);
      if (!before.spread || !after.spread) return moved;
      return zoomTo(visual, moved, (moved.zoom * after.spread) / before.spread, focus);
    });
  }

  function wheel(event: WheelEvent<HTMLDivElement>) {
    const area = event.currentTarget.getBoundingClientRect();
    const focus = { x: (event.clientX - area.left) / area.width, y: (event.clientY - area.top) / area.height };
    const factor = Math.exp(-event.deltaY * 0.002);
    setCrop((current) => zoomTo(visual, current, current.zoom * factor, focus));
  }

  function press(event: KeyboardEvent) {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    setCrop((current) => pan(visual, current, ...step));
  }

  const release = (event: PointerEvent) => pointers.current.delete(event.pointerId);
  const style = cropStyle(visual, crop);

  return (
    <dialog
      ref={dialog}
      className="editor"
      tabIndex={-1}
      aria-label={t(visual.kind === 'video' ? 'editVideo' : 'editPicture')}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="editor-bar">
        <button type="button" onClick={onCancel}>
          {t('cancel')}
        </button>
        <button type="button" className="done" onClick={() => onDone(trim, crop)}>
          {t('done')}
        </button>
      </div>
      <div className="editor-view">
        <div
          className="crop-area"
          dir="ltr"
          tabIndex={0}
          role="group"
          aria-label={t('cropHint')}
          onKeyDown={press}
          onWheel={wheel}
          onDoubleClick={() => setCrop(CENTERED)}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          }}
          onPointerMove={gesture}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {visual.kind === 'video' ? (
            <video
              ref={video}
              className="picture"
              src={url}
              playsInline
              preload="auto"
              muted={muted}
              onLoadedMetadata={() => seeker.current?.to(range.current.start)}
              onError={onUnplayable}
              style={style}
            />
          ) : (
            <Picture visual={visual} style={style} />
          )}
          <div className="crop-frame" />
        </div>
      </div>
      <div className="editor-tools">
        <p>{t('cropHint')}</p>
        <input
          type="range"
          dir="ltr"
          aria-label={t('zoom')}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={(event) => {
            const zoom = event.target.valueAsNumber;
            setCrop((current) => zoomTo(visual, current, zoom));
          }}
        />
        {visual.kind === 'video' && (
          <>
            <div className="transport">
              <button type="button" onClick={() => setPlaying(!playing)}>
                {playing ? t('pause') : t('play')}
              </button>
              <output>{t('seconds', trim.length.toFixed(1))}</output>
            </div>
            <Timeline visual={visual} trim={trim} onChange={changeTrim} onPlayhead={setPlayhead} />
          </>
        )}
      </div>
    </dialog>
  );
}
