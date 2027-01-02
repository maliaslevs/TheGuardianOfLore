import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { onDesktop } from '@/lib/desktop';
import { PROVIDERS, USUAL_PROVIDER, getApiKey, setApiKey, testConnection, listModels, aiRoom, allowHeavy, memoryHere } from '@/lib/llm';
import { AI_EXTRAS, useAISettings } from '@/lib/aiSettings';
import OllamaGuide from '@/components/ai/OllamaGuide';

const muted = { color: 'hsl(var(--muted-foreground))' };

export default function AISettingsDialog({ open, onOpenChange }) {
  const { user, checkUserAuth } = useAuth(), chosen = useAISettings();
  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState(USUAL_PROVIDER);
  const [models, setModels] = useState({});
  const [baseUrls, setBaseUrls] = useState({});
  const [apiKey, setKey] = useState('');
  const [found, setFound] = useState([]);
  const [status, setStatus] = useState({ busy: false, text: '', error: false });
  const [saving, setSaving] = useState(false);
  const [extras, setExtras] = useState({});
  const [heavy, setHeavy] = useState(null); // the chosen model may be too big for this computer
  const [guide, setGuide] = useState(false); // showing how to set up Ollama

  useEffect(() => {
    if (!open) return;
    const s = chosen;
    setEnabled(s.enabled);
    setProvider(PROVIDERS[s.provider] ? s.provider : USUAL_PROVIDER);
    setModels(s.models || {});
    setBaseUrls(s.base_urls || {});
    setExtras(s.extras || {});
    setGuide(false);
    setKey('');
    setFound([]);
    setStatus({ busy: false, text: '', error: false });
  }, [open]);

  const preset = PROVIDERS[provider];
  const model = models[provider] ?? preset.defaultModel ?? '';
  const baseUrl = baseUrls[provider] ?? preset.baseUrl ?? '';
  const hasSavedKey = Boolean(getApiKey(provider));
  const current = { enabled, provider, models, base_urls: baseUrls, extras };
  const draft = { provider, model, baseUrl, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) };

  const run = async (fn, onOk) => {
    setStatus({ busy: true, text: '', error: false }); setHeavy(null);
    try { setStatus({ busy: false, text: onOk(await fn(current, draft)), error: false }); }
    catch (err) { setStatus({ busy: false, text: err.message, error: true }); }
  };

  const save = async () => {
    setSaving(true);
    try {
      if (apiKey.trim()) setApiKey(provider, apiKey.trim());
      await base44.auth.updateMe({ ai_settings: { ...(user?.ai_settings || {}), ...current } });
      await checkUserAuth();
      onOpenChange(false);
    } catch (err) {
      setStatus({ busy: false, text: `Could not save: ${err.message}`, error: true });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{guide ? 'Set up Ollama' : 'AI Settings'}</DialogTitle>
          <DialogDescription>{guide ? 'A free AI on your own computer, step by step.' : onDesktop ? 'These settings and your API keys stay on this computer.' : 'These settings follow your account. API keys stay in this browser only.'}</DialogDescription>
        </DialogHeader>

        {guide ? (
          <OllamaGuide address={baseUrls.ollama} onBack={() => setGuide(false)} onUse={(m) => {
            setEnabled(true); setProvider('ollama'); setModels((all) => ({ ...all, ollama: m })); setKey(''); setFound([]); setGuide(false);
            setStatus({ busy: false, text: 'Ollama is chosen. Press Save to start using it.', error: false });
          }} />
        ) : (<>
        <div className="space-y-4 py-2">
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <div>
              <Label htmlFor="ai-on">AI features</Label>
              <p className="text-xs" style={muted}>
                Lore Librarian, Book Import, AI word lists, pronunciation dictation and cross-planet timeline links.
                When off, the app is completely AI-free.
              </p>
            </div>
            <Switch id="ai-on" checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <button type="button" onClick={() => setGuide(true)} className="w-full rounded-lg border p-3 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
            <span className="text-sm font-medium">New to this? Set up a free AI on your own computer</span>
            <span className="block text-xs" style={muted}>A step-by-step guide to installing Ollama. No account, no fee, and your lore stays on your machine.</span>
          </button>

          {enabled && (
            <>
              <fieldset className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
                <legend className="px-1 text-sm font-medium">Extra helpers</legend>
                {AI_EXTRAS.map((x) => (
                  <div key={x.id} className="flex items-center justify-between gap-3">
                    <div><Label htmlFor={`ai-${x.id}`}>{x.label}</Label><p className="text-xs" style={muted}>{x.text}</p></div>
                    <Switch id={`ai-${x.id}`} checked={!!extras[x.id]} onCheckedChange={(on) => setExtras((all) => ({ ...all, [x.id]: on }))} />
                  </div>
                ))}
              </fieldset>
              <div className="space-y-1.5">
                <Label htmlFor="ai-provider">AI provider</Label>
                <select id="ai-provider" value={provider}
                  onChange={(e) => { setProvider(e.target.value); setKey(''); setFound([]); setStatus({ busy: false, text: '', error: false }); }}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' }}>
                  {Object.entries(PROVIDERS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
                </select>
                <p className="text-xs" style={muted}>Which is best? Claude reads the most lore at once and is the most careful; you pay Anthropic for what you use. For a free and private one, choose Ollama with a gemma4 that suits your computer’s memory (gemma4:e4b-it-qat for 16 GB). Avoid older small models such as nous-hermes2: they can’t hold enough to read your lore.</p>
                {provider === 'base44' && <p className="text-xs" style={muted}>Uses the AI included with Base44. No setup needed.</p>}
                {preset.local && (
                  <p className="text-xs" style={muted}>
                    Runs on your own computer, no account needed. Download a model (gemma4:e4b-it-qat is a good one for this app and a computer with 16 GB of memory) and keep the app running.
                    {provider === 'ollama' && <> <button type="button" className="underline" onClick={() => setGuide(true)}>Show me how to set up Ollama</button>.</>}
                    {!onDesktop && ' Works best in Chrome or Edge; Safari blocks web pages from reaching programs on your computer.'}
                  </p>
                )}
                {provider === 'custom' && <p className="text-xs" style={muted}>Any server that speaks the OpenAI chat format, such as vLLM, llama.cpp, Jan or a hosted Hermes endpoint.</p>}
                {provider !== 'base44' && <p className="text-xs" style={muted}>{onDesktop ? 'Voice dictation and generated sound files are only in the online app.' : 'Voice dictation still uses Base44 to turn speech into text; only the pronunciation step uses this provider.'}</p>}
              </div>

              {provider !== 'base44' && provider !== 'anthropic' && (
                <div className="space-y-1.5">
                  <Label htmlFor="ai-url">Server address</Label>
                  <Input id="ai-url" value={baseUrl} onChange={(e) => setBaseUrls({ ...baseUrls, [provider]: e.target.value })} placeholder="http://localhost:8000/v1" />
                </div>
              )}

              {(preset.needsKey || provider === 'custom') && (
                <div className="space-y-1.5">
                  <Label htmlFor="ai-key">API key{preset.needsKey ? '' : ' (if the server needs one)'}</Label>
                  <Input id="ai-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => setKey(e.target.value)}
                    placeholder={hasSavedKey ? 'A key is saved in this browser. Paste a new one to replace it.' : 'Paste your key'} />
                  <p className="text-xs" style={muted}>
                    {onDesktop ? 'Saved only on this computer.' : "Saved only in this browser, never on Base44. You'll need to enter it again on other devices."}
                    {hasSavedKey && <> <button type="button" className="underline" onClick={() => { setApiKey(provider, ''); setKey(''); setStatus({ busy: false, text: 'Key removed from this browser.', error: false }); }}>Remove saved key</button></>}
                  </p>
                </div>
              )}

              {provider !== 'base44' && (
                <div className="space-y-1.5">
                  <Label htmlFor="ai-model">Model</Label>
                  <div className="flex gap-2">
                    <Input id="ai-model" list="ai-model-list" value={model} onChange={(e) => setModels({ ...models, [provider]: e.target.value })} placeholder={preset.defaultModel || 'e.g. gemma4:e4b-it-qat'} />
                    <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" disabled={status.busy}
                      onClick={() => run(listModels, (list) => { setFound(list); return list.length ? `Found ${list.length} models. Click the model box to pick one.` : 'No models found on this server.'; })}>
                      Find models
                    </Button>
                  </div>
                  <datalist id="ai-model-list">{found.map((m) => <option key={m} value={m} />)}</datalist>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="sm" disabled={status.busy}
                  onClick={() => run(async (...a) => [await testConnection(...a), (await aiRoom(...a)).small], ([there, small]) => { setHeavy(there.heavy); return `${there.text}${small ? ` But ${small} can only take in a few pages at once, which is too little for the Lore Librarian. Choose one that holds more, such as gemma4:e4b-it-qat.` : ''}`; })}>
                  {status.busy ? 'Checking…' : 'Test connection'}
                </Button>
              </div>
            </>
          )}
          {heavy && heavy.model === model.trim() && provider === 'ollama' && (
            <div role="alert" className="space-y-2 rounded-md border p-2 text-xs" style={{ borderColor: 'hsl(var(--destructive))' }}>
              <p>{heavy.text} A lighter one, such as {memoryHere() >= 16 ? 'gemma4:e4b-it-qat' : 'llama3.2:3b'}, is safer: the Ollama guide shows how to get it.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => { allowHeavy(heavy.model); setHeavy(null); setStatus({ busy: false, text: `${heavy.model} may be used on this computer. Save your work before you first ask it something.`, error: false }); }}>Use it anyway</Button>
            </div>
          )}
          {status.text && <p className="text-xs" style={{ color: status.error ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }}>{status.text}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
        </>)}
      </DialogContent>
    </Dialog>
  );
}
