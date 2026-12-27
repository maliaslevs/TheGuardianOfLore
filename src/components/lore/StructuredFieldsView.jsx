import React from 'react';
import { Link } from 'react-router-dom';
import { isDateField, formatLoreDate } from '@/lib/loreDates';
import { parseSections } from '@/lib/longTextFields';
import { getFieldConfig, splitValues } from '@/lib/loreFieldOptions';
import LongTextView from '@/components/lore/LongTextView';
import MentionText, { MentionLink } from '@/components/mentions/MentionText';
import { buildMentionIndex, exactMention } from '@/lib/mentions';
import { tradeGoodsInOrder } from '@/hooks/useUniverseTradeGoods';
import { findCareer } from '@/hooks/useUniverseCareers';

// Read-only view of a lore card's fields: one clean box per field; list fields show as bubbles.
// `mentions` = { entries, selfId, worldId }: names of other cards in the
// fields become links (with a preview on hover).
// `fieldConfig(name)` gives a field's dropdown setting (the card's own, the
// planet template's or the usual one); without it, the usual one.
// `planets` ([{ id, name }]): values of fields drawing from the planets link to them.
export default function StructuredFieldsView({ fields, calendar, resolve, category, mentions = null, fieldConfig = null, planets = [], languages = [], tradeGoods = [], careers = null }) {
  const index = React.useMemo(() => (mentions?.entries ? buildMentionIndex(mentions.entries, { selfId: mentions.selfId, preferWorldId: mentions.worldId }) : null),
    [mentions?.entries, mentions?.selfId, mentions?.worldId]); // eslint-disable-line
  // Every field shows, filled or not, so all cards keep the same layout.
  const entries = Object.entries(fields);
  if (!entries.length) return <p className="text-sm italic" style={{ color: 'hsl(var(--muted-foreground))' }}>No fields yet.</p>;

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {entries.map(([k, v]) => {
        const sections = parseSections(v);
        const cfg = fieldConfig ? fieldConfig(k) : getFieldConfig(category, k);
        return (
          <div key={k} className={`min-w-0 rounded-lg border p-3 ${sections ? 'sm:col-span-2' : ''}`}
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            {sections ? <LongTextView label={k} sections={sections} mentions={mentions} /> : (
              <>
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>{k}</span>
                {v === '' || v == null ? (
                  <p className="mt-0.5 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>—</p>
                ) : cfg && !isDateField(k, v) ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(cfg.multi ? splitValues(v) : [String(v)]).map((s) => {
                      const planet = (cfg.from || []).includes('planet') && planets.find((p) => (p.name || '').trim().toLowerCase() === s.toLowerCase());
                      if (planet) return (
                        <Link key={s} to={`/world/${planet.id}`} className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-xs"><span style={{ color: 'hsl(var(--primary))' }}>🪐 {s}</span></Link>
                      );
                      const language = (cfg.from || []).includes('language') && languages.find((l) => (l.name || '').trim().toLowerCase() === s.toLowerCase());
                      if (language) return (
                        <Link key={s} to={`/language/${language.id}`} className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-xs"><span style={{ color: 'hsl(var(--primary))' }}>🗣️ {s}</span></Link>
                      );
                      const good = ((cfg.from || []).includes('trade') || (cfg.from || []).includes('currency')) && tradeGoodsInOrder(tradeGoods, mentions?.worldId).find((g) => g.name.trim().toLowerCase() === s.toLowerCase());
                      if (good) return (
                        <Link key={s} to={`/world/${good.world_id || mentions?.worldId}/resource/${good.id}`} className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-xs"><span style={{ color: 'hsl(var(--primary))' }}>{good.icon || (good.category === 'currency' ? '🪙' : '📦')} {s}</span></Link>
                      );
                      const career = (cfg.from || []).includes('career') && careers && findCareer(careers, s, mentions?.worldId);
                      if (career) return (
                        <Link key={s} to={`/world/${career.world_id}/economy?tab=careers&career=${career.id}`} className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-xs"><span style={{ color: 'hsl(var(--primary))' }}>{career.icon || '💼'} {s}</span></Link>
                      );
                      const linked = exactMention(s, index);
                      return linked ? (
                        <MentionLink key={s} entry={linked} className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-xs"><span style={{ color: 'hsl(var(--primary))' }}>{s}</span></MentionLink>
                      ) : (
                        <span key={s} className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                          {mentions?.entries ? <MentionText text={s} entries={mentions.entries} selfId={mentions.selfId} worldId={mentions.worldId} /> : s}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>
                    {isDateField(k, v) ? formatLoreDate(v, calendar, undefined, resolve)
                      : mentions?.entries ? <MentionText text={String(v)} entries={mentions.entries} selfId={mentions.selfId} worldId={mentions.worldId} />
                      : String(v)}
                  </p>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}