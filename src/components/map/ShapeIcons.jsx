import React from 'react';

// Toolbar icons for the shaping brushes, drawn like lucide icons (24-unit box,
// current colour lines): each shows the shape's cross-section.
const Icon = ({ className, children }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const CanyonIcon = (p) => <Icon {...p}><path d="M2 7h5v4h2v5h6v-5h2V7h5" /></Icon>;
export const ValleyIcon = (p) => <Icon {...p}><path d="M2 6c4 0 6 12 10 12s6-12 10-12" /></Icon>;
export const GlacierIcon = (p) => <Icon {...p}><path d="M2 6c2 0 2 11 6 11h8c4 0 4-11 6-11" /><path d="M9 12h6M12 9v6" /></Icon>;
export const CliffIcon = (p) => <Icon {...p}><path d="M2 8h9l1 10h10" /></Icon>;
export const CaveIcon = (p) => <Icon {...p}><path d="M2 20 8 6l5-3 9 17z" /><path d="M9 20v-4a3.5 3.5 0 0 1 7 0v4" /></Icon>;
export const MesaIcon = (p) => <Icon {...p}><path d="M2 18h3l3-10h8l3 10h3" /></Icon>;
export const DunesIcon = (p) => <Icon {...p}><path d="M2 16c3-5 6-5 7-1M9 15c3-6 7-6 8-1M17 14c2-4 4-4 5-2" /><path d="M2 19h20" /></Icon>;
export const FjordIcon = (p) => <Icon {...p}><path d="M2 20c3 0 4-3 6-3s2 3 4 3 3-3 5-3 3 3 5 3" /><path d="M6 15V5l2 8 2-9 2 10 2-8 2 9 2-6" /></Icon>;
export const LagoonIcon = (p) => <Icon {...p}><path d="M2 8c4-3 8-3 10 0s6 3 10 0" /><path d="M3 15h18" /><path d="M5 19c2-1 4-1 6 0s4 1 6 0" /></Icon>;
export const ArchipelagoIcon = (p) => <Icon {...p}><ellipse cx="6" cy="8" rx="3" ry="2" /><ellipse cx="15" cy="7" rx="2" ry="1.5" /><ellipse cx="11" cy="15" rx="4" ry="2.5" /><ellipse cx="19" cy="16" rx="2" ry="1.5" /></Icon>;
export const LakeIcon = (p) => <Icon {...p}><path d="M4 12c0-4 4-6 8-6s8 2 8 6-4 6-8 6-8-2-8-6z" /><path d="M8 12c1.5-1 3-1 4 0s2.5 1 4 0" /></Icon>;
export const BeachIcon = (p) => <Icon {...p}><path d="M2 8c4 0 6 1 9 4s6 4 11 4" /><path d="M13 20c1.5-1 3-1 4.5 0s3 1 4.5 0" /><path d="M2 20h7" /></Icon>;
