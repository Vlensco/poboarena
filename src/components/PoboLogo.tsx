'use client';

import React from 'react';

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
    sm: 'h-7 sm:h-8 w-auto',
    md: 'h-9 sm:h-11 w-auto',
    lg: 'h-12 sm:h-14 w-auto',
  }[size];

  const wordFill = variant === 'dark' ? '#111113' : '#FFFFFF';

  const svgContent = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 510 182"
      fill="none"
      className={`${sizeClasses} shrink-0 select-none ${className}`}
      role="img"
      aria-label="POBO"
    >
      {/* Upper Red Wing Swoosh */}
      <path d="M52 14 C138 14 236 32 308 62 L206 76 L52 14 Z" fill="#ED3237" />
      {/* Lower Red Wing Dart */}
      <path d="M110 56 L195 79 L14 176 L110 56 Z" fill="#ED3237" />

      {/* BOLD GEOMETRIC "POBO" WORDMARK */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M140 96 H207 C218 96 225 103 225 114 V134 C225 145 218 152 207 152 H166 V170 H140 V96 Z M166 114 V134 H196 C199 134 201 132 201 129 V119 C201 116 199 114 196 114 H166 Z"
        fill={wordFill}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M232 108 C232 100 238 96 246 96 H302 C310 96 316 100 316 108 V158 C316 166 310 170 302 170 H246 C238 170 232 166 232 158 V108 Z M258 115 V151 H290 V115 H258 Z"
        fill={wordFill}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M324 96 H392 C402 96 408 102 408 111 V123 C408 128 405 131 399 133 C405 135 408 138 408 144 V155 C408 164 402 170 392 170 H324 V96 Z M350 112 V126 H381 C383 126 385 124 385 122 V116 C385 114 383 112 381 112 H350 Z M350 140 V154 H381 C383 154 385 152 385 150 V144 C385 142 383 140 381 140 H350 Z"
        fill={wordFill}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M416 108 C416 100 422 96 430 96 H486 C494 96 500 100 500 108 V158 C500 166 494 170 486 170 H430 C422 170 416 166 416 158 V108 Z M442 115 V151 H474 V115 H442 Z"
        fill={wordFill}
      />
    </svg>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus:outline-none hover:opacity-90 transition cursor-pointer"
        title="POBO ARENA Homepage"
      >
        {svgContent}
      </button>
    );
  }

  return svgContent;
};
