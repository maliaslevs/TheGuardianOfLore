import React, { useState } from 'react';
import { ChevronRight, ChevronDown, Rocket, Trash2 } from 'lucide-react';
import { displayName } from '@/lib/registryNames';

export default function BodyTreeRow({
  body,
  childrenBodies = [],
  childrenMap = {},
  depth = 0,
  currentSystemId,
  solarSystems = [],
  onEditBody,
  assignBody,
  handleDeleteBody,
  saving,
  showAssign = true,
  registryNames = {},
  renderExtra, // optional: extra content under a body's row (e.g. links to its tools)
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = childrenBodies.length > 0;

  return (
    <>
      <div
        className="flex items-center justify-between gap-2 py-0.5"
        style={{ paddingLeft: `${depth * 18}px` }}
      >
        <div className="flex min-w-0 items-center gap-1">
          {hasChildren ? (
            <button
              onClick={() => setExpanded((e) => !e)}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[hsl(var(--muted))]"
              title={expanded ? 'Collapse' : 'Expand'}
            >
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
          <button
            onClick={() => onEditBody?.(body)}
            className="flex items-center gap-2 text-sm transition-colors hover:opacity-70"
            style={{ color: 'hsl(var(--foreground))' }}
            title="Edit body"
          >
            <Rocket className="h-3 w-3 opacity-50" />
            <span className="truncate">{displayName(body, registryNames)}</span>
            {registryNames[body.id] && registryNames[body.id] !== displayName(body, registryNames) && (
              <span className="text-xs opacity-50 tabular-nums">· {registryNames[body.id]}</span>
            )}
            {body.planet_type && <span className="text-xs opacity-40 capitalize">({body.planet_type.replace('_', ' ')})</span>}
          </button>
        </div>

          <div className="flex items-center gap-1">
            {showAssign && (
              <select
                title={`Move ${displayName(body, registryNames)}${hasChildren ? ' and everything going around it' : ''} to the middle of another solar system`}
                aria-label={`Solar system of ${displayName(body, registryNames)}`}
                value={body.system_id || ''}
                onChange={(e) => assignBody(body.id, e.target.value)}
                className="rounded-md border bg-transparent px-2 py-1 text-xs"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                {currentSystemId && (
                  <option value={currentSystemId}>
                    {solarSystems.find((s) => s.id === currentSystemId)?.name || 'Current'}
                  </option>
                )}
                {solarSystems.filter((s) => s.id !== currentSystemId).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
                <option value="">— In no system —</option>
              </select>
            )}
            <button onClick={() => handleDeleteBody(body)} disabled={saving} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Delete body">
              <Trash2 className="h-3 w-3" style={{ color: 'hsl(var(--destructive))' }} />
            </button>
          </div>
      </div>
      {renderExtra && (() => { const extra = renderExtra(body); return extra ? <div style={{ paddingLeft: `${depth * 18 + 24}px` }} className="pb-1.5">{extra}</div> : null; })()}

      {hasChildren && expanded && childrenBodies.map((child) => (
        <BodyTreeRow
          key={child.id}
          body={child}
          childrenBodies={childrenMap[child.id] || []}
          childrenMap={childrenMap}
          depth={depth + 1}
          registryNames={registryNames}
          currentSystemId={currentSystemId}
          solarSystems={solarSystems}
          onEditBody={onEditBody}
          assignBody={assignBody}
          handleDeleteBody={handleDeleteBody}
          saving={saving}
          showAssign={showAssign}
          renderExtra={renderExtra}
        />
      ))}
    </>
  );
}