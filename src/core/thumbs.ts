import { CanvasSink } from 'mediabunny';
import type { VideoVisual } from './source';

const THUMB_PIXELS = 112;
const MAX_CACHED = 300;

export type DrawThumb = (index: number, source: CanvasImageSource) => void;

/** Decodes timeline pictures in the background, always working on what is visible now. */
export class ThumbLoader {
  private readonly sink: CanvasSink;
  private readonly done = new Set<number>();
  private wanted: number[] = [];
  private running = false;
  private closed = false;

  constructor(
    visual: VideoVisual,
    private readonly step: number,
    private readonly draw: DrawThumb,
    private readonly drop: (index: number) => void,
  ) {
    this.sink = new CanvasSink(visual.track, { width: THUMB_PIXELS, height: THUMB_PIXELS, fit: 'cover', poolSize: 2 });
  }

  want(indexes: number[]): void {
    this.wanted = indexes;
    if (!this.running) void this.run();
  }

  close(): void {
    this.closed = true;
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (!this.closed) {
        const batch = this.wanted.filter((index) => !this.done.has(index));
        if (!batch.length) break;
        const request = this.wanted;
        const frames = this.sink.canvasesAtTimestamps(batch.map((index) => (index + 0.5) * this.step));
        let position = 0;
        for await (const frame of frames) {
          if (this.closed) return;
          const index = batch[position++];
          this.done.add(index);
          if (frame) this.draw(index, frame.canvas);
          if (this.wanted !== request && !this.wanted.includes(batch[position])) break;
        }
        this.trimCache();
      }
    } catch {
      // The timeline still works without pictures.
    } finally {
      this.running = false;
    }
  }

  private trimCache(): void {
    for (const index of this.done) {
      if (this.done.size <= MAX_CACHED) return;
      if (this.wanted.includes(index)) continue;
      this.done.delete(index);
      this.drop(index);
    }
  }
}
