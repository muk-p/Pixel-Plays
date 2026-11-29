"use client";

import React from 'react';
import Image from 'next/image';
import { getImageUrl } from '../../config/api';
import localImageLoader, { isRemoteImageSource } from '../../config/ImageLoader';

export default function PartImage({ src, alt = '', sizes, className = 'object-contain p-2' }) {
  const imageUrl = getImageUrl(src);
  return (
    <Image
      loader={localImageLoader}
      src={imageUrl}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={isRemoteImageSource(imageUrl)}
      className={className}
    />
  );
}
