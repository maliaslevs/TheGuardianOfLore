import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { BookOpen, Volume2, Type, MessageSquare, Settings, FileText, Languages as LanguagesIcon, GraduationCap, Puzzle, PenTool, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { deleteLanguage } from '@/lib/deleteLanguage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import LexiconPanel from '@/components/lexicon/LexiconPanel';
import GrammarPanel from '@/components/lexicon/GrammarPanel';
import PhonologyPanel from '@/components/lexicon/PhonologyPanel';
import OrthographyPanel from '@/components/lexicon/OrthographyPanel';
import PhrasebookPanel from '@/components/lexicon/PhrasebookPanel';
import FlashcardStudy from '@/components/lexicon/FlashcardStudy';
import AffixPanel from '@/components/lexicon/AffixPanel';
import WritingSystemPanel from '@/components/lexicon/WritingSystemPanel';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

const TABS = [
  { key: 'lexicon', label: 'Lexicon', icon: BookOpen },
  { key: 'affixes', label: 'Affixes', icon: Puzzle },
  { key: 'grammar', label: 'Grammar', icon: FileText },
  { key: 'phonology', label: 'Phonology', icon: Volume2 },
  { key: 'orthography', label: 'Orthography', icon: Type },
  { key: 'phrasebook', label: 'Phrasebook', icon: MessageSquare },
  { key: 'scripts', label: 'Glyphs', icon: PenTool },
  { key: 'study', label: 'Study', icon: GraduationCap },
];

export default function LanguageDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const themeApi = useTheme();
  const { theme } = themeApi;
  const [language, setLanguage] = useState(null);
  const [lexemes, setLexemes] = useState([]);
  const [affixes, setAffixes] = useState([]);
  const [tab, setTab] = useState('lexicon');
  const [loading, setLoading] = useState(true);
  const [editMeta, setEditMeta] = useState(false);
  const [meta, setMeta] = useState({ name: '', description: '' });
  const [studying, setStudying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  usePageLabel(language?.name);
  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const lang = await base44.entities.Language.get(id);
      setLanguage(lang);
      // the look of the planet it is spoken on, or of its universe
      const [world, universe] = await Promise.all([
        lang.world_id ? base44.entities.World.get(lang.world_id).catch(() => null) : null,
        lang.universe_id ? base44.entities.Universe.get(lang.universe_id).catch(() => null) : null,
      ]);
      applyWorldTheme(themeApi, world, universe);
      setMeta({ name: lang.name, description: lang.description || '' });
      const lex = await base44.entities.Lexeme.filter({ language_id: id }, 'word', 5000);
      setLexemes(lex);
      const aff = await base44.entities.Affix.filter({ language_id: id });
      setAffixes(aff);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const updateLanguage = async (fields) => {
    try {
      const updated = await base44.entities.Language.update(id, fields);
      setLanguage(updated);
      return updated;
    } catch (err) { console.error(err); }
  };

  const saveMeta = async () => {
    await updateLanguage(meta);
    setEditMeta(false);
  };

  // where the other languages are listed: its universe's own library
  const home = language?.universe_id ? `/universe/${language.universe_id}/library?view=languages` : '/multiversal?view=languages';
  const partsOfSpeech = safeParse(language?.parts_of_speech, []);
  const phonology = safeParse(language?.phonology, null);
  const grammar = safeParse(language?.grammar, []);
  const orthography = safeParse(language?.orthography, null);
  const phrasebook = safeParse(language?.phrasebook, []);
  const sentenceStructure = safeParse(language?.sentence_structure, { pattern: ['S', 'V', 'O'] });

  const updatePOS = (newPOS) => updateLanguage({ parts_of_speech: JSON.stringify(newPOS) });
  const updatePhonology = (newPhon) => updateLanguage({ phonology: JSON.stringify(newPhon) });
  const updateGrammar = (newGrammar) => updateLanguage({ grammar: JSON.stringify(newGrammar) });
  const updateOrthography = (newOrtho) => updateLanguage({ orthography: JSON.stringify(newOrtho) });
  const updatePhrasebook = (newPhrasebook) => updateLanguage({ phrasebook: JSON.stringify(newPhrasebook) });
  const updateSentenceStructure = (newSS) => updateLanguage({ sentence_structure: JSON.stringify(newSS) });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingTale />
      </div>
    );
  }

  if (!language) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <LanguagesIcon className="mb-4 h-16 w-16 opacity-20" />
        <p className="text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>Language not found.</p>
        <Button onClick={() => navigate(home)} className="mt-4">Back to Library</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: theme?.bgGradient || 'hsl(var(--background))' }}>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-4"><BackLink fallback={home} fallbackLabel="Languages" className="text-sm hover:opacity-70" /></div>

        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: 'hsl(var(--muted))' }}>
              <LanguagesIcon className="h-7 w-7" style={{ color: theme?.accent }} />
            </div>
            {editMeta ? (
              <div className="space-y-2 w-80">
                <div>
                  <Label>Name</Label>
                  <Input value={meta.name} onChange={e => setMeta({ ...meta, name: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <Label>Description</Label>
                  <Input value={meta.description} onChange={e => setMeta({ ...meta, description: e.target.value })} placeholder="Description..." className="mt-1" />
                </div>
              </div>
            ) : (
              <div>
                <h1 className="text-3xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>{language.name}</h1>
                <p className="mt-1 text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>{language.description || 'No description yet.'}</p>
              </div>
            )}
          </div>
          {editMeta ? (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setEditMeta(false); setMeta({ name: language.name, description: language.description || '' }); }}>Cancel</Button>
              <Button onClick={saveMeta}>Save</Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditMeta(true)} className="gap-2"><Settings className="h-4 w-4" /> Edit</Button>
              <Button variant="outline" onClick={() => setConfirmDelete(true)} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-4 w-4" /> Delete</Button>
            </div>
          )}
          {confirmDelete && (
            <ConfirmDialog title={`Delete ${language.name}?`}
              message="Its words, affixes, writing systems and fonts are deleted too. This cannot be undone."
              onCancel={() => setConfirmDelete(false)}
              onConfirm={async () => { await deleteLanguage(language.id); navigate(home); }} />
          )}
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <div className="rounded-lg border px-4 py-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <span className="text-2xl font-bold" style={{ color: theme?.accent }}>{lexemes.length}</span>
            <span className="ml-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>words</span>
          </div>
          <div className="rounded-lg border px-4 py-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <span className="text-2xl font-bold" style={{ color: theme?.accent }}>{partsOfSpeech.length}</span>
            <span className="ml-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>parts of speech</span>
          </div>
          <div className="rounded-lg border px-4 py-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <span className="text-2xl font-bold" style={{ color: theme?.accent }}>{affixes.length}</span>
            <span className="ml-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>affixes</span>
          </div>
          <div className="rounded-lg border px-4 py-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <span className="text-2xl font-bold" style={{ color: theme?.accent }}>{grammar.length}</span>
            <span className="ml-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>grammar sections</span>
          </div>
        </div>

        <div className="mb-6 inline-flex rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          {TABS.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setTab(key)} className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={tab === key ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border p-6" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
          {tab === 'lexicon' && <LexiconPanel language={language} languageId={id} universeId={language.universe_id} worldId={language.world_id} lexemes={lexemes} setLexemes={setLexemes} partsOfSpeech={partsOfSpeech} onUpdatePOS={updatePOS} affixes={affixes} />}
          {tab === 'affixes' && <AffixPanel affixes={affixes} setAffixes={setAffixes} languageId={id} universeId={language.universe_id} />}
          {tab === 'grammar' && <GrammarPanel sections={grammar} onUpdate={updateGrammar} />}
          {tab === 'phonology' && <PhonologyPanel phonology={phonology} onUpdate={updatePhonology} />}
          {tab === 'orthography' && <OrthographyPanel orthography={orthography} onUpdate={updateOrthography} lexemes={lexemes} setLexemes={setLexemes} />}
          {tab === 'phrasebook' && <PhrasebookPanel phrasebook={phrasebook} onUpdate={updatePhrasebook} lexemes={lexemes} sentenceStructure={sentenceStructure} onUpdateSentenceStructure={updateSentenceStructure} languageName={language.name} />}
          {tab === 'scripts' && <WritingSystemPanel languageId={id} language={language} universeId={language.universe_id} worldId={language.world_id} lexemes={lexemes} />}
          {tab === 'study' && (
            <div className="flex flex-col items-center justify-center py-16">
              <GraduationCap className="mb-4 h-16 w-16" style={{ color: theme?.accent }} />
              <h2 className="text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Study Flashcards</h2>
              <p className="mt-2 max-w-md text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Review your {lexemes.length} words by flipping cards between the native conlang and the translation.
              </p>
              <Button onClick={() => setStudying(true)} disabled={lexemes.length === 0} className="mt-6 gap-2">
                <GraduationCap className="h-4 w-4" /> Start Studying
              </Button>
              {lexemes.length === 0 && <p className="mt-3 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Add words to your lexicon first.</p>}
            </div>
          )}
        </div>
      </div>

      {studying && (
        <FlashcardStudy
          lexemes={lexemes}
          languageName={language.name}
          onClose={() => setStudying(false)}
        />
      )}
    </div>
  );
}