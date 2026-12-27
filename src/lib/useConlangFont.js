import { useState, useEffect } from 'react';

const loadedFonts = new Set();

export function useConlangFont(font) {
  const [fontFamily, setFontFamily] = useState(null);

  useEffect(() => {
    if (!font?.file_url) {
      setFontFamily(null);
      return;
    }
    const familyName = `ConlangFont_${font.id || 'temp'}`;
    if (loadedFonts.has(familyName)) {
      setFontFamily(familyName);
      return;
    }
    const face = new FontFace(familyName, `url(${font.file_url})`);
    face.load().then(() => {
      document.fonts.add(face);
      loadedFonts.add(familyName);
      setFontFamily(familyName);
    }).catch(() => setFontFamily(null));
  }, [font?.id, font?.file_url]);

  return fontFamily;
}

export function getDirectionStyle(direction) {
  switch (direction) {
    case 'rtl':
      return { direction: 'rtl', textAlign: 'right' };
    case 'ttb':
      return { writingMode: 'vertical-rl' };
    case 'btt':
      return { writingMode: 'vertical-rl', transform: 'rotate(180deg)' };
    default:
      return {};
  }
}

export function getDirectionLabel(direction) {
  switch (direction) {
    case 'rtl': return 'Right-to-Left';
    case 'ttb': return 'Top-to-Bottom';
    case 'btt': return 'Bottom-to-Top';
    default: return 'Left-to-Right';
  }
}

export function getScriptTypeLabel(type) {
  switch (type) {
    case 'abjad': return 'Abjad';
    case 'abugida': return 'Abugida';
    case 'syllabary': return 'Syllabary';
    case 'logography': return 'Logography';
    case 'mixed': return 'Mixed';
    case 'custom': return 'Custom';
    default: return 'Alphabet';
  }
}