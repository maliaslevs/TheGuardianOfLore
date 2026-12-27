import React from 'react';

// A resource's picture if it has one, otherwise its emoji icon. Sized and
// styled by the caller's box classes (e.g. "h-12 w-12 rounded-lg text-2xl").
export default function GoodIcon({ good, className = '', style }) {
  const url = good?.image_url;
  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden ${className}`} style={style}>
      {url ? <img src={url} alt={good?.name || ''} className="h-full w-full object-cover" /> : (good?.icon || '📦')}
    </div>
  );
}
