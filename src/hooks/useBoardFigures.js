import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { castLine, looksOf, personIn, readScene, withNew, writeScene } from '@/lib/figures/scene';
import { sendSteadily } from '@/lib/saveHub';

// The 3D scenes on a board (see lib/figures/scene.js): adding them, keeping their changes and taking their pictures.
//   data: see useBoardData · meta: { universe_id, world_id } for what goes to the Images library
//   → { on: the card that is being posed, open(id), close(), add(item, at), again(card, at), keep(id, text), shot(id, scene, canvas), toImages(card), busy: cards a picture is being made of }
const WIDTH = 300;
export default function useBoardFigures(data, meta) {
  const [on, setOn] = useState(null), [busy, setBusy] = useState([]), now = useRef(data), tried = useRef(new Set()), texts = useRef({}), sending = useRef(new Set()); now.current = data;
  const cards = data.cards.filter((c) => c.kind === 'figure'), here = on && cards.some((c) => c.id === on) ? on : null;

  // the picture on the card: seen at once, and kept once it has been uploaded
  const bare = (s) => writeScene({ ...s, drawn: '' }), stillThis = (id, scene) => { const t = texts.current[id] ?? now.current.cards.find((c) => c.id === id)?.scene_data; return t !== undefined && bare(readScene(t)) === bare(scene); };
  const shot = async (id, scene, canvas) => {
    sending.current.add(id);
    const { cardPictureFile } = await import('@/lib/figures/stills'), drawn = looksOf(scene, now.current.lore) ?? '';
    try {
      const file = await cardPictureFile(canvas), was = now.current.cards.find((c) => c.id === id)?.shown; now.current.setLocal(id, { shown: URL.createObjectURL(file) }); if (was) URL.revokeObjectURL(was);
      const { file_url } = await sendSteadily(() => base44.integrations.Core.UploadFile({ file })); if (stillThis(id, scene)) { const scene_data = writeScene({ ...scene, drawn }); texts.current[id] = scene_data; await now.current.updateCard(id, { image_url: file_url, scene_data }); }
    } catch (err) { console.error('The picture of a scene was not kept', err); toast({ title: 'The picture was not saved', description: 'Your scene is safe. Its picture is taken again when you next open this board.', variant: 'destructive' }); } finally { sending.current.delete(id); }
  };
  const make = async (card) => { const made = await now.current.addCards([card]).catch((err) => { console.error(err); toast({ title: 'That could not be added', description: 'Please check your connection and try again.', variant: 'destructive' }); }); if (made?.[0]) setOn(made[0].id); return made?.[0]; };

  // Pictures that are missing, or of someone who has been given another look since, are taken again by themselves.
  const key = data.loading || here ? '' : cards.map((c) => { const s = readScene(c.scene_data), looks = looksOf(s, data.lore); return s.cast.length && looks !== null && (looks !== s.drawn || !(c.image_url || c.shown)) ? `${c.id}:${looks}` : ''; }).filter(Boolean).join();
  useEffect(() => {
    if (!key) return undefined; let live = true;
    const t = setTimeout(async () => {
      for (const it of key.split(',')) {
        if (!live) return; if (tried.current.has(it) || sending.current.has(it.split(':')[0])) continue; const card = now.current.cards.find((c) => c.id === it.split(':')[0]); if (!card) continue; const scene = readScene(card.scene_data);
        try { const { drawScene } = await import('@/lib/figures/stills'), canvas = await drawScene(scene, now.current.lore, { long: 1000 }); if (!live) return; tried.current.add(it); if (canvas && now.current.cards.find((c) => c.id === card.id)?.scene_data === card.scene_data) await shot(card.id, scene, canvas); } catch (err) { tried.current.add(it); console.warn('No new picture of a scene', err); }
      }
    }, 900); return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line

  return {
    on: here, open: setOn, close: () => setOn(null), busy, shot,
    add(item, at, entry) { if (entry) data.know([entry]); const [scene] = withNew(readScene(''), item.id, item.label); return make({ kind: 'figure', title: '', width: WIDTH, scene_data: writeScene(scene), ...at }); },
    again: (card, at) => make({ kind: 'figure', title: card.title || '', width: card.width || WIDTH, scene_data: writeScene({ ...readScene(card.scene_data), drawn: '' }), ...Object.fromEntries(['color', 'bg_color', 'text_color', 'title_font', 'body_font'].filter((k) => card[k]).map((k) => [k, card[k]])), ...at }),
    keep(id, text) { texts.current[id] = text; return data.updateCard(id, { scene_data: text }); },
    async toImages(card) {
      if (busy.includes(card.id)) return; setBusy((l) => [...l, card.id]); const scene = readScene(card.scene_data);
      try {
        const { drawScene, keepPicture } = await import('@/lib/figures/stills'), canvas = await drawScene(scene, now.current.lore, { long: 1600 }); if (!canvas) { toast({ title: 'No picture could be taken', description: 'Someone or something in this scene can no longer be shown. Choose “Turn and pose” to see who.', variant: 'destructive' }); return; }
        await keepPicture(canvas, card.title || castLine(scene, now.current.lore), { ...meta, ...only(scene) }, scene.back.kind === 'clear'); toast({ title: 'Saved to your Images', description: 'Hang it in a room, or use it on any card.' });
      } catch (err) { console.error(err); toast({ title: 'The picture was not saved', description: 'Please check your connection and try again.', variant: 'destructive' }); } finally { setBusy((l) => l.filter((x) => x !== card.id)); }
    },
  };
}
// a picture of one person belongs to their lore card
export const only = (scene) => { const ids = new Set(scene.cast.map(personIn)); return ids.size === 1 && [...ids][0] ? { lore_entry_id: [...ids][0] } : {}; };
