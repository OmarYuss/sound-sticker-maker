import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { VideoVisual } from '../core/source';
import { ThumbLoader } from '../core/thumbs';
import { dragEnd, dragStart, visibleThumbs, windowSpan } from '../core/timeline';
import { MIN_SECONDS, clampTrim, type Trim } from '../core/trim';
import { useI18n } from '../i18n';

const GUTTER = 28;
const THUMB = 56;

type Edge = 'start' | 'end';

interface Props {
  visual: VideoVisual;
  trim: Trim;
  onChange: (trim: Trim, edge: Edge) => void;
  /** Lets the player move the playhead without re-rendering. */
  onPlayhead: (move: (time: number) => void) => void;
}

export function Timeline({ visual, trim, onChange, onPlayhead }: Props) {
  const { t } = useI18n();
  const { duration } = visual;
  const scroller = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const loader = useRef<ThumbLoader | null>(null);
  const position = useRef(0);
  const current = useRef(trim);
  current.current = trim;
  const [width, setWidth] = useState(0);
  const [scroll, setScroll] = useState(0);
  const span = windowSpan(duration);
  const scale = width / span;
  const windowStart = scale ? scroll / scale : 0;
  const x = (time: number) => GUTTER + (time - windowStart) * scale;

  useLayoutEffect(() => {
    const element = scroller.current!;
    const measure = () => setWidth(element.clientWidth - GUTTER * 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scrollTo = useCallback(
    (time: number) => {
      const element = scroller.current!;
      element.scrollLeft = Math.max(0, time) * scale;
      position.current = element.scrollLeft;
      setScroll(element.scrollLeft);
    },
    [scale],
  );

  useLayoutEffect(() => {
    if (scale > 0) scrollTo(Math.min(current.current.start, duration - span));
  }, [scale, duration, span, scrollTo]);

  useEffect(() => {
    if (!(scale > 0)) return;
    const holder = strip.current!;
    const canvases = new Map<number, HTMLCanvasElement>();
    const thumbs = new ThumbLoader(
      visual,
      THUMB / scale,
      (index, source) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = THUMB * 2;
        canvas.style.left = `${index * THUMB}px`;
        canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
        canvases.set(index, canvas);
        holder.append(canvas);
      },
      (index) => {
        canvases.get(index)?.remove();
        canvases.delete(index);
      },
    );
    loader.current = thumbs;
    return () => {
      thumbs.close();
      loader.current = null;
      holder.replaceChildren();
    };
  }, [visual, scale]);

  useEffect(() => {
    if (scale > 0) loader.current?.want(visibleThumbs(windowStart, span, THUMB / scale, duration));
  }, [windowStart, span, scale, duration]);

  useEffect(() => {
    onPlayhead((time) => {
      const element = scroller.current;
      if (!playhead.current || !element) return;
      playhead.current.style.transform = `translateX(${GUTTER + time * scale - element.scrollLeft}px)`;
    });
  }, [onPlayhead, scale]);

  function change(next: Trim, edge: Edge) {
    current.current = next;
    onChange(next, edge);
  }

  function onScroll() {
    const next = scroller.current!.scrollLeft;
    const moved = (next - position.current) / scale;
    if (!moved || !Number.isFinite(moved)) return;
    position.current = next;
    setScroll(next);
    change(clampTrim(duration, { ...current.current, start: current.current.start + moved }), 'start');
  }

  function handle(edge: Edge) {
    const time = edge === 'start' ? trim.start : trim.start + trim.length;

    const grab = (event: PointerEvent<HTMLDivElement>) => {
      const target = event.currentTarget;
      const offset = event.clientX - x(time);
      event.preventDefault();
      target.focus({ preventScroll: true });
      target.setPointerCapture(event.pointerId);
      target.onpointermove = (move) => {
        const at = windowStart + (move.clientX - offset - GUTTER) / scale;
        change(
          edge === 'start'
            ? dragStart(current.current, at, windowStart)
            : dragEnd(current.current, at, windowStart, duration),
          edge,
        );
      };
      target.onpointerup = target.onpointercancel = () => {
        target.onpointermove = null;
      };
    };

    const press = (event: KeyboardEvent) => {
      const step = { ArrowLeft: -0.1, ArrowRight: 0.1 }[event.key];
      if (!step) return;
      event.preventDefault();
      if (edge === 'end') {
        change(dragEnd(trim, time + step, windowStart, duration), edge);
        return;
      }
      const next = clampTrim(duration, { ...trim, start: trim.start + step });
      change(next, edge);
      scrollTo(Math.min(windowStart + next.start - trim.start, duration - span));
    };

    return (
      <div
        className={`handle ${edge}`}
        role="slider"
        tabIndex={0}
        aria-label={t(edge === 'start' ? 'start' : 'end')}
        aria-valuemin={edge === 'start' ? 0 : Math.min(duration, trim.start + MIN_SECONDS)}
        aria-valuemax={duration}
        aria-valuenow={Number(time.toFixed(1))}
        aria-valuetext={t('seconds', time.toFixed(1))}
        style={{ transform: `translateX(${x(time)}px)` }}
        onPointerDown={grab}
        onKeyDown={press}
      />
    );
  }

  return (
    <div className="timeline" dir="ltr">
      <div className="scroller" ref={scroller} onScroll={onScroll}>
        <div className="strip" ref={strip} style={{ width: duration * scale || 0, marginInline: GUTTER }} />
      </div>
      <div className="shade" style={{ left: 0, width: Math.max(0, x(trim.start)) }} />
      <div className="shade" style={{ left: x(trim.start + trim.length), right: 0 }} />
      <div className="selection" style={{ left: x(trim.start), width: trim.length * scale || 0 }} />
      <div className="playhead" ref={playhead} />
      {handle('start')}
      {handle('end')}
    </div>
  );
}
