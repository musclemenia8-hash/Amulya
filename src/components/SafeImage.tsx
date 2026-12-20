import React, { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority,
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center p-4 bg-gradient-to-br from-[#F1DCD9] via-[#E8DCC7] to-[#D9AAA8] text-[#49352F] ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          className="opacity-60 mb-2"
          aria-hidden="true"
        >
          <path d="M12 3l2.2 4.8L19 9l-3.6 3.4.9 5L12 15l-4.3 2.4.9-5L5 9l4.8-1.2L12 3z" />
        </svg>
        <span className="font-serif text-base font-medium leading-tight">
          {fallbackLabel || 'Amulya Clothing'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
