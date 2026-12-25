import { useEffect, useRef, type CSSProperties } from 'react';
import { gifCanvas } from '../core/export';
import type { GifVisual, PictureVisual } from '../core/source';

interface Props {
  visual: PictureVisual | GifVisual;
  style: CSSProperties;
  /** Receives a function that shows the GIF frame at a given time. */
  onReady?: (show: (time: number) => void) => void;
}

export function Picture({ visual, style, onReady }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    const frame = gifCanvas(visual.width, visual.height);
    let show = (_: number) => {};
    if (visual.kind === 'gif') {
      const { gif } = visual;
      gif.seek(0);
      frame.put(gif.pixels);
      show = (time) => {
        if (gif.seek(time)) frame.put(gif.pixels);
      };
    } else {
      frame.canvas.getContext('2d')!.drawImage(visual.canvas, 0, 0);
    }
    holder.current?.replaceChildren(frame.canvas);
    ready.current?.(show);
    return () => ready.current?.(() => {});
  }, [visual]);

  return <div ref={holder} className="picture" style={style} />;
}
