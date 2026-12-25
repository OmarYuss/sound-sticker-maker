import { useEffect, useRef, useState } from 'react';
import { MediaError, type ErrorCode } from '../core/errors';
import { canRecord, startRecording, type Recording } from '../core/record';
import { openSound, type Sound } from '../core/sound';
import { MAX_PICTURE_SECONDS } from '../core/trim';
import { useI18n } from '../i18n';

export interface CustomSound {
  name: string;
  sound: Sound;
}

interface Props {
  custom: CustomSound | null;
  status: string;
  removeLabel: string;
  onChange: (custom: CustomSound | null) => void;
  onBusy: (busy: boolean) => void;
}

export function SoundPicker({ custom, status, removeLabel, onChange, onBusy }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const [state, setState] = useState<'idle' | 'loading' | 'recording'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<ErrorCode | null>(null);
  const recording = useRef<Recording | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recording.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (state !== 'recording') return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  async function load(name: string, getFile: () => Promise<Blob>) {
    setError(null);
    setState('loading');
    onBusy(true);
    try {
      const sound = await openSound(await getFile());
      if (mounted.current) onChange({ name, sound });
    } catch (cause) {
      if (mounted.current) setError(cause instanceof MediaError ? cause.code : 'badSound');
    } finally {
      recording.current = null;
      if (mounted.current) {
        setState('idle');
        onBusy(false);
      }
    }
  }

  const record = () =>
    load(t('voice'), async () => {
      const current = await startRecording(MAX_PICTURE_SECONDS);
      recording.current = current;
      if (mounted.current) setState('recording');
      else current.stop();
      const blob = await current.result;
      if (mounted.current) setState('loading');
      return blob;
    });

  return (
    <div className="panel sound">
      <h2>{t('sound')}</h2>
      <p className="hint" aria-live="polite">
        {state === 'loading' ? t('soundLoading') : custom ? <bdi>{custom.name}</bdi> : status}
      </p>
      {state === 'recording' ? (
        <button type="button" className="button primary" onClick={() => recording.current?.stop()}>
          {t('stopRecording', seconds)}
        </button>
      ) : (
        <div className="pair">
          <label className={`button pick-sound${state === 'loading' ? ' busy' : ''}`}>
            {t('audioFile')}
            <input
              type="file"
              accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac"
              disabled={state === 'loading'}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void load(file.name, async () => file);
              }}
            />
          </label>
          {canRecord() && (
            <button type="button" className="button" onClick={record} disabled={state === 'loading'}>
              {t('record')}
            </button>
          )}
        </div>
      )}
      {custom && state === 'idle' && (
        <button type="button" className="button plain" onClick={() => onChange(null)}>
          {removeLabel}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {i18n.error(error)}
        </p>
      )}
    </div>
  );
}
