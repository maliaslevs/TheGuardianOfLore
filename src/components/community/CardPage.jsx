import React from 'react';
import { BookMarked, PersonStanding } from 'lucide-react';
import GalleryView from '@/components/gallery/GalleryView';
import { parseIngredients } from '@/components/lore/RecipeIngredients';
import StructuredFieldsView from '@/components/lore/StructuredFieldsView';
import { cardPicture } from '@/lib/cardPicture';
import { gallery } from '@/lib/imageLibrary';
import { parseFieldTypes, resolveFieldConfig } from '@/lib/planetTemplates';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, chip = { background: 'hsl(var(--muted))', ...muted };
export const PLAIN = {}; // (no planet's months: 14th of Month 3, Year 812)
const kindOf = (c) => c.custom_category || (c.category || '').replace(/_/g, ' ');

// A lore card to read, without the library it came from: nothing in it leads anywhere. (card: from lib/community/pack.js)
export default function CardPage({ card, by = '', note = '', className = '' }) {
  let fields = {}; try { fields = JSON.parse(card.structured_fields || '{}') || {}; } catch { /* none */ }
  const types = parseFieldTypes(card.field_types), pictures = gallery(card), things = parseIngredients(card.ingredients).filter((r) => r.name), look = !!card.appearance, face = !pictures.length && cardPicture(card);
  return (
    <article className={`space-y-5 ${className}`} style={{ color: 'hsl(var(--card-foreground))' }}>
      <header>
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="rounded-full px-3 py-1 capitalize" style={chip}>{kindOf(card)}</span>
          {card.category === 'species' && card.species_subtype && <span className="rounded-full px-3 py-1" style={chip}>{card.species_subtype === 'plant' ? 'Plant / Flora' : 'Animal / Fauna'}</span>}
          {look && <span className="flex items-center gap-1 rounded-full px-3 py-1" style={chip}><PersonStanding className="h-3 w-3" /> With its 3D look</span>}
        </div>
        <h3 className="mt-2 break-words text-2xl font-bold">{card.title}</h3>
        {by && <p className="mt-0.5 text-sm" style={muted}>Shared by {by}</p>}
      </header>
      {note && <p className="whitespace-pre-wrap break-words rounded-lg border-l-4 px-4 py-2 text-sm italic" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted) / 0.5)' }}>{note}</p>}
      {pictures.length > 0 ? <GalleryView pictures={pictures} cover={card.cover_image} title={card.title} /> : face && <div className="overflow-hidden rounded-xl" style={{ background: 'hsl(var(--muted))' }}><img src={face} alt="" className="mx-auto h-56 object-contain" /></div>}
      {things.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider" style={muted}>{card.category === 'spell' ? 'Components' : 'Ingredients'}</h4>
          <ul className="space-y-1 text-sm">{things.map((r, i) => <li key={i} className="rounded-md border px-3 py-1.5" style={line}>{[r.quantity, r.name].filter(Boolean).join(' ')}{r.note && <span style={muted}> ({r.note})</span>}</li>)}</ul>
        </section>
      )}
      {Object.keys(fields).length > 0 && <StructuredFieldsView fields={fields} calendar={PLAIN} category={card.category} fieldConfig={(k) => resolveFieldConfig({ templates: {}, category: card.category, customCategory: card.custom_category, field: k, fieldTypes: types })} />}
      {card.body && <div className="prose max-w-none break-words" dangerouslySetInnerHTML={{ __html: sanitizeHtml(card.body) }} />}
      {card.citation && <p className="flex items-start gap-2 text-sm italic" style={muted}><BookMarked className="mt-0.5 h-4 w-4 shrink-0" /> {card.citation}</p>}
      {!card.body && !Object.keys(fields).length && !things.length && <p className="text-sm italic" style={muted}>Nothing is written on this card yet.</p>}
    </article>
  );
}
