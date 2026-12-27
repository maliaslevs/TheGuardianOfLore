import React, { useLayoutEffect, useRef } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

// A text box that always grows to fit its full content — never scrolls or clips.
export default function AutoGrowTextarea({ value, className, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <Textarea ref={ref} value={value} rows={1} className={cn('min-h-9 resize-none overflow-hidden break-words', className)} {...props} />;
}