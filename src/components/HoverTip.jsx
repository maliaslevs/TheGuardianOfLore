import React from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// Small hover popup that explains what the wrapped button does.
export default function HoverTip({ label, side = 'top', children }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild data-hovertip="">{children}</TooltipTrigger>
        <TooltipContent side={side} className="text-xs">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}