// Routes every AI request to the provider the user picked in AI Settings.
//   base44      Base44's built-in AI (Core.InvokeLLM), the default
//   anthropic   Claude, with the user's own API key
//   ollama / lmstudio / openrouter / openai / custom
//               any OpenAI-compatible chat server (e.g. one running a Hermes model)
// Settings live on the user's Base44 profile (ai_settings); API keys stay in
// this browser's local storage and are never sent to Base44.

import { base44 } from '@/api/base44Client';
import { onDesktop } from '@/lib/desktop';

export const PROVIDERS = {
  ...(onDesktop ? {} : { base44: { label: 'Base44 built-in AI (default)', needsKey: false } }),
  anthropic: { label: 'Claude (Anthropic)', needsKey: true, defaultModel: 'claude-opus-5-6' },
  ollama: { label: 'Ollama (on this computer)', baseUrl: 'http://localhost:11434/v1', needsKey: false, local: true },
  lmstudio: { label: 'LM Studio (on this computer)', baseUrl: 'http://localhost:1234/v1', needsKey: false, local: true },
  openrouter: { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', needsKey: true },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', needsKey: true },
  custom: { label: 'Other (OpenAI-compatible URL)', needsKey: false },
};

export const USUAL_PROVIDER = onDesktop ? 'anthropic' : 'base44';
export const DEFAULT_AI_SETTINGS = { enabled: false, provider: USUAL_PROVIDER, models: {}, base_urls: {}, extras: {} };
export const aiSettingsOf = (user) => ({ ...DEFAULT_AI_SETTINGS, ...(user?.ai_settings || {}) });

// ---------- API keys (this browser only) ----------

const keyName = (provider) => `guardian_ai_key_${provider}`;
export function getApiKey(provider) {
  try { return localStorage.getItem(keyName(provider)) || ''; } catch { return ''; }
}
export function setApiKey(provider, key) {
  try {
    if (key) localStorage.setItem(keyName(provider), key);
    else localStorage.removeItem(keyName(provider));
  } catch { /* storage unavailable */ }
}

/** Full connection details for a provider; `draft` lets the settings screen test unsaved values. */
export function resolveAI(settings, draft = {}) {
  const provider = PROVIDERS[draft.provider] ? draft.provider : (PROVIDERS[settings.provider] ? settings.provider : USUAL_PROVIDER);
  const preset = PROVIDERS[provider];
  return {
    enabled: settings.enabled,
    provider,
    label: preset.label,
    needsKey: preset.needsKey,
    model: String(draft.model ?? settings.models?.[provider] ?? preset.defaultModel ?? '').trim(),
    baseUrl: String(draft.baseUrl ?? settings.base_urls?.[provider] ?? preset.baseUrl ?? '').trim(),
    apiKey: draft.apiKey || getApiKey(provider),
  };
}

// ---------- shared helpers ----------

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const TEXT_EXTS = new Set(['txt', 'md', 'markdown', 'rtf', 'csv', 'json', 'html', 'htm']);

const extOf = (url) => (new URL(url, window.location.href).pathname.split('.').pop() || '').toLowerCase();

async function loadFile(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download the attached file (${res.status}).`);
  return { buf: await res.arrayBuffer(), ext: extOf(url) };
}

const toBase64 = (buf) => {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

async function fileText({ buf, ext }) {
  if (ext === 'pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    return (await extractText(pdf, { mergePages: true })).text;
  }
  if (ext === 'docx') {
    const mammoth = await import('mammoth/mammoth.browser');
    return (await (mammoth.default || mammoth).extractRawText({ arrayBuffer: buf })).value;
  }
  if (TEXT_EXTS.has(ext)) return new TextDecoder().decode(buf);
  throw new Error(`This file type (.${ext || '?'}) can't be read by this AI. Save it as PDF, DOCX or plain text, or switch to the Base44 built-in AI.`);
}

// Structured outputs need every object closed and every property required.
const strictSchema = (schema) => {
  if (!schema || typeof schema !== 'object') return schema;
  if (Array.isArray(schema)) return schema.map(strictSchema);
  const out = { ...schema };
  if (out.type === 'object' || out.properties) {
    out.type = 'object';
    out.properties = Object.fromEntries(Object.entries(out.properties || {}).map(([k, v]) => [k, strictSchema(v)]));
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }
  if (out.items) out.items = strictSchema(out.items);
  return out;
};

const parseJSON = (text) => {
  const cleaned = String(text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.search(/[[{]/);
  const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
  }
  throw new Error('The AI did not return valid data. Try again, or choose a larger model.');
};

// ---------- Claude ----------

async function callAnthropic({ prompt, schema, files, signal }, cfg) {
  if (!cfg.apiKey) throw new Error('Add your Anthropic API key in AI Settings (profile menu).');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const content = [];
  for (const f of files) {
    if (f.ext === 'pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: toBase64(f.buf) } });
    else if (IMAGE_TYPES[f.ext]) content.push({ type: 'image', source: { type: 'base64', media_type: IMAGE_TYPES[f.ext], data: toBase64(f.buf) } });
    else content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: await fileText(f) } });
  }
  content.push({ type: 'text', text: prompt });

  // The key belongs to the person using this browser, so calling from the browser is intended.
  const client = new Anthropic({ apiKey: cfg.apiKey, dangerouslyAllowBrowser: true });
  const request = {
    model: cfg.model || PROVIDERS.anthropic.defaultModel,
    max_tokens: 64000,
    messages: [{ role: 'user', content }],
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  };
  if (schema) request.output_config = { format: { type: 'json_schema', schema: strictSchema(schema) } };

  let message;
  try {
    message = await client.beta.messages.stream(request, { signal }).finalMessage();
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new Error('Your Anthropic API key was rejected. Check it in AI Settings.');
    if (err instanceof Anthropic.PermissionDeniedError) throw new Error('Your Anthropic account does not have access to this model.');
    if (err instanceof Anthropic.NotFoundError) throw new Error(`Model "${request.model}" was not found. Check the model name in AI Settings.`);
    if (err instanceof Anthropic.RateLimitError) throw new Error('Anthropic rate limit reached. Wait a minute and try again.');
    if (err instanceof Anthropic.BadRequestError) throw new Error(`The AI request was rejected: ${err.message}`);
    if (err instanceof Anthropic.APIConnectionError) throw new Error('Could not reach Anthropic. Check your internet connection.');
    if (err instanceof Anthropic.APIError) throw new Error(`AI service error (${err.status}). Try again shortly.`);
    throw err;
  }
  if (message.stop_reason === 'schema_enforcement_failed') throw new Error('The AI did not return valid data. Please try again.');
  if (message.stop_reason === 'refusal') throw new Error('The AI declined this request.');
  return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

// ---------- OpenAI-compatible ----------

async function chatCompletions(cfg, body, signal) {
  let res;
  try {
    res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify(body), signal,
    });
  } catch {
    throw new Error(cfg.local
      ? `Could not connect to ${cfg.label} at ${cfg.baseUrl}. Make sure it is running and allows requests from this site (for Ollama, set OLLAMA_ORIGINS to include ${window.location.origin}).`
      : `Could not connect to ${cfg.label} at ${cfg.baseUrl}.`);
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  if (!res.ok) {
    const msg = data?.error?.message || data?.error || text.slice(0, 300) || res.statusText;
    const err = new Error(res.status === 401 ? `${cfg.label} rejected the API key.` : `${cfg.label} error (${res.status}): ${msg}`);
    err.httpStatus = res.status;
    throw err;
  }
  return data?.choices?.[0]?.message?.content ?? '';
}

// How much a model of Ollama's can take in at once, in tokens (0 when it doesn't say), asked once for each model.
const ollamaAt = (cfg) => cfg.baseUrl.replace(/\/+$/, '').replace(/\/v1$/, ''), holds = new Map();
async function ollamaHolds(cfg, model = cfg.model) {
  const key = `${ollamaAt(cfg)} ${model}`;
  if (!holds.has(key)) {
    const res = await fetch(`${ollamaAt(cfg)}/api/show`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) }, body: JSON.stringify({ model }) }).catch(() => null);
    if (!res?.ok) return 0; // (not running, or an old one: asked again next time)
    const d = await res.json().catch(() => ({})), hit = Object.entries(d.model_info || {}).find(([k]) => k.endsWith('.context_length'));
    holds.set(key, !d.capabilities || d.capabilities.includes('completion') ? Number(hit?.[1]) || 0 : -1); // (-1: it can't chat at all)
  }
  return holds.get(key);
}
// ---------- a model that is too big for this computer ----------
// Starting one that doesn't fit beside everything else makes the whole computer stop responding, so it is never
// started without asking first. Ollama says how big each model's file is; while it works it needs a little more
// than that (measured: gemma4:latest, a 9.6 GB file, and gemma4:12b-it-qat, 7.2 GB, each about 1 to 2 GB more).

const LIGHT = 'gemma4:e4b-it-qat'; // the one to advise: gemma4 by itself is a 9.6 GB download
const WORKING = 1.3e9, here = (cfg) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(cfg.baseUrl).hostname); } catch { return false; } };
const sameModel = (a, b) => a === b || a === `${b}:latest` || `${a}:latest` === b;

// This computer's memory in GB, as its browser tells it: 2, 4, 8, 16 or 32, rounded (24 is told as 16), and 32 for anything more.
// 0 when it isn't known: Safari and Firefox don't say, and before version 146 Chrome never said more than 8.
export function memoryHere() {
  const gb = Number(globalThis.navigator?.deviceMemory) || 0, version = Number(/Chrom(?:e|ium)\/(\d+)/.exec(globalThis.navigator?.userAgent || '')?.[1]) || 0;
  return gb === 8 && version < 146 ? 0 : gb;
}
async function ollamaModels(cfg) { // [{ name, size (bytes) }], without starting any of them
  let res;
  try { res = await fetch(`${ollamaAt(cfg)}/api/tags`, { headers: cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {} }); }
  catch { throw new Error(`Could not connect to Ollama at ${cfg.baseUrl}. Make sure it is running and allows requests from this site (the Ollama guide in AI Settings shows how).`); }
  if (!res.ok) throw new Error(`Ollama error (${res.status}) while listing models.`);
  return ((await res.json()).models || []).map((m) => ({ name: m.name || m.model, size: Number(m.size) || 0 }));
}
const tooBig = (size) => { const gb = memoryHere(); return gb > 0 && gb < 32 && size > 0 && size + WORKING > gb * 0.5e9; }; // (the other half is for the system, this app and whatever else is open)

const ALLOWED = 'gol-ai-heavy-ok'; // the big ones the writer chose to use on this computer all the same
const allowed = () => { try { const l = JSON.parse(localStorage.getItem(ALLOWED)); return Array.isArray(l) ? l : []; } catch { return []; } };
export function allowHeavy(model) { try { localStorage.setItem(ALLOWED, JSON.stringify([...new Set([...allowed(), model])])); } catch { /* storage unavailable */ } }

// null, or { model, text }: why it should not be started without asking
function heavyOf(cfg, size) {
  if (!here(cfg) || !tooBig(size) || allowed().some((m) => sameModel(m, cfg.model))) return null;
  const gb = memoryHere(), name = cfg.model.replace(/:latest$/, '');
  return { model: cfg.model, text: `“${name}” needs about ${Math.round((size + WORKING) / 1e9)} GB of memory while it works, and this computer seems to have about ${gb} GB for everything. Starting it could make the whole computer stop responding for a while.${gb === 16 && size + WORKING <= 12e9 ? ' (With 24 GB it should be all right.)' : ''}` };
}
const lighter = () => (memoryHere() >= 16 ? LIGHT : 'llama3.2:3b');

const PER_TOKEN = 2.6, ANSWER = 2500; // letters in a token (fewer than usual: tables and invented names take more), and tokens kept for the answer

// Ollama's own way of being asked. Unlike its OpenAI-style one it can be told how much to take in at once:
// left alone it takes in very little, and silently drops the rest (the lore, and even what it was asked to do).
async function callOllama({ prompt, schema, files, signal }, cfg) {
  const texts = [], images = [];
  for (const f of files) { if (IMAGE_TYPES[f.ext]) images.push(toBase64(f.buf)); else texts.push(`--- ATTACHED FILE ---\n${await fileText(f)}\n--- END OF FILE ---`); }
  const content = [...texts, prompt, ...(schema ? [`Respond with JSON only, matching this JSON schema:\n${JSON.stringify(schema)}`] : [])].join('\n\n');
  const need = Math.ceil(content.length / PER_TOKEN) + ANSWER, most = await ollamaHolds(cfg), num_ctx = Math.min([16384, 24576, 32768, 49152, 65536].find((n) => n >= need) || 131072, most > 0 ? most : Infinity);
  if (most > 0 && content.length / 4 > most) throw new Error(`“${cfg.model}” is too small for this: it can only take in about ${Math.round(most * 0.7 / 100) * 100} words at once. Choose a model that holds more in AI Settings, such as ${LIGHT}.`);
  const size = here(cfg) ? (await ollamaModels(cfg).catch(() => [])).find((m) => sameModel(m.name, cfg.model))?.size || 0 : 0, heavy = heavyOf(cfg, size);
  if (heavy) throw new Error(`${heavy.text} Choose a lighter model in AI Settings, such as ${lighter()}, or press “Test connection” there to use this one anyway.`);
  const tight = here(cfg) && memoryHere() > 0 && memoryHere() <= 16; // (give the memory back soon after the last answer, instead of after five minutes)
  let res;
  try {
    res = await fetch(`${ollamaAt(cfg)}/api/chat`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify({
        model: cfg.model, messages: [{ role: 'user', content, ...(images.length ? { images } : {}) }], stream: false,
        ...(schema ? { format: strictSchema(schema) } : {}), options: { num_ctx }, ...(tight ? { keep_alive: '2m' } : {}),
      }),
    });
  } catch {
    throw new Error(`Could not connect to Ollama at ${cfg.baseUrl}. Make sure it is running and allows requests from this site (the Ollama guide in AI Settings shows how).`);
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  if (!res.ok) throw new Error(res.status === 404 && /model/i.test(data?.error || '') ? `Ollama doesn’t have the model “${cfg.model}”. Download it first, or choose another in AI Settings.` : `Ollama error (${res.status}): ${data?.error || text.slice(0, 300) || res.statusText}`);
  return data?.message?.content ?? '';
}

async function callOpenAICompatible({ prompt, schema, files, signal }, cfg) {
  if (!cfg.baseUrl) throw new Error('Set the server address in AI Settings.');
  if (!cfg.model) throw new Error('Set the model name in AI Settings.');
  if (cfg.needsKey && !cfg.apiKey) throw new Error(`Add your ${cfg.label} API key in AI Settings.`);
  cfg = { ...cfg, local: PROVIDERS[cfg.provider]?.local };
  if (cfg.provider === 'ollama') return callOllama({ prompt, schema, files, signal }, cfg);

  const parts = [];
  for (const f of files) {
    if (IMAGE_TYPES[f.ext]) parts.push({ type: 'image_url', image_url: { url: `data:${IMAGE_TYPES[f.ext]};base64,${toBase64(f.buf)}` } });
    else parts.push({ type: 'text', text: `--- ATTACHED FILE ---\n${await fileText(f)}\n--- END OF FILE ---` });
  }
  parts.push({ type: 'text', text: prompt });
  const content = parts.every((p) => p.type === 'text') ? parts.map((p) => p.text).join('\n\n') : parts;
  const base = { model: cfg.model, messages: [{ role: 'user', content }], stream: false };
  if (!schema) return chatCompletions(cfg, base, signal);

  // Not every server supports strict JSON schemas, so step down gracefully.
  const note = `\n\nRespond with JSON only (no prose, no code fences) matching this JSON schema:\n${JSON.stringify(schema)}`;
  const withNote = (c) => (typeof c === 'string' ? c + note : [...c, { type: 'text', text: note }]);
  const attempts = [
    { ...base, response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema: strictSchema(schema) } } },
    { ...base, messages: [{ role: 'user', content: withNote(content) }], response_format: { type: 'json_object' } },
    { ...base, messages: [{ role: 'user', content: withNote(content) }] },
  ];
  let lastErr;
  for (const body of attempts) {
    try { return await chatCompletions(cfg, body, signal); }
    catch (err) {
      lastErr = err;
      if (!(err.httpStatus >= 400 && err.httpStatus < 500) || err.httpStatus === 401 || err.httpStatus === 404) throw err;
    }
  }
  throw lastErr;
}

// ---------- entry points ----------

async function run({ signal, ...params }, cfg) { // signal: an AbortSignal, to stop it (Base44's own can't be stopped)
  const { prompt, response_json_schema: schema, file_urls } = params;
  if (cfg.provider === 'base44') return base44.integrations.Core.InvokeLLM(params);
  const files = [];
  for (const url of file_urls || []) files.push(await loadFile(url));
  const req = { prompt: String(prompt || ''), schema, files, signal };
  const text = cfg.provider === 'anthropic' ? await callAnthropic(req, cfg) : await callOpenAICompatible(req, cfg);
  return schema ? parseJSON(text) : text;
}

/** Drop-in replacement for base44.integrations.Core.InvokeLLM that honours AI Settings. */
export async function invokeLLM(params = {}) {
  const settings = aiSettingsOf(await base44.auth.me().catch(() => null));
  if (!settings.enabled) throw new Error('AI features are turned off. Turn them on in AI Settings (profile menu).');
  return run(params, resolveAI(settings));
}

/**
 * Is the AI there? One online is asked to say a word. One on this computer is only looked up, never started:
 * starting it takes gigabytes of memory, which is no way to answer "is it connected?".
 * Gives { text, heavy }: what to tell the writer, and why this model may be too much for this computer (see heavyOf).
 */
export async function testConnection(settings, draft) {
  const cfg = resolveAI(settings, draft);
  if (PROVIDERS[cfg.provider]?.local) {
    if (!cfg.model) throw new Error('Set the model name in AI Settings.');
    const ollama = cfg.provider === 'ollama', models = ollama ? await ollamaModels(cfg) : (await listModels(settings, draft)).map((name) => ({ name, size: 0 })), hit = models.find((m) => sameModel(m.name, cfg.model));
    if (!hit) throw new Error(`${cfg.label.replace(/ \(.*/, '')} is running, but it doesn’t have the model “${cfg.model}”. Download it first, or press “Find models” to see which ones it has.`);
    if (ollama && await ollamaHolds(cfg) < 0) throw new Error(`“${cfg.model}” can’t hold a conversation. Choose another model, such as ${lighter()}.`);
    return { text: `Connected. ${cfg.model.replace(/:latest$/, '')} is there${hit.size ? ` (${(hit.size / 1e9).toFixed(1)} GB)` : ''}, and starts when you first ask it something.`, heavy: heavyOf(cfg, hit.size) };
  }
  const reply = await run({ prompt: 'Reply with exactly the word: ready' }, resolveAI(settings, draft));
  return { text: `Connected. The AI replied: "${String(typeof reply === 'string' ? reply : reply?.response || JSON.stringify(reply)).trim().slice(0, 200)}"`, heavy: null };
}

export async function listModels(settings, draft) {
  const cfg = resolveAI(settings, draft);
  if (cfg.provider === 'base44') return [];
  if (cfg.provider === 'anthropic') {
    if (!cfg.apiKey) throw new Error('Add your Anthropic API key first.');
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: cfg.apiKey, dangerouslyAllowBrowser: true });
    const ids = [];
    for await (const m of client.models.list()) ids.push(m.id);
    return ids;
  }
  if (!cfg.baseUrl) throw new Error('Set the server address first.');
  let res;
  try {
    res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/models`, { headers: cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {} });
  } catch {
    throw new Error(`Could not connect to ${cfg.label} at ${cfg.baseUrl}. Is it running?`);
  }
  if (!res.ok) throw new Error(`${cfg.label} error (${res.status}) while listing models.`);
  const data = await res.json();
  return (data.data || data.models || []).map((m) => m.id || m.name).filter(Boolean).sort();
}

/**
 * How much library text (in characters) the AI chosen in AI Settings can be given with one question:
 * big for Claude and Base44, small for models running on this computer.
 *   chars  the usual amount · most  when the documents asked about need more
 *   who, name  which AI it is, to remember how long it takes, and in words
 *   small  the model's name, when it holds too little to read the library at all
 *   heavy  { model, text } when it may be too much for this computer's memory (see heavyOf)
 */
const RULES = 11000; // characters of instructions that go with a question
export async function aiRoom(draftSettings, draft) { // (given: for settings not saved yet)
  const settings = draftSettings || aiSettingsOf(await base44.auth.me().catch(() => null));
  const cfg = resolveAI(settings, draft), flat = (chars, most = chars) => ({ chars, most, small: '', heavy: null, local: !!PROVIDERS[cfg.provider]?.local, who: `${cfg.provider} ${cfg.model}`.trim(), name: cfg.provider === 'base44' ? 'this AI' : cfg.model.replace(/:latest$/, '') });
  if (cfg.provider === 'base44') return flat(360000);
  if (cfg.provider === 'anthropic') return flat(600000);
  if (cfg.provider === 'openrouter' || cfg.provider === 'openai') return flat(240000);
  const holdsNow = cfg.provider === 'ollama' ? await ollamaHolds(cfg) : 0;
  const heavy = cfg.provider === 'ollama' ? heavyOf(cfg, (await ollamaModels(cfg).catch(() => [])).find((m) => sameModel(m.name, cfg.model))?.size) : null;
  if (holdsNow <= 0) return { ...flat(28000), heavy }; // LM Studio and other local servers don't say
  const fits = Math.floor((holdsNow - ANSWER) * PER_TOKEN) - RULES;
  return { ...flat(Math.max(3000, Math.min(28000, fits)), Math.max(3000, Math.min(72000, fits))), small: fits < 8000 ? cfg.model : '', heavy };
}
const lightestFirst = (list) => [...list].sort((a, b) => a.size - b.size);
/** The names of Ollama's models on this computer, lightest first. */
export const modelsByWeight = async (settings, draft) => lightestFirst(await ollamaModels(resolveAI(settings, draft))).map((m) => m.name);
export const contextBudget = async () => (await aiRoom()).chars;

/** Models already on this computer that hold enough to read the library and aren't too big for it, lightest first, for when the chosen one won't do. */
export async function roomierModels() {
  const settings = aiSettingsOf(await base44.auth.me().catch(() => null)), cfg = resolveAI(settings);
  if (cfg.provider !== 'ollama') return [];
  const list = lightestFirst(await ollamaModels(cfg).catch(() => [])), held = await Promise.all(list.map((m) => ollamaHolds(cfg, m.name)));
  return list.filter((m, i) => !sameModel(m.name, cfg.model) && held[i] >= 16384 && !heavyOf({ ...cfg, model: m.name }, m.size)).map((m) => m.name);
}
