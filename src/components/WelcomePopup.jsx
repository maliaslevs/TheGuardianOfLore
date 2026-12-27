import React, { useState } from 'react';
import { Rocket, X, BookOpen, Heart, BookHeadphones } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function WelcomePopup({ onClose, onStartTutorial }) {
  const [seeding, setSeeding] = useState(false);

  const handleStart = async () => {
    setSeeding(true);
    try {
      await onStartTutorial();
    } catch (err) {
      console.error(err);
      setSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={seeding ? undefined : onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>

        {/* Header banner */}
        <div className="relative flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 py-8">
          <button onClick={onClose} disabled={seeding}
            className="absolute right-3 top-3 rounded-lg p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30">
            <X className="h-5 w-5" />
          </button>
          <div className="text-center px-6">
            <Rocket className="mx-auto mb-2 h-10 w-10 text-white" />
            <h1 className="text-3xl font-bold text-white">Welcome to The Guardian of Lore</h1>
          </div>
        </div>

        <div className="space-y-5 overflow-y-auto p-6 sm:p-8">
          {/* Main intro */}
          <p className="text-base leading-relaxed" style={{ color: 'hsl(var(--foreground))' }}>
            Welcome to The Guardian of Lore, your one-stop shop for universe building, made to help authors, dungeon masters and worldbuilding enthusiasts.
          </p>

          {/* What the Lore Librarian does with your lore */}
          <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="flex items-start gap-3">
              <BookHeadphones className="mt-0.5 h-5 w-5 flex-shrink-0" style={{ color: 'hsl(var(--primary))' }} />
              <div>
                <h3 className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>Your lore stays yours</h3>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  The Lore Librarian only checks your lore and answers questions about it, like an oracle. It points out holes and contradictions, but it will never write new lore for you. Your lore is never seen or used by anyone else unless you choose to share it with the community.
                </p>
              </div>
            </div>
          </div>

          {/* Tutorial offer */}
          <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
            <div className="flex items-start gap-3">
              <BookOpen className="mt-0.5 h-5 w-5 flex-shrink-0" style={{ color: 'hsl(var(--primary))' }} />
              <div>
                <h3 className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>New here?</h3>
                <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Start with a guided tutorial universe that shows you round: lore cards, 3D maps you can walk on, buildings and control rooms, timelines, languages and more. A guide in the corner explains each page.
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} disabled={seeding} className="gap-2">
              <Heart className="h-4 w-4" /> Skip for now
            </Button>
            <Button onClick={handleStart} disabled={seeding} className="gap-2">
              {seeding ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Setting up tutorial...
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" /> Start Tutorial
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}