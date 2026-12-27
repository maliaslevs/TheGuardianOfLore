import { useState } from 'react';
import { toast } from '@/components/ui/use-toast';

// Runs one async action at a time, tracking which is busy and toasting the outcome.
export default function useBusyAction() {
  const [busy, setBusy] = useState(null);
  const run = async (key, fn, successMsg) => {
    setBusy(key);
    try {
      const result = await fn();
      if (successMsg) toast({ title: typeof successMsg === 'function' ? successMsg(result) : successMsg });
    } catch (err) {
      toast({ title: 'Something went wrong', description: err.message, variant: 'destructive' });
    }
    setBusy(null);
  };
  return { busy, run };
}