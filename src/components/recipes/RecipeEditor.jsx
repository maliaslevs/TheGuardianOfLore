import React, { useState } from 'react';
import { Loader2, Trash2, LayoutTemplate } from 'lucide-react';
import TemplatePicker from '@/components/recipes/TemplatePicker';
import CustomFieldRows from '@/components/recipes/CustomFieldRows';
import NameDialog from '@/components/NameDialog';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import IngredientRows from '@/components/recipes/IngredientRows';
import { kindsFor, DIFFICULTIES, parseIngredients, TEMPLATE_FIELDS } from '@/lib/recipeKinds';

const Field = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{label}</span>
    {children}
  </label>
);
const selectCls = 'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm';

export default function RecipeEditor({ recipe, group, worldId, universeId, goods, settlements, onClose, onSaved }) {
  const magic = group === 'magic';
  const kinds = kindsFor(group);
  const [form, setForm] = useState({ kind: kinds[0].key, difficulty: 'easy', ...recipe });
  const [rows, setRows] = useState(parseIngredients(recipe?.ingredients));
  const [extra, setExtra] = useState(parseIngredients(recipe?.custom_fields));
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState(0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const applyTemplate = (t) => {
    const d = JSON.parse(t.data || '{}');
    const picked = Object.fromEntries(TEMPLATE_FIELDS.filter((k) => d[k] !== undefined).map((k) => [k, d[k]]));
    setForm((f) => ({ ...f, ...picked }));
    // Re-link ingredient names to this world's resources.
    setRows((d.ingredients || []).map((r) => ({ ...r, trade_good_id: goods.find((g) => g.name.toLowerCase() === (r.name || '').trim().toLowerCase())?.id || '' })));
    setExtra(d.custom_fields || []);
  };

  const saveTemplate = async (name) => {
    const d = Object.fromEntries(TEMPLATE_FIELDS.map((k) => [k, form[k] || '']));
    d.ingredients = rows.filter((r) => r.name?.trim()).map(({ name: n, quantity }) => ({ name: n, quantity }));
    d.custom_fields = extra.filter((r) => r.label?.trim());
    await base44.entities.RecipeTemplate.create({ name, group, data: JSON.stringify(d) });
    setNaming(false);
    setSavedTemplates((n) => n + 1);
  };

  const save = async () => {
    setBusy(true);
    const { id, created_date, updated_date, created_by_id, created_by, ...rest } = form;
    const data = { ...rest, world_id: worldId, universe_id: universeId || '', ingredients: JSON.stringify(rows.filter((r) => r.name?.trim())), custom_fields: JSON.stringify(extra.filter((r) => r.label?.trim())) };
    if (recipe?.id) await base44.entities.Recipe.update(recipe.id, data);
    else await base44.entities.Recipe.create(data);
    setBusy(false);
    onSaved();
  };
  const remove = async () => {
    setBusy(true);
    await base44.entities.Recipe.delete(recipe.id);
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{recipe?.id ? 'Edit' : 'New'} {magic ? 'Spell / Potion / Ritual' : 'Recipe'}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {!recipe?.id && <TemplatePicker group={group} onApply={applyTemplate} refreshKey={savedTemplates} />}
          <div className="grid grid-cols-[80px_1fr] gap-3">
            <Field label="Icon"><Input value={form.icon || ''} onChange={set('icon')} placeholder="🍲" /></Field>
            <Field label="Name"><Input value={form.name || ''} onChange={set('name')} placeholder={magic ? 'Draught of Moonsight' : 'Hearthland Stew'} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <select value={form.kind} onChange={set('kind')} className={selectCls}>
                {kinds.map((k) => <option key={k.key} value={k.key}>{k.icon} {k.label}</option>)}
              </select>
            </Field>
            <Field label="Difficulty">
              <select value={form.difficulty} onChange={set('difficulty')} className={selectCls}>
                {DIFFICULTIES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
              </select>
            </Field>
            <Field label={magic ? 'Casting / brewing time' : 'Prep & cook time'}><Input value={form.prep_time || ''} onChange={set('prep_time')} placeholder={magic ? '1 hour at moonrise' : '45 minutes'} /></Field>
            <Field label={magic ? 'Yield / doses' : 'Serves'}><Input value={form.yield_amount || ''} onChange={set('yield_amount')} placeholder={magic ? '3 vials' : '4 people'} /></Field>
          </div>
          <Field label="Origin settlement">
            <select value={form.settlement_id || ''} onChange={set('settlement_id')} className={selectCls}>
              <option value="">— None —</option>
              {settlements.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </Field>
          <Field label="Description"><Textarea value={form.description || ''} onChange={set('description')} rows={2} /></Field>
          <Field label={magic ? 'Components' : 'Ingredients'}>
            <IngredientRows rows={rows} onChange={setRows} goods={goods} label={magic ? 'component' : 'ingredient'} />
          </Field>
          <Field label={magic ? 'Incantation / steps' : 'Instructions'}><Textarea value={form.instructions || ''} onChange={set('instructions')} rows={5} placeholder="1. ..." /></Field>
          <Field label={magic ? 'Effects & side effects' : 'Flavor & cultural notes'}><Textarea value={form.effects || ''} onChange={set('effects')} rows={2} /></Field>
          <Field label="Notes"><Textarea value={form.notes || ''} onChange={set('notes')} rows={2} /></Field>
          <Field label="Custom fields"><CustomFieldRows rows={extra} onChange={setExtra} /></Field>
        </div>
        <div className="mt-2 flex items-center justify-between">
          {recipe?.id ? (
            <Button variant="ghost" onClick={remove} disabled={busy} className="text-destructive"><Trash2 className="h-4 w-4" /> Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setNaming(true)} disabled={busy}><LayoutTemplate className="h-4 w-4" /> Save as template</Button>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={busy || !form.name?.trim()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
          </div>
        </div>
        {naming && <NameDialog label="Save as template" submitLabel="Save template" onSubmit={saveTemplate} onCancel={() => setNaming(false)} />}
      </DialogContent>
    </Dialog>
  );
}