import { createCanvas, encodeMp4, findVideoOptions, setupAac } from '../core/encoder';
import { draw, renderNotes } from './samples';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const runButton = $<HTMLButtonElement>('run');
const status = $('status');
const results = $('results');
const report = $('report');
const lines: string[] = [navigator.userAgent];

function log(line: string): void {
  lines.push(line);
  report.textContent = lines.join('\n');
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.textContent = label;
  el.onclick = onClick;
  return el;
}

function save(file: File, url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
}

async function share(file: File): Promise<void> {
  try {
    await navigator.share({ files: [file] });
    log(`Shared ${file.name}`);
  } catch (error) {
    log(`Share ${file.name}: ${error}`);
  }
}

function show(title: string, purpose: string, file: File): void {
  const url = URL.createObjectURL(file);
  const card = document.createElement('article');
  const heading = document.createElement('h2');
  heading.textContent = title;
  const text = document.createElement('p');
  text.textContent = `${purpose} ${file.name}, ${Math.ceil(file.size / 1024)} KB.`;

  const kind = file.type.split('/')[0];
  const preview = document.createElement(kind === 'image' ? 'img' : kind === 'video' ? 'video' : 'audio');
  if (preview instanceof HTMLMediaElement) {
    preview.controls = true;
    preview.onloadedmetadata = () => log(`${file.name}: plays, ${preview.duration.toFixed(2)}s`);
    preview.onerror = () => log(`${file.name}: preview failed`);
  }
  if (preview instanceof HTMLVideoElement) preview.playsInline = true;
  preview.src = url;

  const actions = document.createElement('div');
  actions.className = 'actions';
  if (navigator.canShare?.({ files: [file] })) actions.append(button('Share', () => share(file)));
  else log(`${file.name}: file sharing not available`);
  actions.append(button('Download', () => save(file, url)));
  card.append(heading, text, preview, actions);
  results.append(card);
}

async function run(): Promise<void> {
  runButton.disabled = true;
  results.replaceChildren();
  status.className = '';
  try {
    status.textContent = 'Checking encoders…';
    const forceWasm = new URLSearchParams(location.search).get('aac') === 'wasm';
    log(`AAC encoder: ${await setupAac(forceWasm)}`);
    const options = await findVideoOptions(log);
    if (!options) {
      throw new Error('H.264 video encoding is not working in this browser. Close it completely, reopen it and try again. If that fails, copy the report below.');
    }

    const canvas = createCanvas();
    const started = performance.now();

    status.textContent = 'Creating file A…';
    const video = await encodeMp4(5, await renderNotes(5), {
      canvas,
      options,
      paint: (time) => draw(canvas, String(Math.floor(time) + 1), time / 5),
    });
    show('A. Moving video, 5 seconds', 'Main test.', new File([video], 'test-a-video-5s.mp4', { type: 'video/mp4' }));

    status.textContent = 'Creating file B…';
    const notes = await renderNotes(10);
    const still = await encodeMp4(10, notes, { canvas, options, paint: () => draw(canvas, 'B') });
    show('B. Still video, 10 seconds', 'Shows whether a still MP4 keeps 10 seconds.', new File([still], 'test-b-still-10s.mp4', { type: 'video/mp4' }));

    status.textContent = 'Creating C and D…';
    draw(canvas, 'C');
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'),
    );
    show('C. Picture', 'Use together with D.', new File([png], 'test-c-picture.png', { type: 'image/png' }));
    const audio = await encodeMp4(10, notes);
    show('D. Audio, 10 seconds', 'Add this to picture C inside the sticker editor.', new File([audio], 'test-d-audio-10s.m4a', { type: 'audio/mp4' }));

    log(`Created in ${((performance.now() - started) / 1000).toFixed(1)}s`);
    status.textContent = 'Done. Play each file here first, then save it.';
  } catch (error) {
    status.className = 'error';
    status.textContent = error instanceof Error ? error.message : String(error);
    log(`Error: ${error}`);
  } finally {
    runButton.disabled = false;
  }
}

runButton.onclick = run;
$('copy').onclick = async () => {
  await navigator.clipboard.writeText(lines.join('\n'));
  $('copy').textContent = 'Copied';
};
report.textContent = lines.join('\n');
