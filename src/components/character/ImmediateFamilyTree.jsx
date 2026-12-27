import React from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { immediateFamily } from '@/lib/immediateFamily';

function Person({ e, tag, self }) {
  const style = self
    ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
    : { background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', borderColor: 'hsl(var(--border))' };
  const body = (
    <div className="w-max max-w-[260px] rounded-lg border px-3 py-1.5 text-center text-sm" style={style}>
      <div className="break-words font-medium">{e.title}</div>
      {tag && <div className="text-[10px] uppercase tracking-wider opacity-60">{tag}</div>}
    </div>
  );
  return self ? body : <Link to={`/world/${e.world_id}/lore/${e.id}`} className="hover:opacity-80">{body}</Link>;
}

const LINE = 'hsl(var(--muted-foreground) / 0.5)';
const Line = () => <div className="mx-auto h-5 w-px" style={{ background: LINE }} />;
// A row of relatives joined by a bracket that meets one centered line.
// `wide` keeps the row on one line even inside a narrow column (it overflows evenly to both sides).
const Row = ({ items, tag, below, wide }) => (
  <div className="flex justify-center">
    <div className={`inline-flex shrink-0 flex-col items-stretch ${wide ? 'w-max' : ''}`}>
      {below && <Line />}
      {below && items.length > 1 && <div className="mx-16 h-2 rounded-t border-x border-t" style={{ borderColor: LINE }} />}
      <div className="flex flex-wrap justify-center gap-2">{items.map(e => <Person key={e.id} e={e} tag={tag} />)}</div>
      {!below && items.length > 1 && <div className="mx-16 h-2 rounded-b border-x border-b" style={{ borderColor: LINE }} />}
      {!below && <Line />}
    </div>
  </div>
);

export default function ImmediateFamilyTree({ entry, allEntries }) {
  const { parents, partners, siblings, children } = immediateFamily(entry, allEntries);
  const empty = !parents.length && !partners.length && !siblings.length && !children.length;

  return (
    <div className="mb-8 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>
        <Users className="h-4 w-4" /> Immediate Family
      </h3>
      {empty ? (
        <p className="text-sm italic" style={{ color: 'hsl(var(--muted-foreground))' }}>No family linked yet. Add parents in the Parent(s) field or link relatives under Relationships.</p>
      ) : (
        <div>
          {parents.length > 0 && <Row items={parents} tag="Parent" />}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <div className="mr-8 flex flex-wrap justify-end gap-2">{siblings.map(e => <Person key={e.id} e={e} tag="Sibling" />)}</div>
            <Person e={entry} self />
            {partners.length > 0 ? (
              <div className="grid grid-cols-[2.5rem_auto] items-center">
                <div className="relative flex self-stretch items-center">
                  <div className="h-0.5 w-full bg-pink-500" />
                  {children.length > 0 && <div className="absolute bottom-0 left-1/2 top-1/2 w-px" style={{ background: LINE }} />}
                </div>
                <div className="flex flex-wrap justify-start gap-2">{partners.map(e => <Person key={e.id} e={e} tag="Partner" />)}</div>
              </div>
            ) : <div />}
            {/* Children descend from the middle of the partner line, on their own row */}
            {children.length > 0 && partners.length > 0 && (
              <div className="col-start-3 grid grid-cols-[2.5rem_auto]">
                <div className="flex justify-center"><Row items={children} tag="Child" below wide /></div>
              </div>
            )}
          </div>
          {children.length > 0 && partners.length === 0 && <Row items={children} tag="Child" below />}
        </div>
      )}
    </div>
  );
}