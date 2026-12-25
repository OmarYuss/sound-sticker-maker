import { useI18n } from '../i18n';
import { useObjectUrl } from './useObjectUrl';

interface Props {
  file: File;
  onEdit: () => void;
  onClose: () => void;
}

export function Result({ file, onEdit, onClose }: Props) {
  const { t } = useI18n();
  const url = useObjectUrl(file);
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;

  return (
    <>
      <h1>{t('ready')}</h1>
      {url && <video className="result" src={url} controls playsInline loop />}
      <div className="actions">
        {url && (
          <a className="button primary" href={url} download={file.name}>
            {t('download')}
          </a>
        )}
        {canShare && (
          <button
            type="button"
            className="button"
            onClick={() => void navigator.share({ files: [file] }).catch(() => {})}
          >
            {t('share')}
          </button>
        )}
      </div>
      <section>
        <h2>{t('nextTitle')}</h2>
        <ol>
          {(['next1', 'next2', 'next3', 'next4', 'next5'] as const).map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
      </section>
      <div className="actions">
        <button type="button" className="button" onClick={onEdit}>
          {t('edit')}
        </button>
        <button type="button" className="button" onClick={onClose}>
          {t('otherVideo')}
        </button>
      </div>
    </>
  );
}
