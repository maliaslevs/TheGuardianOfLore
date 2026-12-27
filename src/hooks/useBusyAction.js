import { useState } from 'react';
import { toast } from '@/components/ui/use-toast';

// Runs one async action at a time, tracking which is busy and toasting the outcome.
export default function useBusyAction() {
  const [busy, setBusy] = useState(null);
  const run = async (key, fn, successMsg) => {
    setBusy(key);
    try {
      const result = await fn();
      // a message, or { title, description }; nothing when there is nothing to say
      const say = typeof successMsg === 'function' ? successMsg(result) : successMsg;
      if (say) toast(typeof say === 'string' ? { title: say } : say);
    } catch (err) {
      toast({ title: 'Something went wrong', description: err.message, variant: 'destructive' });
    }
    setBusy(null);
  };
  return { busy, run };
}