import { SAMPLE_RATE, SIZE } from '../core/encoder';

export function draw(canvas: HTMLCanvasElement, label: string, progress = 0.5): void {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(56 + progress * (SIZE - 112), 420, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 180px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, SIZE / 2, 210);
}

export function renderNotes(seconds: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, seconds * SAMPLE_RATE, SAMPLE_RATE);
  const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  for (let i = 0; i < seconds; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 440 * 2 ** (scale[i % scale.length] / 12);
    gain.gain.setValueAtTime(0, i);
    gain.gain.linearRampToValueAtTime(0.7, i + 0.02);
    gain.gain.linearRampToValueAtTime(0, i + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start(i);
    osc.stop(i + 0.75);
  }
  return ctx.startRendering();
}
