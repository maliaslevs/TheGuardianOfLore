// The community page: lore cards that people share with each other.
//
// Only this function touches SharedCard and CommunityReport (their access rules shut everyone else out), because every
// record carries the account and the email of whoever made it. What goes out from here is the card, the name it is
// shared under and the note, never whose account it is. Cards are cleaned where they are read, too: src/lib/community/pack.js.
//
// Asked with { action, … } by src/lib/community/api.js. Answers with what was asked for, or { error } in plain words.
import { createClientFromRequest } from "npm:@base44/sdk@0.8.71";

const KINDS = ["character", "location", "faction", "artifact", "event", "history", "religion", "deity", "species", "magic_system", "recipe", "spell", "illness", "curse", "custom"];
// What of a card is kept, and how long each may be. (The same list as KEPT in pack.js.) Base44 refuses a field of more than
// 20,000 letters and a record of more than 100 KB, so no lore card is larger than that either.
const KEPT: Record<string, number> = { title: 200, category: 40, custom_category: 100, species_subtype: 20, structured_fields: 20000, field_types: 20000, removed_fields: 20000, ingredients: 20000, body: 20000, gallery: 20000, cover_image: 4000, cover_crop: 5000, appearance: 20000, citation: 2000 };
const LIST = ["id", "title", "category", "custom_category", "species_subtype", "cover_image", "cover_crop", "excerpt", "facts", "thumb", "pen_name", "shared_date", "changed_date", "owner_id", "source_id", "hidden", "checked", "reports", "note", "without"];
const PAGE = 48, AT_ONCE = 25, EACH = 500, ENOUGH = 3, ALL = 5000, ROOM = 98000; // cards a page, shared in one go, for each person; how many reports hide a card; records asked for at once; bytes of a record
const FACTS = ["Species", "Race", "Sex", "Pronouns", "Birth Date", "Death Date"];

const no = (status: number, words: string) => { throw Object.assign(new Error(words), { status, plain: true }); };
const text = (v: any, most: number) => (typeof v === "string" ? v.trim().slice(0, most) : "");
const read = (s: any, or: any) => { try { return JSON.parse(s || "") ?? or; } catch { return or; } };
const bare = (s: string) => s.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/?(a|b|strong|em|i|u|s|span|mark|sub|sup|code|font)\b[^>]*>/gi, "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const key = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const cut = (s: string, most: number) => (s.length > most ? `${s.slice(0, most - 1).trimEnd()}…` : s);

// A long field holds { sections: [{ title, text }] }
const said = (v: any, heads = true) => { const s = String(v ?? ""), long = s.startsWith("{") ? read(s, null) : null; return Array.isArray(long?.sections) ? long.sections.map((x: any) => `${(heads && x?.title) || ""} ${x?.text || ""}`).join(" ") : s; };

// What the list shows and the search looks through, worked out once when a card comes in
function summed(card: any) {
  const fields = Object.entries(read(card.structured_fields, {}) || {}).map(([k, v]) => [k, bare(said(v)), String(v ?? "").startsWith("{") ? bare(said(v, false)) : ""] as [string, string, string]).filter(([, v]) => v);
  const short = fields.filter(([, v, long]) => !long && v.length <= 80), first = [...short.filter(([k]) => FACTS.includes(k)), ...short.filter(([k]) => !FACTS.includes(k))].slice(0, 6);
  const body = card.body || "", words = bare(body.replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/gi, " ")) || bare(body) || fields.map(([, , long]) => long).join(" ").trim(), look = read(card.appearance, {})?.creature?.pic;
  return {
    excerpt: cut(words, 220), facts: JSON.stringify(Object.fromEntries(first.map(([k, v]) => [k, v]))),
    words: key(`${card.title} ${card.custom_category || card.category} ${fields.map(([, v]) => v).join(" ")} ${bare(body)}`).slice(0, 4000),
    thumb: !card.cover_image && typeof look === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(look) && look.length < 19500 ? look : "",
  };
}

// → a card as others may see it. Whose it is stays here: only whether it is the asker's own is told.
const row = (r: any, me: any) => ({ id: r.id, title: r.title, category: r.category, custom_category: r.custom_category || "", species_subtype: r.species_subtype || "", cover_image: r.cover_image || "", cover_crop: r.cover_crop || "", excerpt: r.excerpt || "", facts: r.facts || "{}", by: r.pen_name || "", note: r.note || "", shared: r.shared_date || "", changed: r.changed_date || "", mine: r.owner_id === me.id, ...(r.thumb ? { thumb: r.thumb } : {}) });
const own = (r: any, me: any) => ({ ...row(r, me), source_id: r.source_id || "", without: r.without || "", hidden: !!r.hidden, down: r.checked === "down" });

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req), me = await base44.auth.me().catch(() => null); if (!me?.id) no(401, "Sign in to see the community page.");
    const asked = await req.json().catch(() => ({})), admin = me.role === "admin", S = base44.asServiceRole.entities.SharedCard, R = base44.asServiceRole.entities.CommunityReport;
    const one = async (id: any) => { const r = typeof id === "string" && /^[\w-]{6,64}$/.test(id) ? await S.get(id).catch(() => null) : null; if (!r) no(404, "This card isn't shared anymore."); return r; };
    // several by their ids, in that order (asked for together; any the server leaves out, one by one)
    const some = async (ids: string[], fields: string[]) => {
      const got = new Map<string, any>((ids.length ? await S.filter({ id: { $in: ids } }, "-shared_date", ids.length, 0, fields).catch(() => []) : []).map((r: any) => [r.id, r]));
      for (let i = 0, left = ids.filter((id) => !got.has(id)); i < left.length; i += 10) for (const r of await Promise.all(left.slice(i, i + 10).map((id) => S.get(id).catch(() => null)))) if (r) got.set(r.id, r);
      return ids.map((id) => got.get(id)).filter(Boolean);
    };
    const gone = async (id: string) => { for (const x of await R.filter({ card_id: id }, "-created_date", ALL, 0, ["id"])) await R.delete(x.id).catch(() => null); };

    const does: Record<string, () => Promise<any>> = {
      // { search, category ('custom': every kind of people's own), skip } → { cards, more, total: when searching, moderator }
      async list() {
        const words = key(text(asked.search, 200)).split(" ").filter(Boolean), kind = text(asked.category, 40), skip = Math.max(0, Math.floor(Number(asked.skip)) || 0);
        const which = { hidden: false, ...(kind === "event" ? { category: { $in: ["event", "history"] } } : KINDS.includes(kind) ? { category: kind } : {}) };
        if (!words.length) { const l = await S.filter(which, "-shared_date", PAGE + 1, skip, LIST); return { cards: l.slice(0, PAGE).map((r: any) => row(r, me)), more: l.length > PAGE, moderator: admin }; }
        const found = (await S.filter(which, "-shared_date", ALL, 0, ["id", "words", "pen_name"])).filter((r: any) => words.every((w) => (r.words || "").includes(w) || key(r.pen_name || "").includes(w)));
        return { cards: (await some(found.slice(skip, skip + PAGE).map((r: any) => r.id), LIST)).map((r: any) => row(r, me)), more: found.length > skip + PAGE, total: found.length, moderator: admin };
      },
      // { id } → { card, … as in the list }
      async get() {
        const r = await one(asked.id); if (r.hidden && r.owner_id !== me.id && !admin) no(404, "This card isn't shared anymore.");
        const card: any = {}; for (const k of [...Object.keys(KEPT), "is_sentient"]) if (r[k] !== undefined && r[k] !== null && r[k] !== "") card[k] = r[k]; return { ...row(r, me), card };
      },
      async mine() { const l = await S.filter({ owner_id: me.id }, "-shared_date", ALL, 0, LIST); return { cards: l.map((r: any) => own(r, me)), pen_name: l[0]?.pen_name || "", moderator: admin }; },
      // { cards: [{ source_id, card }], pen_name, note, without: what was left out on purpose } → { shared: [{ id, source_id }] }: a card shared before is renewed
      async share() {
        const name = text(asked.pen_name, 40).replace(/\s+/g, " "), note = text(asked.note, 600), without = ["pictures", "look"].filter((k) => Array.isArray(asked.without) && asked.without.includes(k)).join(","), list = Array.isArray(asked.cards) ? asked.cards : [];
        if (name.length < 2) no(400, "Choose a name to share under, of at least two letters."); if (/@|https?:|www\./i.test(name)) no(400, "The name can't be an email address or a link.");
        if (!list.length) no(400, "Choose a card to share."); if (list.length > AT_ONCE) no(400, `Share up to ${AT_ONCE} cards at a time.`);
        if ((await S.filter({ pen_key: key(name) }, "-shared_date", 50, 0, ["id", "owner_id"])).some((r: any) => r.owner_id !== me.id)) no(409, "Somebody else already shares under this name. Choose another one.");
        const before = await S.filter({ owner_id: me.id }, "-shared_date", ALL, 0, ["id", "source_id", "checked"]), was = new Map(before.map((r: any) => [r.source_id, r])), now = new Date().toISOString(), out = [], ready = [];
        for (const x of list) {
          const card: any = {}; for (const [k, most] of Object.entries(KEPT)) { const v = x?.card?.[k]; if (typeof v !== "string") continue; if (v.length > most) no(413, `“${text(x.card.title, 80)}” is too long to share.`); card[k] = v; }
          card.title = text(card.title, 200); card.is_sentient = x?.card?.is_sentient === true; if (!card.title || !KINDS.includes(card.category)) no(400, "One of these isn't a lore card.");
          for (const k of Object.keys(KEPT)) card[k] ??= ""; const data = { ...card, ...summed(card) }, size = () => new TextEncoder().encode(JSON.stringify(data)).length;
          if (size() > ROOM - 3000) { data.thumb = ""; data.words = data.words.slice(0, 600); } if (size() > ROOM - 3000) no(413, `“${text(card.title, 80)}” is too long to share.`); ready.push([text(x.source_id, 60), data]);
        }
        if (before.length + ready.filter(([id]) => !was.has(id)).length > EACH) no(400, `You can share up to ${EACH} cards. Take some down first.`);
        for (const [source_id, one] of ready) {
          const old: any = source_id && was.get(source_id), data = { ...one, owner_id: me.id, source_id, pen_name: name, pen_key: key(name), note, without, changed_date: now };
          const r = old ? await S.update(old.id, data) : await S.create({ ...data, shared_date: now, hidden: false, checked: "", reports: 0 }); out.push({ id: old?.id || r.id, source_id, down: old?.checked === "down" });
        }
        return { shared: out };
      },
      async remove() { const r = await one(asked.id); if (r.owner_id !== me.id && !admin) no(403, "This card is somebody else's."); if (r.checked === "down" && !admin) no(403, "A moderator took this card down. Nobody can see it."); await S.delete(r.id); await gone(r.id); return { ok: true }; },
      // { id, why }: once for each person; hidden when several have, until a moderator has looked
      async report() {
        const r = await one(asked.id), why = text(asked.why, 600); if (r.owner_id === me.id) no(400, "This is your own card: you can take it down.");
        const l = await R.filter({ card_id: r.id }, "-created_date", ALL, 0, ["id", "reporter_id"]), again = l.find((x: any) => x.reporter_id === me.id);
        if (again) await R.update(again.id, { why }); else await R.create({ card_id: r.id, reporter_id: me.id, why });
        const n = l.length + (again ? 0 : 1); await S.update(r.id, { reports: n, ...(n >= ENOUGH && !r.checked ? { hidden: true } : {}) }); return { ok: true };
      },
      // ── for moderators (the app's admins) ──
      async reported() {
        if (!admin) no(403, "Only moderators can see this."); const all = await R.filter({}, "-created_date", ALL, 0, ["card_id", "why"]), ids = [...new Set(all.map((x: any) => x.card_id))].slice(0, 400), l = await some(ids as string[], LIST);
        return { cards: l.map((r: any) => ({ ...own(r, me), reports: r.reports || 0, fine: r.checked === "fine", why: all.filter((x: any) => x.card_id === r.id && x.why).map((x: any) => x.why).slice(0, 20) })).sort((a: any, b: any) => Number(a.fine || a.down) - Number(b.fine || b.down)), moderator: true };
      },
      // { id, keep }: it stays, and reports no longer hide it · or it goes, also when it is shared again
      async decide() { if (!admin) no(403, "Only moderators can do this."); const r = await one(asked.id); await S.update(r.id, asked.keep ? { hidden: false, checked: "fine" } : { hidden: true, checked: "down" }); return { ok: true }; },
    };
    const act = Object.hasOwn(does, String(asked.action)) ? does[asked.action] : null; if (!act) no(400, "Nothing was asked.");
    return Response.json(await act!());
  } catch (err: any) {
    if (err?.plain) return Response.json({ error: err.message }, { status: err.status });
    console.error(err); const status = err?.status === 429 ? 429 : 500; return Response.json({ error: status === 429 ? "The server is busy. Try again in a moment." : "The community page has a problem. Try again in a moment." }, { status });
  }
}
