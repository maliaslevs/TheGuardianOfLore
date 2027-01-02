import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { onDesktop } from '@/lib/desktop';
import { DEFAULT_AI_SETTINGS, PROVIDERS, aiRoom, modelsByWeight, testConnection } from '@/lib/llm';

const muted = { color: 'hsl(var(--muted-foreground))' };
const line = { borderColor: 'hsl(var(--border))' };
const SYSTEMS = [['mac', 'Mac'], ['windows', 'Windows'], ['linux', 'Linux']];
// Names and download sizes from ollama.com/library, December 2026.
const MODELS = [
  { id: 'llama3.2:3b', memory: '8 GB', size: '2 GB', text: 'Quick and small. Fine for simple questions; it will miss things.' },
  { id: 'gemma4:e4b-it-qat', memory: '16 GB', size: '6 GB', text: 'A good middle choice for most computers.' },
  { id: 'gemma4:12b-it-qat', memory: '24 GB', size: '7 GB', text: 'A bigger one of the same family, a little slower.' },
  { id: 'gemma4:12b-it-q8_0', memory: '32 GB or more', size: '13 GB', text: 'The most careful of these. Best for checking continuity and making cards.' },
];
const mySystem = () => { const a = `${navigator.userAgentData?.platform || ''} ${navigator.platform || ''} ${navigator.userAgent}`; return /win/i.test(a.replace(/darwin/gi, '')) ? 'windows' : /mac|iphone|ipad/i.test(a) ? 'mac' : /linux|x11/i.test(a) ? 'linux' : 'mac'; };

function Command({ children }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(children); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* it can still be selected */ } };
  return (
    <div className="flex items-start gap-2 rounded-md border px-2 py-1.5" style={{ ...line, background: 'hsl(var(--muted))' }}>
      <code className="min-w-0 flex-1 select-all whitespace-pre-wrap break-all font-mono text-xs">{children}</code>
      <button type="button" onClick={copy} aria-label="Copy" title="Copy" className="shrink-0 rounded p-0.5 hover:opacity-70">{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button>
    </div>
  );
}
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">{children} <ExternalLink className="h-3 w-3" /></a>;
const Step = ({ n, title, children }) => (
  <li className="flex gap-3">
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{n}</span>
    <div className="min-w-0 flex-1 space-y-2 pb-1"><p className="font-semibold">{title}</p>{children}</div>
  </li>
);

// How to set up Ollama, the free AI that runs on the writer's own computer, step by step.
// `address`: Ollama's address, if it was changed · onUse(model) puts it into AI Settings
export default function OllamaGuide({ address, onBack, onUse }) {
  const [os, setOs] = useState(mySystem);
  const [model, setModel] = useState(MODELS[1].id);
  const [look, setLook] = useState({}); // { busy, models, reply, error }
  const [room, setRoom] = useState({}); // whether the chosen one holds enough, and fits this computer
  useEffect(() => { let on = true; if (look.ready) aiRoom({ ...DEFAULT_AI_SETTINGS, provider: 'ollama' }, { provider: 'ollama', model, baseUrl: address || PROVIDERS.ollama.baseUrl }).then((r) => on && setRoom(r), () => {}); return () => { on = false; }; }, [look.ready, model, address]);
  const site = window.location.origin, terminal = os === 'windows' ? 'PowerShell (search for it in the Start menu)' : 'Terminal';

  const settings = { ...DEFAULT_AI_SETTINGS, enabled: true, provider: 'ollama' }, draft = { provider: 'ollama', model, baseUrl: address || PROVIDERS.ollama.baseUrl };
  const check = async () => {
    setLook({ busy: 'Looking for Ollama…' });
    let models;
    try { models = await modelsByWeight(settings, draft); } catch (err) { console.warn(err); setLook({ error: 'reach' }); return; }
    if (!models.length) { setLook({ models, error: 'empty' }); return; }
    const use = models.includes(model) ? model : models.find((m) => /^gemma4/.test(m)) || models[0]; // (the lightest)
    try { await testConnection(settings, { ...draft, model: use }); setModel(use); setLook({ models, ready: use}); } catch (err) { setLook({ models, error: 'answer', text: err.message }); }
  };

  return (
    <div className="space-y-5 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-xs hover:underline" style={muted}><ArrowLeft className="h-3.5 w-3.5" /> Back to AI Settings</button>
      <p style={muted}>Ollama is a free program that runs an AI on your own computer. There’s no account and no fee, and your lore stays on your machine. Setting it up takes a few steps and one large download.</p>
      <div className="flex gap-1" role="group" aria-label="Your computer">
        {SYSTEMS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={os === id} onClick={() => setOs(id)} className="flex-1 rounded-md border px-2 py-1.5 text-xs font-medium"
            style={os === id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : line}>{label}</button>
        ))}
      </div>

      <ol className="space-y-5">
        <Step n={1} title="Install Ollama">
          {os === 'mac' && <><p><Out href="https://ollama.com/download/mac">Download Ollama for Mac</Out>, open the file, and drag Ollama into Applications. Then open it.</p><p className="text-xs" style={muted}>Needs macOS 14 (Sonoma) or newer. Macs with an M-series chip are much faster at this than Intel ones.</p></>}
          {os === 'windows' && <><p><Out href="https://ollama.com/download/windows">Download Ollama for Windows</Out>, run the installer, then open Ollama from the Start menu.</p><p className="text-xs" style={muted}>Needs Windows 10 (22H2) or newer.</p></>}
          {os === 'linux' && <><p>Open Terminal and run the installer from <Out href="https://ollama.com/download/linux">Ollama’s site</Out>:</p><Command>curl -fsSL https://ollama.com/install.sh | sh</Command></>}
        </Step>

        <Step n={2} title="Download a model">
          <p>The model is the AI itself. Pick one that suits your computer’s memory (a rough guide):</p>
          <div className="space-y-1.5" role="radiogroup" aria-label="Model">
            {MODELS.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-start gap-2 rounded-md border p-2 text-xs" style={model === m.id ? { borderColor: 'hsl(var(--primary))' } : line}>
                <input type="radio" name="ollama-model" checked={model === m.id} onChange={() => setModel(m.id)} className="mt-0.5" />
                <span><b>{m.memory} of memory</b>: {m.id}, a {m.size} download.<br /><span style={muted}>{m.text}</span></span>
              </label>
            ))}
          </div>
          <p>Open {terminal}, paste this, and press Enter. Wait until it says success:</p>
          <Command>{`ollama pull ${MODELS.some((m) => m.id === model) ? model : MODELS[1].id}`}</Command>
          <p className="text-xs" style={muted}>There are many others in <Out href="https://ollama.com/library">Ollama’s library</Out>. Bigger ones answer better and need more memory.</p>
        </Step>

        {!onDesktop && (
          <Step n={3} title="Let this website talk to it">
            <p>Ollama answers only the sites you allow. Allow this one:</p>
            {os === 'mac' && <><p>Paste this into Terminal and press Enter:</p><Command>{`launchctl setenv OLLAMA_ORIGINS "${site}"`}</Command><p>Then quit Ollama from its icon in the menu bar, and open it again.</p><p className="text-xs" style={muted}>Your Mac forgets this when it restarts, so run it again if the connection stops working.</p></>}
            {os === 'windows' && <><p>Quit Ollama from its icon by the clock. In the Start menu, search for <b>environment variables</b> and choose <b>Edit environment variables for your account</b>. Press New and fill in:</p><p className="text-xs">Variable name</p><Command>OLLAMA_ORIGINS</Command><p className="text-xs">Variable value</p><Command>{site}</Command><p>Press OK, then open Ollama from the Start menu again.</p></>}
            {os === 'linux' && <><p>Run this:</p><Command>sudo systemctl edit ollama</Command><p>Add these lines and save:</p><Command>{`[Service]\nEnvironment="OLLAMA_ORIGINS=${site}"`}</Command><p>Then restart Ollama:</p><Command>sudo systemctl daemon-reload && sudo systemctl restart ollama</Command></>}
          </Step>
        )}

        <Step n={onDesktop ? 3 : 4} title="Check that it works">
          {!onDesktop && <p>Use Chrome or Edge on this same computer; Safari blocks websites from reaching programs on it. If the browser asks whether this site may reach your local network or other apps, choose Allow.</p>}
          <Button type="button" size="sm" onClick={check} disabled={!!look.busy}>{look.busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}{look.busy ? 'Checking…' : 'Check my Ollama'}</Button>
          <div role="status" className="space-y-2">
            {look.busy && <p className="text-xs" style={muted}>{look.busy}</p>}
            {look.error === 'reach' && (
              <div className="space-y-1 text-xs"><p style={{ color: 'hsl(var(--destructive))' }}>This page couldn’t reach Ollama.</p>
                <ul className="list-disc space-y-1 pl-4" style={muted}>
                  <li>Is Ollama open? Its icon should be in the {os === 'mac' ? 'menu bar' : os === 'windows' ? 'taskbar, by the clock' : 'list of running services'}. Opening <Out href="http://localhost:11434">localhost:11434</Out> should say “Ollama is running”.</li>
                  {!onDesktop && <li>Was it quit and opened again after step 3? It only notices the change when it starts.</li>}
                  {!onDesktop && <li>Are you in Chrome or Edge, with the site opened in its own tab (not in a preview)?</li>}
                </ul></div>
            )}
            {look.error === 'empty' && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>Ollama is running, but it has no model yet. Do step 2, then check again.</p>}
            {look.error === 'answer' && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>Ollama is running, but this model can’t be used: {look.text}</p>}
            {look.ready && (
              <div className="space-y-2 rounded-md border p-2" style={{ borderColor: 'hsl(var(--primary))' }}>
                {room.heavy && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{room.heavy.text} A lighter one from step 2 is safer.</p>}
                {room.small && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{room.small} can only take in a few pages at once, too little for the Lore Librarian. Choose another, or download a gemma4 in step 2.</p>}
                <p className="flex items-center gap-1 font-medium"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> It works. Ollama is running and has {look.ready}.</p>
                {look.models.length > 1 && <label className="block text-xs">Model to use
                  <select value={model} onChange={(e) => setModel(e.target.value)} className="mt-1 w-full rounded-md border px-2 py-1" style={{ ...line, background: 'hsl(var(--background))' }}>{look.models.map((m) => <option key={m}>{m}</option>)}</select></label>}
                <Button type="button" size="sm" onClick={() => onUse(model)}>Use it in the app</Button>
              </div>
            )}
          </div>
        </Step>
      </ol>
      <p className="text-xs" style={muted}>Good to know: Ollama has to be open whenever you use the AI features, answers are slower than an online AI’s, and it works only on the computer it is installed on. To free the space a model takes, run <code>ollama rm</code> and its name.</p>
    </div>
  );
}
