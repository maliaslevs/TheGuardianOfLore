import React from 'react';
import { useBack } from '@/lib/navHistory';

// "← previous page" — returns to the page you came from (or a parent page when
// this one was opened directly).
export default function BackLink({ fallback, fallbackLabel, skipPrefix = null, className = 'text-xs opacity-50 hover:opacity-100', style }) {
  const { label, go } = useBack(fallback, fallbackLabel, skipPrefix);
  return (
    <button type="button" onClick={go} className={`${className} max-w-full truncate text-left`} title={`Back to ${label || 'the previous page'}`}
      style={{ color: 'hsl(var(--foreground))', ...style }}>
      ← {label}
    </button>
  );
}
