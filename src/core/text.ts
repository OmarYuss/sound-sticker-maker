export const TEXT_COLORS = ['white', 'black', 'yellow'] as const;
export const MAX_TEXT_LENGTH = 80;
export const FONT = '"Rubik", "Noto Sans Arabic", "Noto Sans Hebrew", sans-serif';

export type TextColor = (typeof TEXT_COLORS)[number];

/** Position and size are fractions of the sticker side, so preview and export match. */
export interface TextOverlay {
  value: string;
  color: TextColor;
  size: number;
  x: number;
  y: number;
}

export const NO_TEXT: TextOverlay = { value: '', color: 'white', size: 0.13, x: 0.5, y: 0.85 };

const PALETTE: Record<TextColor, { fill: string; outline: string }> = {
  white: { fill: '#fff', outline: '#000' },
  black: { fill: '#000', outline: '#fff' },
  yellow: { fill: '#ffd60a', outline: '#000' },
};
const LINE_HEIGHT = 1.25;
const MAX_WIDTH = 0.92;
const OUTLINE = 0.16;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function direction(text: string): 'rtl' | 'ltr' {
  const letter = text.match(/\p{L}/u)?.[0] ?? '';
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(letter) ? 'rtl' : 'ltr';
}

export function wrap(text: string, maxWidth: number, measure: (line: string) => number): string[] {
  return text
    .trim()
    .split('\n')
    .flatMap((paragraph) => {
      const lines: string[] = [];
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
        if (lines.length && measure(joined) <= maxWidth) lines[lines.length - 1] = joined;
        else lines.push(word);
      }
      return lines;
    });
}

export interface TextLayout {
  lines: string[];
  font: number;
  width: number;
  height: number;
  x: number;
  y: number;
}

/** Shrinks the text when a word or the whole block does not fit. Words are never split, as that breaks Arabic letters. */
export function layoutText(
  overlay: TextOverlay,
  side: number,
  measure: (line: string, font: number) => number,
): TextLayout | null {
  if (!overlay.value.trim()) return null;
  const limit = side * MAX_WIDTH;
  let font = overlay.size * side;
  let lines: string[] = [];
  let width = 0;
  for (let attempt = 0; attempt < 40; attempt++) {
    lines = wrap(overlay.value, limit, (line) => measure(line, font));
    width = Math.max(...lines.map((line) => measure(line, font)));
    if (width <= limit && lines.length * font * LINE_HEIGHT <= limit) break;
    font *= 0.93;
  }
  const height = lines.length * font * LINE_HEIGHT;
  const margin = font * OUTLINE;
  const place = (center: number, extent: number) => {
    const half = Math.min(side, extent + margin) / 2;
    return clamp(center * side, half, side - half);
  };
  return { lines, font, width, height, x: place(overlay.x, width), y: place(overlay.y, height) };
}

export async function loadFont(text: string): Promise<void> {
  try {
    await document.fonts.load(`800 64px "Rubik"`, text);
  } catch {}
}

export function drawText(canvas: HTMLCanvasElement, overlay: TextOverlay): TextLayout | null {
  const ctx = canvas.getContext('2d')!;
  const setFont = (font: number) => (ctx.font = `800 ${font}px ${FONT}`);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const layout = layoutText(overlay, canvas.width, (line, font) => {
    setFont(font);
    return ctx.measureText(line).width;
  });
  if (!layout) return null;
  setFont(layout.font);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = layout.font * OUTLINE;
  const { fill, outline } = PALETTE[overlay.color];
  const top = layout.y - layout.height / 2;
  const each = (draw: (line: string, y: number) => void) =>
    layout.lines.forEach((line, i) => {
      ctx.direction = direction(line);
      draw(line, top + (i + 0.5) * layout.font * LINE_HEIGHT);
    });
  ctx.strokeStyle = outline;
  each((line, y) => ctx.strokeText(line, layout.x, y));
  ctx.fillStyle = fill;
  each((line, y) => ctx.fillText(line, layout.x, y));
  return layout;
}
