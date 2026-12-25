import { useEffect, useMemo, useState } from 'react';
import { MediaError, type ErrorCode } from '../core/errors';
import { openVideo, type VideoSourceInfo } from '../core/source';
import { I18n, LANGUAGES, initialLanguage, rememberLanguage, translator } from '../i18n';
import { Editor } from './Editor';
import { Upload } from './Upload';

export function App() {
  const [lang, setLang] = useState(initialLanguage);
  const [source, setSource] = useState<VideoSourceInfo | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const i18n = useMemo(() => translator(lang), [lang]);
  const { t } = i18n;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGUAGES.find(({ code }) => code === lang)!.dir;
    document.title = t('appName');
  }, [lang, t]);

  async function open(file: File) {
    setOpening(true);
    setError(null);
    try {
      setSource(await openVideo(file));
      window.scrollTo(0, 0);
    } catch (cause) {
      setError(cause instanceof MediaError ? cause.code : 'unsupported');
    } finally {
      setOpening(false);
    }
  }

  return (
    <I18n.Provider value={i18n}>
      <header className="bar">
        <span className="brand">{t('appName')}</span>
        <select
          aria-label={t('language')}
          value={lang}
          onChange={(event) => {
            const next = event.target.value as typeof lang;
            setLang(next);
            rememberLanguage(next);
          }}
        >
          {LANGUAGES.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </header>
      <main>
        {source ? (
          <Editor
            source={source}
            onClose={() => setSource(null)}
            onUnplayable={() => {
              setSource(null);
              setError('undecodable');
            }}
          />
        ) : (
          <Upload opening={opening} error={error} onFile={open} />
        )}
      </main>
      <footer>{t('disclaimer')}</footer>
    </I18n.Provider>
  );
}
