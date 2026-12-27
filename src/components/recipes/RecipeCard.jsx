import React from 'react';
import { Clock } from 'lucide-react';
import { kindInfo, DIFFICULTIES, parseIngredients } from '@/lib/recipeKinds';

export default function RecipeCard({ recipe, onOpen, planet = '' }) {
  const kind = kindInfo(recipe.kind);
  const diff = DIFFICULTIES.find((d) => d.key === recipe.difficulty) || DIFFICULTIES[0];
  const ingredients = parseIngredients(recipe.ingredients);
  return (
    <button onClick={() => onOpen(recipe)}
      className="block w-full rounded-xl border p-4 text-left transition-shadow hover:shadow-lg"
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg text-2xl" style={{ background: 'hsl(var(--muted))' }}>
          {recipe.icon || kind.icon}
        </div>
        <div className="min-w-0">
          <h3 className="truncate font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{recipe.name}</h3>
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{kind.label}{planet && ` · ${planet}`}</p>
        </div>
      </div>
      {recipe.description && (
        <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{recipe.description}</p>
      )}
      {ingredients.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {ingredients.slice(0, 4).map((ing, i) => (
            <span key={i} className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
              {ing.name}
            </span>
          ))}
          {ingredients.length > 4 && <span className="text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>+{ingredients.length - 4}</span>}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
        <span className="flex items-center gap-1">{recipe.prep_time && <><Clock className="h-3 w-3" /> {recipe.prep_time}</>}</span>
        <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: `${diff.color}26`, color: diff.color }}>{diff.label}</span>
      </div>
    </button>
  );
}