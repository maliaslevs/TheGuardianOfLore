import { draw } from './stuff';

// Draws what materials look like up close, away from the page: however busy the room is, they are there in a moment (see layers.js).
self.onmessage = async ({ data: kind }) => { const a = await draw(kind, false); self.postMessage({ kind, a }, [a.buffer]); };
