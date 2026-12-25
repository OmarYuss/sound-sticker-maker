import { useState, type ComponentType } from 'react';
import { useI18n, type Key } from '../i18n';
import { CreateArt, SaveArt, SendArt, SoundArt, WaveArt } from './GuideArt';

type Platform = 'android' | 'iphone';

const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const STEPS: { art: ComponentType; text: Record<Platform, Key> }[] = [
  { art: SaveArt, text: { android: 'guideSaveAndroid', iphone: 'guideSaveIphone' } },
  { art: CreateArt, text: { android: 'guideCreate', iphone: 'guideCreate' } },
  { art: WaveArt, text: { android: 'guideWave', iphone: 'guideWave' } },
  { art: SoundArt, text: { android: 'guideOriginal', iphone: 'guideOriginal' } },
  { art: SendArt, text: { android: 'guideSend', iphone: 'guideSend' } },
];

export function Guide() {
  const { t } = useI18n();
  const [platform, setPlatform] = useState<Platform>(() => (isIphone() ? 'iphone' : 'android'));
  return (
    <section>
      <h2>{t('nextTitle')}</h2>
      <div className="tabs" role="group" aria-label={t('phoneType')}>
        {(['android', 'iphone'] as const).map((name) => (
          <button key={name} type="button" aria-pressed={platform === name} onClick={() => setPlatform(name)}>
            {t(name)}
          </button>
        ))}
      </div>
      {platform === 'iphone' && <p className="hint">{t('iphoneNote')}</p>}
      <ol className="guide">
        {STEPS.map(({ art: Art, text }, i) => (
          <li key={i}>
            <Art />
            <p>{t(text[platform])}</p>
          </li>
        ))}
      </ol>
      <p className="notice">{t('guideMuted')}</p>
    </section>
  );
}
