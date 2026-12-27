import React from 'react';
import { GripVertical } from 'lucide-react';

// The grip to drag an item by (spread useDragSort's handle(i) onto it).
export default function DragHandle({ className = '', size = 'h-4 w-4', style, ...props }) {
  return (
    <span role="button" tabIndex={-1} {...props} style={{ ...(props.style || {}), ...(style || {}) }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded text-muted-foreground hover:text-foreground ${className}`}>
      <GripVertical className={size} />
    </span>
  );
}
