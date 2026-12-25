import type { ErrorCode } from '../core/errors';
import { useI18n } from '../i18n';

interface Props {
  opening: boolean;
  error: ErrorCode | null;
  onFile: (file: File) => void;
}

export function Upload({ opening, error, onFile }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <>
      <h1>{t('tagline')}</h1>
      <label className={`button primary pick${opening ? ' busy' : ''}`}>
        {opening ? t('opening') : t('pick')}
        <input
          type="file"
          accept="video/*,.mp4,.mov,.webm,.mkv"
          disabled={opening}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onFile(file);
          }}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {i18n.error(error)}
        </p>
      )}
      <p className="hint">{t('pickHint')}</p>
      <details>
        <summary>{t('linkTitle')}</summary>
        <p>{t('linkIntro')}</p>
        <ul>
          <li>{t('linkTiktok')}</li>
          <li>{t('linkInstagram')}</li>
          <li>{t('linkYoutube')}</li>
        </ul>
        <p>{t('linkNote')}</p>
      </details>
    </>
  );
}
