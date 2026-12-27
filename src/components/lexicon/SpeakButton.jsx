import React from 'react';
import { Volume2 } from 'lucide-react';
import { speakIpa } from '@/lib/ipaSpeech';

// Plays the generated audio file when it matches the current IPA, else the browser voice.
export default function SpeakButton({ ipa, audioUrl, audioIpa, className = '' }) {
  const empty = !ipa?.trim();
  const useFile = audioUrl && audioIpa === ipa;
  const play = (e) => {
    e.stopPropagation();
    if (useFile) new Audio(audioUrl).play();
    else speakIpa(ipa);
  };
  return (
    <button type="button" disabled={empty}
      title={empty ? 'Add an IPA pronunciation to hear it' : `Hear ${ipa}`}
      onClick={play}
      className={`flex shrink-0 items-center justify-center rounded-md border p-2 disabled:opacity-40 hover:bg-[hsl(var(--muted))] ${className}`}
      style={{ color: 'hsl(var(--primary))', borderColor: 'hsl(var(--border))' }}>
      <Volume2 className="h-4 w-4" />
    </button>
  );
}