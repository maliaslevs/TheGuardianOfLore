import React, { useState } from 'react';
import { X, Upload, FileText, Loader2, Sparkles, BookOpen, Calendar, AlertTriangle, CheckSquare, Square, RotateCcw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { invokeLLM } from '@/lib/llm';

const LORE_CATEGORIES = ['character', 'location', 'faction', 'artifact', 'event', 'religion', 'deity', 'species', 'magic_system', 'recipe', 'spell', 'illness', 'curse', 'custom'];

const CATEGORY_COLORS = {
  character: '#8b5cf6', location: '#22c55e', faction: '#f59e0b', artifact: '#06b6d4',
  event: '#ec4899', history: '#a78bfa', religion: '#f97316', species: '#10b981',
  magic_system: '#6366f1', recipe: '#ea580c', spell: '#9333ea', illness: '#65a30d', curse: '#be185d', custom: '#6b7280',
};

export default function BookImportModal({ universeId, worlds, onClose, onImported }) {
  const [mode, setMode] = useState('upload');
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [loreEntries, setLoreEntries] = useState([]);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [selectedLore, setSelectedLore] = useState(new Set());
  const [selectedEvents, setSelectedEvents] = useState(new Set());
  const [targetWorldId, setTargetWorldId] = useState(worlds[0]?.id || '');
  const [wholeUniverse, setWholeUniverse] = useState(false); // events on the universe's own timeline, rather than the planet's
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const handleFile = async (f) => {
    setFile(f); setError(''); setFileUrl(''); setImportResult(null);
    if (!f) return;
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file: f });
      setFileUrl(res.file_url);
    } catch (e) { console.error(e); setError('Upload failed. Try again.'); }
    setUploading(false);
  };

  const parse = async () => {
    setParsing(true); setError(''); setImportResult(null);
    setLoreEntries([]); setTimelineEvents([]); setSelectedLore(new Set()); setSelectedEvents(new Set());
    try {
      const useFile = mode === 'upload' && fileUrl;
      const useText = mode === 'paste' && pastedText.trim();
      if (!useFile && !useText) { setError('Please upload a file or paste text first.'); setParsing(false); return; }
      const prompt = `You are parsing a fictional world-building document or book into structured data for a world-building app. Extract two collections:

1. "lore_entries": notable entities from the text — characters, locations, factions, artifacts, species, magic systems, religions, illnesses, curses, historical notes, and events. For each: "title" (string), "category" (one of: ${LORE_CATEGORIES.join(', ')}), "body" (a rich 1-3 sentence summary).

2. "timeline_events": notable historical/chronological events from the text. For each: "title" (string), "description" (1-2 sentences), "year" (integer, best estimate from the text; use 0 if no year is given), "month" (1-12, default 1), "day" (1-31, default 1).

Be thorough — extract as many entries as the source contains. Only include real content from the source; do not invent. Return JSON only.`;
      const res = await invokeLLM({
        prompt: useFile ? prompt : `${prompt}\n\n--- SOURCE TEXT ---\n${pastedText}`,
        model: useFile ? 'gemini_3_flash' : undefined,
        file_urls: useFile ? [fileUrl] : undefined,
        response_json_schema: {
          type: 'object',
          properties: {
            lore_entries: { type: 'array', items: { type: 'object', properties: {
              title: { type: 'string' }, category: { type: 'string' }, body: { type: 'string' },
            } } },
            timeline_events: { type: 'array', items: { type: 'object', properties: {
              title: { type: 'string' }, description: { type: 'string' },
              year: { type: 'number' }, month: { type: 'number' }, day: { type: 'number' },
            } } },
          },
        },
      });
      const lore = (res?.lore_entries || []).filter(e => e && e.title).map((e, i) => ({
        ...e, _id: i, category: e.category === 'history' ? 'event' : LORE_CATEGORIES.includes(e.category) ? e.category : 'custom', // (history and events are one category)
      }));
      const events = (res?.timeline_events || []).filter(e => e && e.title).map((e, i) => ({
        ...e, _id: i,
        year: Number(e.year) || 0,
        month: Math.min(12, Math.max(1, Number(e.month) || 1)),
        day: Math.min(31, Math.max(1, Number(e.day) || 1)),
      }));
      setLoreEntries(lore); setTimelineEvents(events);
      setSelectedLore(new Set(lore.map(e => e._id)));
      setSelectedEvents(new Set(events.map(e => e._id)));
      if (lore.length === 0 && events.length === 0) setError('No entries found. Try a different source or add more text.');
    } catch (e) { console.error(e); setError('Parsing failed. Try again or use shorter text.'); }
    setParsing(false);
  };

  const toggleLore = (id) => setSelectedLore(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleEvent = (id) => setSelectedEvents(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const reset = () => {
    setLoreEntries([]); setTimelineEvents([]); setSelectedLore(new Set()); setSelectedEvents(new Set());
    setImportResult(null); setError('');
  };

  const eventWorldId = wholeUniverse ? '' : targetWorldId;
  const doImport = async () => {
    setImporting(true); setError(''); setImportResult(null);
    try {
      let loreCreated = 0, eventsCreated = 0;
      const loreToCreate = [...selectedLore].map(i => loreEntries[i]).filter(Boolean);
      const eventsToCreate = [...selectedEvents].map(i => timelineEvents[i]).filter(Boolean);
      if (loreToCreate.length && !targetWorldId) { setError('Select a target world for lore entries.'); setImporting(false); return; }
      if (loreToCreate.length && targetWorldId) {
        const payload = loreToCreate.map(e => ({
          universe_id: universeId, world_id: targetWorldId,
          title: e.title, category: e.category, body: e.body || '',
        }));
        await base44.entities.LoreEntry.bulkCreate(payload);
        loreCreated = payload.length;
      }
      if (eventsToCreate.length) {
        const payload = eventsToCreate.map(e => ({
          universe_id: universeId, ...(eventWorldId ? { world_id: eventWorldId } : {}), title: e.title, description: e.description || '',
          year: e.year, month: e.month, day: e.day,
        }));
        await base44.entities.TimelineEvent.bulkCreate(payload);
        eventsCreated = payload.length;
      }
      reset();
      setImportResult({ loreCreated, eventsCreated, on: eventWorldId ? worlds.find(w => w.id === eventWorldId)?.name || '' : '' });
      if (onImported) onImported();
    } catch (e) { console.error(e); setError('Import failed: ' + (e.message || 'unknown error')); }
    setImporting(false);
  };

  const hasResults = loreEntries.length > 0 || timelineEvents.length > 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>

        <div className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'hsl(var(--border))', background: 'linear-gradient(135deg, hsl(200 70% 15%), hsl(160 70% 10%))' }}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
              <BookOpen className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Import Book / PDF</h2>
              <p className="text-xs text-white/60">Upload a book or document — AI extracts lore entries & timeline events</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white/60 hover:text-white">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {importResult ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full" style={{ background: 'hsl(var(--primary) / 0.15)' }}>
                <Sparkles className="h-7 w-7" style={{ color: 'hsl(var(--primary))' }} />
              </div>
              <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Import Complete</h3>
              <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Created {importResult.loreCreated} lore {importResult.loreCreated === 1 ? 'entry' : 'entries'} and {importResult.eventsCreated} timeline {importResult.eventsCreated === 1 ? 'event' : 'events'}{importResult.eventsCreated > 0 ? ` on ${importResult.on ? `${importResult.on}'s timeline` : "the universe's timeline"}` : ''}.
              </p>
              <Button variant="outline" onClick={reset} className="mt-4 gap-2">
                <RotateCcw className="h-4 w-4" /> Import Another
              </Button>
            </div>
          ) : !hasResults ? (
            <>
              <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'hsl(var(--border))' }}>
                {[
                  { key: 'upload', label: 'Upload File', icon: Upload },
                  { key: 'paste', label: 'Paste Text', icon: FileText },
                ].map(t => (
                  <button key={t.key} onClick={() => setMode(t.key)}
                    className="flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
                    style={mode === t.key ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                    <t.icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                ))}
              </div>

              {mode === 'upload' ? (
                <div>
                  <Label>Book or Document (PDF, TXT, DOCX...)</Label>
                  <label className="mt-1 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-10 transition-colors hover:bg-[hsl(var(--muted))]"
                    style={{ borderColor: 'hsl(var(--border))' }}>
                    <input type="file" accept=".pdf,.txt,.md,.docx,.doc,.rtf" className="hidden"
                      onChange={e => handleFile(e.target.files?.[0])} />
                    <Upload className="h-8 w-8 mb-2" style={{ color: 'hsl(var(--muted-foreground))' }} />
                    <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                      {file ? file.name : 'Click to choose a file'}
                    </span>
                    <span className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {uploading ? 'Uploading...' : fileUrl ? 'Ready to parse' : 'PDF, TXT, Markdown, Word'}
                    </span>
                  </label>
                  <p className="mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    Files are parsed with a Gemini model (uses a few extra integration credits).
                  </p>
                </div>
              ) : (
                <div>
                  <Label>Source Text</Label>
                  <Textarea value={pastedText} onChange={e => setPastedText(e.target.value)} rows={8}
                    placeholder="Paste chapter text, lore notes, or any written source..."
                    className="mt-1" />
                  <p className="mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    Paste any written content — the AI will pull out characters, places, events, and more.
                  </p>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive) / 0.4)', background: 'hsl(var(--destructive) / 0.08)', color: 'hsl(var(--destructive))' }}>
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}

              <div className="flex justify-end">
                <Button onClick={parse} disabled={parsing || uploading || (mode === 'upload' ? !fileUrl : !pastedText.trim())} className="gap-2">
                  {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {parsing ? 'Parsing...' : 'Parse with AI'}
                </Button>
              </div>
            </>
          ) : (
            <>
              {/* Target world for lore */}
              <div className="flex flex-wrap items-end gap-4 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                <div className="flex-1 min-w-48">
                  <Label className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" /> Import to</Label>
                  <select value={targetWorldId} onChange={e => setTargetWorldId(e.target.value)} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm disabled:opacity-50"
                    style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                    {worlds.length === 0 && <option value="">No worlds — create one first</option>}
                    {worlds.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                  {timelineEvents.length > 0 && (
                    <label className="mt-2 flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      <input type="checkbox" checked={wholeUniverse} onChange={e => setWholeUniverse(e.target.checked)} />
                      Put the events on the whole universe's timeline instead of this planet's
                    </label>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={reset} className="gap-2">
                  <RotateCcw className="h-3.5 w-3.5" /> Start Over
                </Button>
              </div>

              {/* Lore entries */}
              {loreEntries.length > 0 && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                      <BookOpen className="h-4 w-4" /> Lore Entries ({selectedLore.size}/{loreEntries.length})
                    </h3>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedLore(new Set(loreEntries.map(e => e._id)))}>All</Button>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedLore(new Set())}>None</Button>
                    </div>
                  </div>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {loreEntries.map(e => {
                      const sel = selectedLore.has(e._id);
                      return (
                        <button key={e._id} onClick={() => toggleLore(e._id)}
                          className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors w-full"
                          style={{ borderColor: sel ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: sel ? 'hsl(var(--muted))' : 'transparent' }}>
                          {sel ? <CheckSquare className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'hsl(var(--primary))' }} /> : <Square className="h-5 w-5 shrink-0 mt-0.5 opacity-30" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</span>
                              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white" style={{ background: CATEGORY_COLORS[e.category] || '#6b7280' }}>{e.category}</span>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.body}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Timeline events */}
              {timelineEvents.length > 0 && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                      <Calendar className="h-4 w-4" /> Timeline Events ({selectedEvents.size}/{timelineEvents.length})
                    </h3>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedEvents(new Set(timelineEvents.map(e => e._id)))}>All</Button>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedEvents(new Set())}>None</Button>
                    </div>
                  </div>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {timelineEvents.map(e => {
                      const sel = selectedEvents.has(e._id);
                      return (
                        <button key={e._id} onClick={() => toggleEvent(e._id)}
                          className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors w-full"
                          style={{ borderColor: sel ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: sel ? 'hsl(var(--muted))' : 'transparent' }}>
                          {sel ? <CheckSquare className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'hsl(var(--primary))' }} /> : <Square className="h-5 w-5 shrink-0 mt-0.5 opacity-30" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</span>
                              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                                Y{e.year} · M{e.month} · D{e.day}
                              </span>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive) / 0.4)', background: 'hsl(var(--destructive) / 0.08)', color: 'hsl(var(--destructive))' }}>
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}
            </>
          )}
        </div>

        {hasResults && (
          <div className="flex items-center justify-between border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <span className="text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {selectedLore.size} lore · {selectedEvents.size} events selected
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={doImport} disabled={importing || (selectedLore.size === 0 && selectedEvents.size === 0)} className="gap-2">
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                {importing ? 'Importing...' : `Import ${selectedLore.size + selectedEvents.size}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}