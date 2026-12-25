import { useEffect, useRef, useState } from 'react';
import { CENTERED, MAX_ZOOM, zoomTo } from '../core/crop';
import { MediaError, type ErrorCode } from '../core/errors';
import { exportVideo } from '../core/export';
import type { VideoSourceInfo } from '../core/source';
import { MAX_SECONDS, MIN_SECONDS, clampTrim, maxLength, type Trim } from '../core/trim';
import { useI18n } from '../i18n';
import { Result } from './Result';
import { Slider } from './Slider';
import { Stage } from './Stage';
import { useObjectUrl } from './useObjectUrl';

interface Props {
  source: VideoSourceInfo;
  onClose: () => void;
  onUnplayable: () => void;
}

export function Editor({ source, onClose, onUnplayable }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const url = useObjectUrl(source.file);
  const [trim, setTrim] = useState(() => clampTrim(source.duration, { start: 0, length: MAX_SECONDS }));
  const [crop, setCrop] = useState(CENTERED);
  const [volume, setVolume] = useState(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const job = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const longest = maxLength(source.duration);

  useEffect(() => () => job.current?.abort(), []);

  const updateTrim = (change: Partial<Trim>) =>
    setTrim((current) => clampTrim(source.duration, { ...current, ...change }));

  async function create() {
    const controller = new AbortController();
    job.current = controller;
    setError(null);
    setProgress(0);
    try {
      const file = await exportVideo(
        source,
        { trim, crop, volume },
        (fraction) => setProgress(Math.round(fraction * 100)),
        controller.signal,
      );
      setResult(file);
      window.scrollTo(0, 0);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof MediaError ? cause.code : 'exportFailed');
    } finally {
      setProgress(null);
    }
  }

  if (result) return <Result file={result} onEdit={() => setResult(null)} onClose={onClose} />;

  const nudge = (label: string, sign: string, amount: number) => (
    <button
      type="button"
      className="nudge"
      aria-label={label}
      onClick={() => updateTrim({ start: trim.start + amount })}
    >
      {sign}
    </button>
  );

  return (
    <>
      {url && (
        <Stage
          source={source}
          url={url}
          trim={trim}
          crop={crop}
          volume={volume}
          disabled={busy}
          onCrop={setCrop}
          onUnplayable={onUnplayable}
        />
      )}
      <fieldset disabled={busy}>
        <Slider
          label={t('start')}
          value={trim.start}
          text={t('seconds', trim.start.toFixed(1))}
          min={0}
          max={Math.max(0, source.duration - trim.length)}
          step={0.1}
          onChange={(start) => updateTrim({ start })}
          before={nudge(t('earlier'), '−', -0.1)}
          after={nudge(t('later'), '+', 0.1)}
        />
        <Slider
          label={t('length')}
          value={trim.length}
          text={t('seconds', trim.length.toFixed(1))}
          min={Math.min(MIN_SECONDS, longest)}
          max={longest}
          step={0.1}
          onChange={(length) => updateTrim({ length })}
        />
        <Slider
          label={t('zoom')}
          value={crop.zoom}
          text={`${crop.zoom.toFixed(1)}×`}
          min={1}
          max={MAX_ZOOM}
          step={0.1}
          onChange={(zoom) => setCrop((current) => zoomTo(source, current, zoom))}
        />
        {source.audio ? (
          <Slider
            label={t('volume')}
            value={volume}
            text={`${Math.round(volume * 100)}%`}
            min={0}
            max={1}
            step={0.05}
            onChange={setVolume}
          />
        ) : (
          <p className="notice">{t('noSound')}</p>
        )}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {i18n.error(error)}
        </p>
      )}
      <div className="actions">
        <button type="button" className="button primary" onClick={create} disabled={busy}>
          {busy ? t('creating', progress) : t('create')}
        </button>
        {busy ? (
          <button type="button" className="button" onClick={() => job.current?.abort()}>
            {t('cancel')}
          </button>
        ) : (
          <button type="button" className="button" onClick={onClose}>
            {t('otherVideo')}
          </button>
        )}
      </div>
    </>
  );
}
