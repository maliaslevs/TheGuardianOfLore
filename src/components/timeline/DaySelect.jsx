import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Day picker limited to the number of days in the chosen calendar month.
export default function DaySelect({ value, days, onChange }) {
  const count = Math.max(1, Number(days) || 30);
  const current = Math.min(Math.max(1, Number(value) || 1), count);
  return (
    <Select value={String(current)} onValueChange={v => onChange(Number(v))}>
      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-64">
        {Array.from({ length: count }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{i + 1}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}