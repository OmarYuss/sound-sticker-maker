import type { ReactNode } from 'react';

const Phone = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 120 150" aria-hidden="true">
    <rect x="1.5" y="1.5" width="117" height="147" rx="14" fill="#1d1a26" stroke="#4b455a" strokeWidth="3" />
    {children}
  </svg>
);

const Ring = ({ x, y, r = 15 }: { x: number; y: number; r?: number }) => (
  <circle cx={x} cy={y} r={r} fill="none" stroke="#ffd60a" strokeWidth="4" />
);

const Wave = ({ x, y }: { x: number; y: number }) => (
  <path
    d={`M${x - 5} ${y - 3}v6M${x} ${y - 7}v14M${x + 5} ${y - 3}v6`}
    stroke="#fff"
    strokeWidth="3"
    strokeLinecap="round"
  />
);

const Face = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size / 40})`}>
    <rect width="40" height="40" rx="6" fill="#ffb59e" />
    <circle cx="14" cy="16" r="3" fill="#221a2e" />
    <circle cx="26" cy="16" r="3" fill="#221a2e" />
    <path d="M12 25q8 9 16 0" fill="none" stroke="#221a2e" strokeWidth="3" strokeLinecap="round" />
  </g>
);

export const SaveArt = () => (
  <Phone>
    <Face x={35} y={20} size={50} />
    <rect x="20" y="92" width="80" height="26" rx="9" fill="#b8321f" />
    <path d="M60 97v12M54 104l6 6 6-6M52 114h16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
  </Phone>
);

export const CreateArt = () => (
  <Phone>
    <rect x="42" y="14" width="62" height="22" rx="8" fill="#3a3548" />
    <rect x="12" y="50" width="96" height="16" rx="8" fill="#3a3548" />
    <path d="M12 78h96" stroke="#3a3548" strokeWidth="2" />
    <rect x="14" y="88" width="28" height="28" rx="7" fill="#3a3548" />
    <path d="M28 96v12M22 102h12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    <Face x={48} y={88} size={28} />
    <rect x="82" y="88" width="26" height="28" rx="7" fill="#575068" />
    <rect x="14" y="122" width="28" height="18" rx="6" fill="#575068" />
    <rect x="48" y="122" width="28" height="18" rx="6" fill="#575068" />
    <rect x="82" y="122" width="26" height="18" rx="6" fill="#575068" />
    <Ring x={28} y={102} r={19} />
  </Phone>
);

export const WaveArt = () => (
  <Phone>
    <circle cx="20" cy="22" r="8" fill="#3a3548" />
    <circle cx="56" cy="22" r="8" fill="#3a3548" />
    <circle cx="76" cy="22" r="8" fill="#3a3548" />
    <circle cx="99" cy="22" r="11" fill="#3a3548" />
    <Wave x={99} y={22} />
    <Face x={28} y={48} size={64} />
    <Ring x={99} y={22} />
  </Phone>
);

export const SoundArt = () => (
  <Phone>
    <rect x="14" y="14" width="92" height="14" rx="7" fill="#3a3548" />
    <rect x="34" y="34" width="22" height="15" rx="7" fill="#3a3548" />
    <rect x="64" y="34" width="22" height="15" rx="7" fill="#3a3548" />
    {[60, 90, 120].map((y, i) => (
      <g key={y}>
        <rect x="16" y={y} width="20" height="20" rx="5" fill={i ? '#575068' : '#b8321f'} />
        <rect x="44" y={y + 3} width={i ? 34 : 46} height="6" rx="3" fill={i ? '#575068' : '#fff'} />
        <rect x="44" y={y + 13} width="18" height="4" rx="2" fill="#575068" />
      </g>
    ))}
    <Wave x={26} y={70} />
    <rect x="10" y="54" width="100" height="32" rx="9" fill="none" stroke="#ffd60a" strokeWidth="4" />
  </Phone>
);

export const SendArt = () => (
  <Phone>
    <Face x={35} y={26} size={50} />
    <rect x="3" y="108" width="114" height="2" fill="#3a3548" />
    <rect x="12" y="120" width="30" height="14" rx="7" fill="#3a3548" />
    <circle cx="97" cy="127" r="12" fill="#b8321f" />
    <path d="M92 121l12 6-12 6 2-6z" fill="#fff" />
    <Ring x={97} y={127} />
  </Phone>
);
