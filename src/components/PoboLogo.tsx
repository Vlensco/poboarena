'use client';

import React from 'react';
import Image from 'next/image';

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

  const logo = (
    <Image
      src={variant === 'dark' ? '/pobo-hitam.png' : '/pobo.png'}
      alt="POBO"
      width={640}
      height={197}
      sizes="192px"
      loading="eager"
      className={`${sizeClasses} shrink-0 select-none ${className}`}
    />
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
