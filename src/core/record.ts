import { MediaError, type ErrorCode } from './errors';

const ERRORS: Record<string, ErrorCode> = {
  NotAllowedError: 'micDenied',
  SecurityError: 'micDenied',
  NotFoundError: 'micMissing',
};

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export interface Recording {
  stop: () => void;
  result: Promise<Blob>;
}

export async function startRecording(maxSeconds: number): Promise<Recording> {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'auto';
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (cause) {
    throw new MediaError(ERRORS[(cause as DOMException).name] ?? 'micFailed', { cause });
  }
  const release = () => stream.getTracks().forEach((track) => track.stop());
  try {
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const stop = () => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    const timer = setTimeout(stop, maxSeconds * 1000);
    const result = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = ({ data }) => chunks.push(data);
      recorder.onerror = () => reject(new MediaError('micFailed'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
    }).finally(() => {
      clearTimeout(timer);
      release();
    });
    recorder.start();
    return { stop, result };
  } catch (cause) {
    release();
    throw new MediaError('micFailed', { cause });
  }
}
