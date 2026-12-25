import { MAX_TEXT_LENGTH, TEXT_COLORS, type TextOverlay } from '../core/text';
import { useI18n } from '../i18n';
import { Slider } from './Slider';

interface Props {
  text: TextOverlay;
  onChange: (change: Partial<TextOverlay>) => void;
}

export function TextPanel({ text, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div className="panel">
      <h2 id="text-title">{t('text')}</h2>
      <textarea
        aria-labelledby="text-title"
        dir="auto"
        rows={2}
        maxLength={MAX_TEXT_LENGTH}
        placeholder={t('textPlaceholder')}
        value={text.value}
        onChange={(event) => onChange({ value: event.target.value })}
      />
      {text.value.trim() && (
        <>
          <div className="colors" role="radiogroup" aria-label={t('textColor')}>
            {TEXT_COLORS.map((color) => (
              <label key={color} className={`color ${color}`}>
                <input
                  type="radio"
                  name="text-color"
                  checked={text.color === color}
                  onChange={() => onChange({ color })}
                />
                {t(color)}
              </label>
            ))}
          </div>
          <Slider
            label={t('textSize')}
            value={text.size}
            text={`${Math.round(text.size * 100)}%`}
            min={0.06}
            max={0.3}
            step={0.01}
            onChange={(size) => onChange({ size })}
          />
          <Slider
            label={t('textHeight')}
            value={1 - text.y}
            text={`${Math.round((1 - text.y) * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            onChange={(height) => onChange({ y: 1 - height })}
          />
        </>
      )}
    </div>
  );
}
