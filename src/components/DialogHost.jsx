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
  const [ticked, setTicked] = useState({});
  const inputRef = useRef(null);
  const current = queue[0] || null;
  const ticks = current?.ticks || (current?.tick ? [{ key: 'one', ...current.tick }] : []);

  useEffect(() => subscribeDialogs((req) => setQueue((q) => [...q, req])), []);
  useEffect(() => {
    setTicked(Object.fromEntries(ticks.map((t) => [t.key, !!t.on])));
    if (current?.kind === 'prompt') {
      setValue(current.defaultValue ?? '');
      setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, 30);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const finish = (result) => {
    if (!current) return;
    current.resolve(result);
    setQueue((q) => q.slice(1));
  };
  const ok = () => finish(current.kind === 'confirm' ? (current.ticks ? { ticked } : current.tick ? { ticked: ticked.one } : true) : current.kind === 'prompt' ? value : current.kind === 'choose' ? current.choices?.[0]?.value ?? null : undefined);
  const cancel = () => finish(current.kind === 'confirm' ? false : current.kind === 'prompt' || current.kind === 'choose' ? null : undefined);

  if (!current) return null;
  const danger = !!current.danger;
  const Icon = danger ? AlertTriangle : current.kind === 'alert' ? Info : HelpCircle;
  const many = current.kind === 'choose' && (current.choices || []).length > 4;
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
        {ticks.map((t) => (
          <label key={t.key} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm text-card-foreground">
            <input type="checkbox" checked={!!ticked[t.key]} onChange={(e) => setTicked((v) => ({ ...v, [t.key]: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" />
            <span>{t.label}{t.hint && <span className="mt-0.5 block text-xs text-muted-foreground">{t.hint}</span>}</span>
          </label>
        ))}
        {current.kind === 'prompt' && (
          <Input ref={inputRef} value={value} placeholder={current.placeholder || ''} onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }} />
        )}
        {many && ( // more than fit in a row: a list of its own, the first one the usual choice
          <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto p-1">
            {current.choices.map((c, i) => <Button key={c.value} autoFocus={i === 0} variant={i === 0 ? 'default' : 'outline'} className={i === 0 ? 'col-span-2' : ''} onClick={() => finish(c.value)}>{c.label}</Button>)}
          </div>
        )}
        <AlertDialogFooter>
          {current.kind !== 'alert' && (
            <Button variant="outline" onClick={cancel}>{current.cancelLabel || 'Cancel'}</Button>
          )}
          {many ? null : current.kind === 'choose' ? (current.choices || []).map((c, i) => (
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