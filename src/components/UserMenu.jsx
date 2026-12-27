import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { onDesktop } from '@/lib/desktop';
import { LogOut, User as UserIcon, ChevronDown, Archive, Info, Sparkles, SquareArrowOutUpRight, AppWindow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { openInNewTab, openInNewWindow } from '@/lib/newTab';
import AISettingsDialog from '@/components/AISettingsDialog';
import { Button } from '@/components/ui/button';

export default function UserMenu() {
  const { user, isAuthenticated, logout, navigateToLogin } = useAuth();
  const [open, setOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!isAuthenticated || !user) {
    return (
      <Button variant="outline" size="sm" onClick={() => navigateToLogin()} className="gap-2">
        <UserIcon className="h-4 w-4" /> Log In
      </Button>
    );
  }

  const initial = (user.full_name || user.email || '?')[0].toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
          {initial}
        </div>
        <ChevronDown className="h-3.5 w-3.5 opacity-50" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-56 rounded-lg border shadow-xl z-50" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
          <div className="border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <p className="text-sm font-semibold truncate" style={{ color: 'hsl(var(--foreground))' }}>
              {user.full_name || 'User'}
            </p>
            <p className="text-xs truncate" style={{ color: 'hsl(var(--muted-foreground))' }}>{onDesktop ? 'On this computer' : user.email}</p>
          </div>
          <button
            onClick={() => { setOpen(false); setAiOpen(true); }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--foreground))' }}
          >
            <Sparkles className="h-4 w-4" /> AI Settings
          </button>
          <Link to="/backup" onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--foreground))' }}
          >
            <Archive className="h-4 w-4" /> Backup
          </Link>
          {!onDesktop && <button
            onClick={() => { setOpen(false); openInNewTab(); }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--foreground))' }}
          >
            <SquareArrowOutUpRight className="h-4 w-4" /> Open in a new tab
          </button>}
          <button
            onClick={() => { setOpen(false); openInNewWindow(); }}
            className={`flex w-full ${onDesktop ? '' : '[@media(pointer:coarse)]:hidden'} items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]`}
            style={{ color: 'hsl(var(--foreground))' }}
          >
            <AppWindow className="h-4 w-4" /> Open in a new window
          </button>
          <Link to="/about" onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--foreground))' }}
          >
            <Info className="h-4 w-4" /> About the app
          </Link>
          {!onDesktop && <button
            onClick={() => { setOpen(false); logout(); }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--destructive))' }}
          >
            <LogOut className="h-4 w-4" /> Log Out
          </button>}
        </div>
      )}
      <AISettingsDialog open={aiOpen} onOpenChange={setAiOpen} />
    </div>
  );
}