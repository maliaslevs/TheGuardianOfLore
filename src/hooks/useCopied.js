import { useSyncExternalStore } from 'react';
import { getCopied, onCopied } from '@/lib/pasteboard';

// What was last copied in a building (see lib/pasteboard.js), or null
export default function useCopied() { return useSyncExternalStore(onCopied, getCopied); }
