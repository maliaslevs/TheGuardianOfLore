import { onDesktop } from '@/lib/desktop';

const at = (path) => (path ? new URL(path, window.location.origin).href : window.location.href);
// Opens a page of the app (the current one by default) in a new browser tab, or a new window on the desktop, which has no tabs.
export function openInNewTab(path) { window.open(at(path), '_blank', 'noopener'); }
// Opens it in a window of its own, a little down and to the right of this one.
export function openInNewWindow(path) {
  if (onDesktop) { openInNewTab(path); return; }
  const s = window.screen, w = Math.min(1280, Math.round(s.availWidth * 0.8)), h = Math.min(900, Math.round(s.availHeight * 0.86)), x = Math.max(0, Math.min((window.screenX || 0) + 48, (s.availLeft || 0) + s.availWidth - w)), y = Math.max(0, Math.min((window.screenY || 0) + 48, (s.availTop || 0) + s.availHeight - h));
  window.open(at(path), '_blank', `noopener,popup,width=${w},height=${h},left=${x},top=${y}`);
}
