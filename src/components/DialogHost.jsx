import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Info, HelpCircle } from 'lucide-react';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { subscribeDialogs } from '@/lib/dialogs';

// Shows confirm / alert / prompt dialogs (see lib/dialogs) one at a time, in the
// current theme's colours (they follow whatever theme the page has applied).
export default function DialogHost() {
  const [queue, setQueue] = useState([]);
  const [value, setValue] = useState('');
  const inputRef = useRef(null);
  const current = queue[0] || null;

  useEffect(() => subscribeDialogs((req) => setQueue((q) => [...q, req])), []);
  useEffect(() => {
    if (current?.kind === 'prompt') {
      setValue(current.defaultValue ?? '');
      setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, 30);
    }
  }, [current]);

  const finish = (result) => {
    if (!current) return;
    current.resolve(result);
    setQueue((q) => q.slice(1));
  };
  const ok = () => finish(current.kind === 'confirm' ? true : current.kind === 'prompt' ? value : current.kind === 'choose' ? current.choices?.[0]?.value ?? null : undefined);
  const cancel = () => finish(current.kind === 'confirm' ? false : current.kind === 'prompt' || current.kind === 'choose' ? null : undefined);

  if (!current) return null;
  const danger = !!current.danger;
  const Icon = danger ? AlertTriangle : current.kind === 'alert' ? Info : HelpCircle;
  const title = current.title || (current.kind === 'alert' ? 'Heads up' : current.kind === 'prompt' ? 'Enter a value' : 'Are you sure?');

  return (
    <AlertDialog open onOpenChange={(o) => { if (!o) cancel(); }}>
      <AlertDialogContent className="border-border bg-card text-card-foreground"
        onKeyDown={(e) => { if (e.key === 'Enter' && current.kind !== 'prompt' && !e.shiftKey && !e.target.closest?.('button')) { e.preventDefault(); ok(); } }}>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-card-foreground">
            <Icon className="h-5 w-5 shrink-0" style={{ color: danger ? 'hsl(var(--destructive))' : 'hsl(var(--primary))' }} />
            {title}
          </AlertDialogTitle>
          {current.message && (
            <AlertDialogDescription className="whitespace-pre-line text-muted-foreground">{current.message}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {current.kind === 'prompt' && (
          <Input ref={inputRef} value={value} placeholder={current.placeholder || ''} onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }} />
        )}
        <AlertDialogFooter>
          {current.kind !== 'alert' && (
            <Button variant="outline" onClick={cancel}>{current.cancelLabel || 'Cancel'}</Button>
          )}
          {current.kind === 'choose' ? (current.choices || []).map((c, i) => (
            <Button key={c.value} autoFocus={i === 0} onClick={() => finish(c.value)}>{c.label}</Button>
          )) : (
            <Button autoFocus={current.kind !== 'prompt'} onClick={ok}
              variant={danger ? 'destructive' : 'default'}>
              {current.confirmLabel || (current.kind === 'alert' ? 'OK' : current.kind === 'prompt' ? 'OK' : danger ? 'Delete' : 'OK')}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}