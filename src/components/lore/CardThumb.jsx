import React from 'react';
import { cardPicture, pictureStyle } from '@/lib/cardPicture';

// A lore card's preview picture in a frame (its size and shape from
// className): the chosen part of its cover, or the default figure.
export default function CardThumb({ entry, className = '', imgClassName = '', alt = '' }) {
  const src = cardPicture(entry);
  if (!src) return null;
  return (
    <span className={`block shrink-0 overflow-hidden ${className}`}>
      <img src={src} alt={alt} style={pictureStyle(entry)} draggable={false} className={`h-full w-full object-cover ${imgClassName}`} />
    </span>
  );
}
