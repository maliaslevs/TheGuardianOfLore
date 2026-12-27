import React from 'react';

// The books of one part of the library, standing on their shelf: choose one.
//   volumes: [{ id, title, note, count, whole }] · ribbons: { [id]: how many }
export default function Shelf({ volumes, skin, ribbons, onOpen }) {
  const most = Math.max(1, ...volumes.map((v) => v.count || 1));
  return (
    <div className={`ib-shelf ib-shelf-${skin.material}`}>
      <ul>{volumes.map((v, i) => {
        const thick = 44 + 34 * Math.sqrt((v.count || most * 0.3) / most), tall = 250 + ((i * 37) % 5) * 11, colour = v.colour || skin.covers[i % skin.covers.length];
        return (
          <li key={v.id}><button type="button" className="ib-spine" onClick={() => onOpen(v)} style={{ '--c': colour, '--w': `${Math.round(thick)}px`, '--h': `${tall}px` }}>
            <span className="ib-spine-t" style={{ fontSize: Math.max(11, Math.min(21, (tall * (skin.material === 'stone' ? 0.8 : 1) - 92) / (v.title.length * 0.66))) }}>{v.title}</span>{v.note && <span className="ib-spine-n">{v.count ?? ''}</span>}
            {ribbons[v.id] > 0 && <i aria-hidden="true" />}<span className="ib-tip"><b>{v.title}</b>{v.note}{ribbons[v.id] > 0 ? ` · ${ribbons[v.id]} ribbon${ribbons[v.id] === 1 ? '' : 's'}` : ''}</span>
          </button></li>
        );
      })}</ul>
    </div>
  );
}
