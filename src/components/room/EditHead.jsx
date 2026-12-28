import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Redo2, Undo2, X } from 'lucide-react';

// Where the panel for changing a room stands: down the right side, or the foot of a phone.
export const EDIT_DOCK = 'absolute bottom-4 right-4 top-16 z-30 flex w-80 flex-col overflow-hidden rounded-xl text-xs shadow-2xl backdrop-blur-md max-sm:left-2 max-sm:right-2 max-sm:top-auto max-sm:h-[46vh] max-sm:w-auto';
// { title, if it isn’t a room, list: [[id, label, icon, title]], at, go(id), moved: ref, true when a tab was just chosen }
export const EditTabs = createContext(null);

// The top of every tab of "Edit room": its name, undo and redo, and the row of tabs.
export default function EditHead({ steps, undo, redo, onClose }) {
  const tabs = useContext(EditTabs), here = useRef(null), icon = 'rounded p-1.5 hover:bg-white/10 disabled:opacity-30';
  useEffect(() => { if (tabs?.moved.current) { tabs.moved.current = false; here.current?.focus({ preventScroll: true }); } }, []); // (each tab is a panel of its own: stay on the row)
  const step = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = tabs.list.findIndex(([id]) => id === tabs.at); tabs.go(tabs.list[(i + d + tabs.list.length) % tabs.list.length][0]); };
  return (
    <div className="space-y-2 p-3 pb-2">
      <div className="flex items-center gap-1">
        <h2 className="flex-1 text-sm font-bold">{tabs?.title || 'Edit room'}</h2>
        {steps && <><button className={icon} disabled={!steps[0]} onClick={undo} title="Undo" aria-label="Undo"><Undo2 className="h-4 w-4" /></button>
          <button className={icon} disabled={!steps[1]} onClick={redo} title="Redo" aria-label="Redo"><Redo2 className="h-4 w-4" /></button></>}
        <button className={icon} onClick={onClose} title="Finish editing" aria-label="Finish editing"><X className="h-4 w-4" /></button>
      </div>
      {tabs && <div role="tablist" aria-label="What to edit" onKeyDown={step} className="flex gap-0.5 rounded-lg bg-white/5 p-1">
        {tabs.list.map(([id, label, Icon, title]) => <button key={id} ref={tabs.at === id ? here : null} role="tab" aria-selected={tabs.at === id} tabIndex={tabs.at === id ? 0 : -1} title={title} onClick={() => tabs.go(id)} className={`flex flex-auto flex-col items-center gap-1 rounded-md px-0.5 py-1.5 text-[11px] ${tabs.at === id ? 'bg-white/20 font-bold' : 'hover:bg-white/10'}`}><Icon className="h-4 w-4" />{label}</button>)}
      </div>}
    </div>
  );
}
