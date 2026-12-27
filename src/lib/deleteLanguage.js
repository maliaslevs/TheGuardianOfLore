import { base44 } from '@/api/base44Client';

// Deletes a language along with its words, affixes, writing systems, glyphs and fonts.
export async function deleteLanguage(languageId) {
  const systems = await base44.entities.WritingSystem.filter({ language_id: languageId });
  const systemIds = systems.map(s => s.id);
  if (systemIds.length) {
    await base44.entities.WritingCharacter.deleteMany({ writing_system_id: { $in: systemIds } });
  }
  await Promise.all([
    base44.entities.ConlangFont.deleteMany({ language_id: languageId }),
    base44.entities.Lexeme.deleteMany({ language_id: languageId }),
    base44.entities.Affix.deleteMany({ language_id: languageId }),
    base44.entities.WritingSystem.deleteMany({ language_id: languageId }),
  ]);
  await base44.entities.Language.delete(languageId);
}