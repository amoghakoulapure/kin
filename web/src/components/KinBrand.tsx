import React from 'react';

interface KinBrandProps {
  variant?: 'icon' | 'mark' | 'wordmark';
  className?: string;
  /** Render the crisp brand vector tinted to match archival light/dark/gold surfaces */
  tone?: 'brand' | 'paper' | 'ink' | 'gold';
}

export const KinBrand: React.FC<KinBrandProps> = ({
  variant = 'wordmark',
  className = 'h-6 w-auto',
  tone = 'brand',
}) => {
  if (tone === 'brand') {
    const src =
      variant === 'icon'
        ? '/kin-icon.svg'
        : variant === 'mark'
          ? '/kin-mark.svg'
          : '/kin-wordmark.svg';
    return <img src={src} alt="KIN" className={className} draggable={false} />;
  }

  const primary = tone === 'paper' ? '#FAF6EE' : tone === 'gold' ? '#C5A059' : '#231F1D';
  const accent = tone === 'gold' ? '#E4C684' : '#8C5A3C';

  if (variant === 'icon') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="KIN app icon" className={className}>
        <rect width="120" height="120" rx="28" fill="#262B26" />
        <path fill={primary} d="M24 25h20v29l29-29h27L62 61l38 35H72L44 68v28H24z" />
        <path fill={accent} d="M44 54l10-10v15L44 68z" />
      </svg>
    );
  }

  if (variant === 'mark') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="KIN mark" className={className}>
        <path fill={primary} d="M18 18h24v34l34-34h32L63 60l45 42H75L42 69v33H18z" />
        <path fill={accent} d="M42 52l12-12v17L42 69z" />
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 100" role="img" aria-label="KIN" className={className}>
      <g transform="translate(0 0) scale(.833333)">
        <path fill={primary} d="M18 18h24v34l34-34h32L63 60l45 42H75L42 69v33H18z" />
        <path fill={accent} d="M42 52l12-12v17L42 69z" />
      </g>
      <g fill={primary}>
        <path d="M115 24h16v52h-16z" />
        <path d="M148 24h16l28 32V24h16v52h-16l-28-32v32h-16z" />
      </g>
    </svg>
  );
};
