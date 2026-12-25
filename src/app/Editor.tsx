import { useEffect, useRef, useState } from 'react';
import { CENTERED } from '../core/crop';
import { MediaError, type ErrorCode } from '../core/errors';
import { exportSticker } from '../core/export';
import type { Visual } from '../core/source';
import { NO_TEXT } from '../core/text';
import { MAX_PICTURE_SECONDS, MAX_SECONDS, MIN_SECONDS, clampTrim, type Trim } from '../core/trim';
import { useI18n } from '../i18n';
import { Result } from './Result';
import { Slider } from './Slider';
import { SoundPicker, type CustomSound } from './SoundPicker';
import { Stage } from './Stage';
import { TextPanel } from './TextPanel';
import { VideoEditor } from './VideoEditor';
import { useObjectUrl } from './useObjectUrl';

interface Props {
  visual: Visual;
  onClose: () => void;
  onUnplayable: () => void;
}

export function Editor({ visual, onClose, onUnplayable }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const url = useObjectUrl(visual.file);
  const video = visual.kind === 'video' ? visual : null;
  const limit = visual.kind === 'picture' ? MAX_PICTURE_SECONDS : MAX_SECONDS;
  const [custom, setCustom] = useState<CustomSound | null>(null);
  const [soundStart, setSoundStart] = useState(0);
  const [soundBusy, setSoundBusy] = useState(false);
  const duration = video?.duration ?? custom?.sound.duration ?? limit;
  const [trim, setTrim] = useState(() => clampTrim(duration, { start: 0, length: MAX_SECONDS }, limit));
  const [crop, setCrop] = useState(CENTERED);
  const [text, setText] = useState(NO_TEXT);
  const [volume, setVolume] = useState(1);
  const [editing, setEditing] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const job = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const longest = Math.min(limit, duration);
  const sound = custom?.sound ?? video?.sound ?? null;
  const lastSoundStart = Math.max(0, (custom?.sound.duration ?? 0) - MIN_SECONDS);
  const activeSoundStart = video && custom ? soundStart : trim.start;

  useEffect(() => () => job.current?.abort(), []);

  const updateTrim = (change: Partial<Trim>) =>
    setTrim((current) => clampTrim(duration, { ...current, ...change }, limit));
  const updateText = (change: Partial<typeof text>) => setText((current) => ({ ...current, ...change }));
  const updateSoundStart = (value: number) => setSoundStart(Math.min(Math.max(0, value), lastSoundStart));

  function changeSound(next: CustomSound | null) {
    setCustom(next);
    setSoundStart(0);
    if (!video) setTrim(clampTrim(next?.sound.duration ?? limit, { start: 0, length: MAX_SECONDS }, limit));
  }

  async function create() {
    const controller = new AbortController();
    job.current = controller;
    setError(null);
    setProgress(0);
    try {
      const file = await exportSticker(
        visual,
        { trim, crop, volume, sound, soundStart: activeSoundStart, text },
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

  const nudge = (label: string, sign: string, move: () => void) => (
    <button
      type="button"
      className="nudge"
      aria-label={label}
      onClick={move}
    >
      {sign}
    </button>
  );

  const status = video?.sound ? 'soundOriginal' : video?.soundUnreadable ? 'soundUnreadable' : video ? 'noSound' : 'soundNeeded';
  const picker = {
    custom,
    status: t(status),
    removeLabel: t(video?.sound ? 'useOriginal' : 'removeSound'),
    onChange: changeSound,
    onBusy: setSoundBusy,
  };

  return (
    <>
      {url && editing && (
        <VideoEditor
          visual={visual}
          url={url}
          trim={trim}
          crop={crop}
          volume={volume}
          muted={!!custom}
          onDone={(nextTrim, nextCrop) => {
            if (video) setTrim(nextTrim);
            setCrop(nextCrop);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          onUnplayable={onUnplayable}
        />
      )}
      {url && !editing && (
        <Stage
          visual={visual}
          url={url}
          trim={trim}
          crop={crop}
          volume={volume}
          sound={custom?.sound ?? null}
          soundStart={activeSoundStart}
          disabled={busy || soundBusy}
          text={text}
          onText={updateText}
          onUnplayable={onUnplayable}
        >
          <button type="button" className="button" onClick={() => setEditing(true)} disabled={busy || soundBusy}>
            {t(video ? 'editVideo' : 'editPicture')}
          </button>
        </Stage>
      )}
      <fieldset disabled={busy}>
        {!video && <SoundPicker {...picker} />}
        {!video && custom && (
          <>
            <Slider
              label={t('soundStart')}
              value={trim.start}
              text={t('seconds', trim.start.toFixed(1))}
              min={0}
              max={Math.max(0, duration - trim.length)}
              step={0.1}
              onChange={(start) => updateTrim({ start })}
              before={nudge(t('earlier'), '−', () => updateTrim({ start: trim.start - 0.1 }))}
              after={nudge(t('later'), '+', () => updateTrim({ start: trim.start + 0.1 }))}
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
          </>
        )}
        {trim.length > MAX_SECONDS && <p className="hint">{t('longNote')}</p>}
        <TextPanel text={text} onChange={updateText} />
        {video && <SoundPicker {...picker} />}
        {video && custom && (
          <Slider
            label={t('soundStart')}
            value={soundStart}
            text={t('seconds', soundStart.toFixed(1))}
            min={0}
            max={lastSoundStart}
            step={0.1}
            onChange={updateSoundStart}
            before={nudge(t('earlier'), '−', () => updateSoundStart(soundStart - 0.1))}
            after={nudge(t('later'), '+', () => updateSoundStart(soundStart + 0.1))}
          />
        )}
        {sound && (
          <Slider
            label={t('volume')}
            value={volume}
            text={`${Math.round(volume * 100)}%`}
            min={0}
            max={1}
            step={0.05}
            onChange={setVolume}
          />
        )}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {i18n.error(error)}
        </p>
      )}
      <div className="actions">
        <button type="button" className="button primary" onClick={create} disabled={busy || soundBusy || (!video && !sound)}>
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
