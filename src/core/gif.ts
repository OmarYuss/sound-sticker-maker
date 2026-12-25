import { GifReader } from 'omggif';

const DEFAULT_DELAY = 0.1;

/** Decodes one frame at a time, so long GIFs do not fill the memory. */
export class GifAnimation {
  readonly width: number;
  readonly height: number;
  readonly duration: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  private readonly reader: GifReader;
  private readonly ends: number[] = [];
  private current = -1;
  private saved: Uint8ClampedArray<ArrayBuffer> | null = null;

  constructor(bytes: Uint8Array) {
    this.reader = new GifReader(bytes);
    this.width = this.reader.width;
    this.height = this.reader.height;
    let time = 0;
    for (let i = 0; i < this.reader.numFrames(); i++) {
      const delay = this.reader.frameInfo(i).delay / 100;
      time += delay > 0.01 ? delay : DEFAULT_DELAY;
      this.ends.push(time);
    }
    if (!time) throw new Error('GIF has no frames');
    this.duration = time;
    this.pixels = new Uint8ClampedArray(this.width * this.height * 4);
    this.seek(0);
  }

  /** Returns true when the visible frame changed. */
  seek(time: number): boolean {
    const position = time % this.duration;
    const target = Math.max(0, this.ends.findIndex((end) => position < end));
    if (target === this.current) return false;
    if (target < this.current) {
      this.current = -1;
      this.saved = null;
      this.pixels.fill(0);
    }
    while (this.current < target) this.advance();
    return true;
  }

  private advance(): void {
    if (this.current >= 0) this.dispose(this.current);
    this.current++;
    if (this.reader.frameInfo(this.current).disposal === 3) this.saved = this.pixels.slice();
    this.reader.decodeAndBlitFrameRGBA(this.current, this.pixels as unknown as number[]);
  }

  private dispose(index: number): void {
    const { x, y, width, height, disposal } = this.reader.frameInfo(index);
    if (disposal === 3 && this.saved) this.pixels.set(this.saved);
    if (disposal !== 2) return;
    for (let row = y; row < y + height; row++) {
      const start = (row * this.width + x) * 4;
      this.pixels.fill(0, start, start + width * 4);
    }
  }
}
