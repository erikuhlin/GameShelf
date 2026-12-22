'use client';

import React, { useState, useEffect } from 'react';
import { Newspaper } from 'lucide-react';
import { upgradeNewsImageUrl } from '@/lib/newsImage';

interface NewsImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
}

export function NewsImage({
  src,
  alt,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover group-hover:scale-105 transition duration-300',
  loading = 'lazy',
}: NewsImageProps) {
  const resolvedSrc = upgradeNewsImageUrl(src) ?? src;
  const [isLowRes, setIsLowRes] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsLowRes(false);
    setHasError(false);
  }, [resolvedSrc]);

  if (hasError || !resolvedSrc) {
    return (
      <div className={`flex items-center justify-center bg-zinc-950 ${className}`}>
        <Newspaper className="w-6 h-6 text-zinc-700" />
      </div>
    );
  }

  if (isLowRes) {
    return (
      <div className={`relative overflow-hidden bg-zinc-950 flex items-center justify-center p-4 ${className}`}>
        <img
          src={resolvedSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45 pointer-events-none"
          loading={loading}
        />
        <div className="absolute inset-0 bg-black/35 pointer-events-none" />
        <img
          src={resolvedSrc}
          alt={alt}
          className="relative z-10 max-h-full max-w-full object-contain rounded-lg shadow-lg"
          loading={loading}
          onError={() => setHasError(true)}
        />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={imgClassName}
      loading={loading}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth < 380) {
          setIsLowRes(true);
        }
      }}
      onError={() => setHasError(true)}
    />
  );
}
