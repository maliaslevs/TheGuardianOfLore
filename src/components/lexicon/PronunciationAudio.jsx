import React, { useState } from 'react';
import { FileAudio, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { ipaToSpeakable } from '@/lib/ipaSpeech';

// Generates a stored MP3 of the IPA pronunciation and plays it back.
export default function PronunciationAudio({ ipa, audioUrl, audioIpa, onChange }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const stale = audioUrl && audioIpa !== ipa;

  const generate = async () => {
    setLoading(true); setError('');
    try {
      const { url } = await base44.integrations.Core.GenerateSpeech({ text: ipaToSpeakable(ipa) });
      onChange({ pronunciation_audio_url: url, pronunciation_audio_ipa: ipa });
    } catch (err) {
      setError(err.message || 'Could not generate audio');
    }
    setLoading(false);
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={generate} disabled={loading || !ipa?.trim()} className="gap-1.5">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileAudio className="h-3.5 w-3.5" />}
        {audioUrl ? 'Regenerate audio file' : 'Generate audio file'}
      </Button>
      {audioUrl && <audio controls src={audioUrl} className="h-8 max-w-full" />}
      {stale && <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Pronunciation changed — regenerate to update.</span>}
      {error && <span className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{error}</span>}
    </div>
  );
}