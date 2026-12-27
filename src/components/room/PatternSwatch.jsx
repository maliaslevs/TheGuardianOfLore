import React from 'react';
import useSwatch from '@/hooks/useSwatch';

// A pattern's little picture, or a plain patch while it is being drawn.
export default function PatternSwatch({ k, className, style }) {
  const src = useSwatch(k);
  return src ? <img src={src} alt="" className={className} style={style} /> : <span aria-hidden="true" className={`${className} block bg-white/10`} />;
}
