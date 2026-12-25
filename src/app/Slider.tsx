import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: number;
  text: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  before?: ReactNode;
  after?: ReactNode;
}

export function Slider({ label, value, text, min, max, step, onChange, before, after }: Props) {
  return (
    <div className="field">
      <div className="field-head">
        <span>{label}</span>
        <output>{text}</output>
      </div>
      <div className="field-row" dir="ltr">
        {before}
        <input
          type="range"
          aria-label={label}
          aria-valuetext={text}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={max <= min}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
        {after}
      </div>
    </div>
  );
}
