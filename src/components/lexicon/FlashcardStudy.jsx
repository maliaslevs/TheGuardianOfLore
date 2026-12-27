import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Shuffle, X, Volume2, Check, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';

const SWAP_MODES = [
  { key: 'native_to_translation', label: 'Native → Translation', front: 'word', back: 'translation' },
  { key: 'translation_to_native', label: 'Translation → Native', front: 'translation', back: 'word' },
];

export default function FlashcardStudy({ lexemes, languageName, onClose }) {
  const [direction, setDirection] = useState('native_to_translation');
  const [shuffled, setShuffled] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(new Set());

  const deck = useMemo(() => {
    const valid = lexemes.filter(l => l.word && l.translation);
    if (!shuffled) return valid;
    const copy = [...valid];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [lexemes, shuffled]);

  const current = deck[index];

  const next = useCallback(() => {
    setFlipped(false);
    setTimeout(() => setIndex(i => Math.min(i + 1, deck.length - 1)), 150);
  }, [deck.length]);

  const prev = useCallback(() => {
    setFlipped(false);
    setTimeout(() => setIndex(i => Math.max(i - 1, 0)), 150);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(f => !f); }
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  const frontField = SWAP_MODES.find(m => m.key === direction)?.front || 'word';
  const backField = SWAP_MODES.find(m => m.key === direction)?.back || 'translation';

  const markKnown = (isKnown) => {
    if (!current) return;
    const id = current.id;
    const next = new Set(known);
    if (isKnown) next.add(id); else next.delete(id);
    setKnown(next);
    if (index < deck.length - 1) next_card();
  };

  const next_card = () => {
    setFlipped(false);
    setTimeout(() => setIndex(i => Math.min(i + 1, deck.length - 1)), 150);
  };

  const restart = () => { setIndex(0); setFlipped(false); setKnown(new Set()); };
  const changeDirection = (dir) => { setDirection(dir); setFlipped(false); };

  if (deck.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)' }}>
        <div className="relative w-full max-w-md rounded-2xl border p-8 text-center" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
          <Button variant="ghost" size="icon" onClick={onClose} className="absolute right-3 top-3"><X className="h-5 w-5" /></Button>
          <p className="text-lg font-medium" style={{ color: 'hsl(var(--foreground))' }}>No words to study yet.</p>
          <p className="mt-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Add words with both a conlang word and a translation to build your deck.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: 'rgba(0,0,0,0.92)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <h2 className="text-lg font-bold text-white">Flashcards — {languageName}</h2>
          <p className="text-sm text-white/50">Card {index + 1} of {deck.length} · {known.size} known</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} className="text-white hover:bg-white/10"><X className="h-5 w-5" /></Button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-6 pb-4">
        <div className="flex rounded-lg border border-white/15 p-1">
          {SWAP_MODES.map(mode => (
            <button key={mode.key} onClick={() => changeDirection(mode.key)}
              className="rounded-md px-4 py-1.5 text-xs font-medium transition-colors"
              style={direction === mode.key ? { background: 'white', color: 'black' } : { color: 'rgba(255,255,255,0.6)' }}>
              {mode.label}
            </button>
          ))}
        </div>
        <button onClick={() => setShuffled(s => !s)}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 hover:bg-white/10"
          style={shuffled ? { background: 'rgba(255,255,255,0.15)', color: 'white' } : {}}>
          <Shuffle className="h-3.5 w-3.5" /> Shuffle
        </button>
        <button onClick={restart}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 hover:bg-white/10">
          <RotateCcw className="h-3.5 w-3.5" /> Restart
        </button>
      </div>

      {/* Progress bar */}
      <div className="mx-auto w-full max-w-2xl px-6">
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${((index + 1) / deck.length) * 100}%`, background: 'white' }} />
        </div>
      </div>

      {/* Card */}
      <div className="flex flex-1 items-center justify-center px-6 py-4">
        <div className="w-full max-w-2xl" style={{ perspective: '1500px' }}>
          <div
            onClick={() => setFlipped(f => !f)}
            className="relative w-full cursor-pointer transition-transform duration-300"
            style={{ transformStyle: 'preserve-3d', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)', minHeight: '320px' }}
          >
            {/* Front */}
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-white/15 p-8"
              style={{ backfaceVisibility: 'hidden', background: 'hsl(var(--card))' }}>
              {current?.part_of_speech && (
                <span className="absolute left-5 top-5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/60">{current.part_of_speech}</span>
              )}
              {current?.pronunciation && frontField === 'word' && (
                <span className="absolute right-5 top-5 font-mono text-sm text-white/40">{current.pronunciation}</span>
              )}
              <p className="text-sm uppercase tracking-widest text-white/40">{frontField === 'word' ? `${languageName} Word` : 'Translation'}</p>
              <p className="mt-4 text-center text-5xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{current?.[frontField]}</p>
              <p className="mt-8 text-sm text-white/30">Click to flip</p>
            </div>
            {/* Back */}
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-white/15 p-8"
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: 'hsl(var(--primary))' }}>
              <p className="text-sm uppercase tracking-widest text-white/50">{backField === 'word' ? `${languageName} Word` : 'Translation'}</p>
              <p className="mt-4 text-center text-5xl font-bold text-white">{current?.[backField]}</p>
              {current?.definition && (
                <p className="mt-6 max-w-md text-center text-base text-white/70">{current.definition}</p>
              )}
              {current?.origin && (
                <p className="mt-3 text-xs text-white/40">Origin: {current.origin}</p>
              )}
              <p className="mt-8 text-sm text-white/40">Click to flip back</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer controls */}
      <div className="flex items-center justify-center gap-3 px-6 pb-8">
        <Button variant="outline" onClick={prev} disabled={index === 0} className="gap-2 border-white/15 bg-transparent text-white hover:bg-white/10 hover:text-white">
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        {flipped ? (
          <>
            <Button variant="outline" onClick={() => markKnown(false)} className="gap-2 border-white/15 bg-transparent text-white/60 hover:bg-white/10 hover:text-white">
              <Minus className="h-4 w-4" /> Don't Know
            </Button>
            <Button onClick={() => markKnown(true)} className="gap-2 bg-white text-black hover:bg-white/90">
              <Check className="h-4 w-4" /> Know It
            </Button>
          </>
        ) : (
          <Button onClick={() => setFlipped(true)} className="px-8">Flip Card</Button>
        )}
        <Button variant="outline" onClick={next} disabled={index === deck.length - 1} className="gap-2 border-white/15 bg-transparent text-white hover:bg-white/10 hover:text-white">
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {index === deck.length - 1 && known.size > 0 && (
        <div className="pb-6 text-center">
          <p className="text-sm text-white/50">You marked {known.size} of {deck.length} words as known. <button onClick={restart} className="underline text-white/70 hover:text-white">Study again</button></p>
        </div>
      )}
    </div>
  );
}