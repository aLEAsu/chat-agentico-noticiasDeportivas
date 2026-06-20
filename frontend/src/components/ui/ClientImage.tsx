'use client';

import React, { useState } from 'react';

interface ClientImageProps {
  src: string;
  alt?: string;
  className?: string;
}

export default function ClientImage({ src, alt = '', className = '' }: ClientImageProps) {
  const [isError, setIsError] = useState(false);

  if (isError) {
    return null;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`block w-full h-full ${className}`}
      onError={() => setIsError(true)}
      style={{ objectFit: 'cover' }}
    />
  );
}
