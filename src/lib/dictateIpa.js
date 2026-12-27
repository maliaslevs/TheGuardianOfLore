import { invokeLLM } from '@/lib/llm';
// Upload a recording, transcribe it, then turn what was heard into IPA.
export async function transcribeToIpa(base44, blob, word) {
  const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  const file = new File([blob], `pronunciation.${ext}`, { type: blob.type });
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 600 });
  const heard = await base44.integrations.Core.TranscribeAudio({ audio_url: signed_url });
  if (!String(heard || '').trim()) return '';
  const res = await invokeLLM({
    prompt: `A speaker pronounced a word from a constructed language${word ? ` (spelled "${word}")` : ''}. ` +
      `Speech recognition heard it as: "${heard}". ` +
      `Write the most likely broad IPA transcription of what was spoken, wrapped in slashes, with a primary stress mark (ˈ) if there is more than one syllable. ` +
      `Base it on the sounds heard, not on English spelling. Return only the IPA.`,
    response_json_schema: { type: 'object', properties: { ipa: { type: 'string' } } },
  });
  return (res.ipa || '').trim();
}