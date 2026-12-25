'use client';

import React from 'react';
import Image from 'next/image';
import { useCms } from './CmsProvider';
import { DEFAULT_LOGO_DARK, DEFAULT_LOGO_LIGHT } from '@/lib/cms';

interface PoboLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  className?: string;
  onClick?: () => void;
}

export const PoboLogo: React.FC<PoboLogoProps> = ({
  size = 'md',
  variant = 'light',
  className = '',
  onClick,
}) => {
  const sizeClasses = {
    sm: 'h-7 w-auto',
    md: 'h-9 sm:h-11 w-auto',
    lg: 'h-12 sm:h-14 w-auto',
  }[size];

  const { theme } = useCms();
  const src = variant === 'dark' ? theme.logoDark : theme.logoLight;
  const cls = `${sizeClasses} shrink-0 select-none ${className}`;
  const logo =
    src === DEFAULT_LOGO_LIGHT || src === DEFAULT_LOGO_DARK ? (
      <Image src={src} alt="POBO" width={640} height={197} sizes="192px" loading="eager" className={cls} />
    ) : (
      // Admin-uploaded logo (any aspect ratio), served as-is.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="POBO" className={`${cls} max-w-[200px] object-contain`} />
    );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus:outline-none hover:opacity-90 transition cursor-pointer"
        title="POBO ARENA Homepage"
      >
        {logo}
      </button>
    );
  }

  return logo;
};
