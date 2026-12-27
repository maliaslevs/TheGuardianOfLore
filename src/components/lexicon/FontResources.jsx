import React from 'react';
import { ExternalLink, PenTool, Hammer, Feather } from 'lucide-react';

const RESOURCES = [
  {
    name: 'Calligraphr',
    url: 'https://www.calligraphr.com/',
    icon: PenTool,
    description: 'Easy browser-based font creation. Upload a template, draw your glyphs, and download a finished font file.',
    difficulty: 'Beginner',
    tags: ['Browser-based', 'Template-driven', 'Free tier'],
  },
  {
    name: 'FontForge',
    url: 'https://fontforge.org/',
    icon: Hammer,
    description: 'Free and open-source desktop font editor with full professional features. Available for Windows, Mac, and Linux.',
    difficulty: 'Intermediate',
    tags: ['Desktop', 'Open source', 'Professional'],
  },
  {
    name: 'BirdFont',
    url: 'https://birdfont.org/',
    icon: Feather,
    description: 'Cross-platform font editor with an intuitive interface. Great for creating custom scripts and ligatures.',
    difficulty: 'Beginner',
    tags: ['Cross-platform', 'Intuitive', 'Free'],
  },
];

export default function FontResources() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <h3 className="mb-2 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Font Creation Tools</h3>
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          These tools can convert your completed template into a usable font file that you can import back into your writing system.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {RESOURCES.map(r => (
          <a key={r.name} href={r.url} target="_blank" rel="noopener noreferrer"
            className="group flex flex-col rounded-xl border p-5 transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--muted))' }}>
                <r.icon className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
              </div>
              <div>
                <h4 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>{r.name}</h4>
                <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{r.difficulty}</span>
              </div>
              <ExternalLink className="ml-auto h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <p className="mb-3 text-xs leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>{r.description}</p>
            <div className="mt-auto flex flex-wrap gap-1">
              {r.tags.map(t => (
                <span key={t} className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{t}</span>
              ))}
            </div>
          </a>
        ))}
      </div>

      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
        <h3 className="mb-3 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Workflow Summary</h3>
        <div className="space-y-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <p><span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>1. Download template</span> — Use the Export tab to get a PDF/PNG/SVG template with character boxes and guides.</p>
          <p><span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>2. Design glyphs</span> — Draw each character inside its designated box using pen, digital tools, or image editing software.</p>
          <p><span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>3. Convert to font</span> — Upload your completed template to Calligraphr, or draw glyphs directly in FontForge or BirdFont. Export as .ttf or .otf.</p>
          <p><span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>4. Import font</span> — Upload the finished font file in the Fonts tab. Set it as default and preview it live.</p>
        </div>
      </div>

      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <h3 className="mb-2 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Future Capabilities</h3>
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          The writing system architecture is designed to later support automatic transliteration, custom keyboard layouts, IME input methods, ligatures, context-sensitive glyph substitutions, handwriting recognition, calligraphy styles, multiple fonts per writing system, and Unicode export.
        </p>
      </div>
    </div>
  );
}