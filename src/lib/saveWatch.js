import { toast } from '@/components/ui/use-toast';

// A last safety net: a change sent to the server that failed, and that nothing
// else on the page spoke up about, is never lost without a word.
let last = 0;
window.addEventListener('unhandledrejection', (e) => {
  const c = e.reason?.originalError?.config; if (!c || !/^(post|put|patch|delete)$/i.test(c.method || '') || !/entities\//.test(c.url || '')) return;
  if (Date.now() - last < 5000) return; last = Date.now();
  toast({ title: 'Something wasn’t saved', description: 'Your last change may not have reached the server. Please check your connection and try it again.', variant: 'destructive' });
});
