import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { makeVocabulary } from '@/lib/languageWords';

const NONE = makeVocabulary([], []);

// Every word of every language in a universe, on all its planets, kept up to
// date while words are added, changed or deleted (in another window, say).
export default function useVocabulary(universeId) {
  const [vocabulary, setVocabulary] = useState(NONE);
  useEffect(() => {
    setVocabulary(NONE);
    if (!universeId) return undefined;
    const E = base44.entities; let on = true, timer = 0, turn = 0, ids = new Set(), read = 0;
    const load = async () => {
      const mine = ++turn; read = Date.now();
      try {
        const languages = await fetchAll(E.Language, { universe_id: universeId }, 'name');
        const lexemes = (await Promise.all(languages.map((l) => fetchAll(E.Lexeme, { language_id: l.id }, 'word')))).flat();
        if (!on || mine !== turn) return;
        ids = new Set(languages.map((l) => l.id)); setVocabulary(makeVocabulary(languages, lexemes));
      } catch (err) { console.error(err); } // the words it had stay
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
    const stops = [];
    const listen = (entity, concerns) => { try { const stop = entity.subscribe((ev) => { if (concerns(ev)) soon(); }); if (typeof stop === 'function') stops.push(stop); } catch { /* looked up again on coming back to the window */ } };
    listen(E.Language, (ev) => ids.has(ev.id) || ev.data?.universe_id === universeId);
    listen(E.Lexeme, (ev) => !ev.data?.language_id || ids.has(ev.data.language_id));
    const back = () => { if (Date.now() - read > 5000) soon(); };
    window.addEventListener('focus', back);
    load();
    return () => { on = false; clearTimeout(timer); stops.forEach((f) => f()); window.removeEventListener('focus', back); };
  }, [universeId]);
  return vocabulary;
}
