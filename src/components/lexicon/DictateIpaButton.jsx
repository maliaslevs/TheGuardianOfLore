import React, { useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { transcribeToIpa } from '@/lib/dictateIpa';
import { useAIEnabled } from '@/lib/aiSettings';

// Record yourself saying the word; the IPA is typed in for you.
export default function DictateIpaButton({ word, onResult }) {
  const aiEnabled = useAIEnabled();
  const [state, setState] = useState('idle'); // idle | recording | working
  const [error, setError] = useState('');
  const recRef = useRef(null);

  const start = async () => {
    setError('');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    if (!stream) { setError('Microphone access was blocked'); return; }
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setState('working');
      try {
        const blob = new Blob(chunks, { type: rec.mimeType });
        const ipa = await transcribeToIpa(base44, blob, word);
        if (ipa) onResult(ipa); else setError('Could not hear a word — try again');
      } catch (err) {
        setError(err.message || 'Transcription failed');
      }
      setState('idle');
    };
    rec.start();
    recRef.current = rec;
    setState('recording');
  };

  const stop = () => recRef.current?.stop();

  if (!aiEnabled) return null;

  return (
    <div className="flex shrink-0 flex-col items-end">
      <button type="button" onClick={state === 'recording' ? stop : start} disabled={state === 'working'}
        title={state === 'recording' ? 'Stop recording' : 'Say the word to type its IPA'}
        className="flex items-center justify-center rounded-md border p-2 hover:bg-[hsl(var(--muted))] disabled:opacity-50"
        style={{ borderColor: 'hsl(var(--border))', color: state === 'recording' ? 'hsl(var(--destructive))' : 'hsl(var(--primary))' }}>
        {state === 'working' ? <Loader2 className="h-4 w-4 animate-spin" /> : state === 'recording' ? <Square className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
      </button>
      {error && <span className="mt-1 text-[10px]" style={{ color: 'hsl(var(--destructive))' }}>{error}</span>}
    </div>
  );
}