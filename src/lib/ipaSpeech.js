// Approximate IPA → English-style respelling so the browser voice can say it.
const MAP = [
  ['aɪ', 'eye'], ['aʊ', 'ow'], ['eɪ', 'ay'], ['oʊ', 'oh'], ['ɔɪ', 'oy'],
  ['tʃ', 'ch'], ['dʒ', 'j'], ['ts', 'ts'], ['dz', 'dz'],
  ['ʃ', 'sh'], ['ʒ', 'zh'], ['θ', 'th'], ['ð', 'th'], ['ŋ', 'ng'], ['ɲ', 'ny'], ['ʎ', 'ly'],
  ['x', 'kh'], ['χ', 'kh'], ['ɣ', 'gh'], ['ʁ', 'r'], ['ɾ', 'r'], ['ɹ', 'r'], ['ʀ', 'r'],
  ['j', 'y'], ['ʔ', ''], ['ç', 'hy'], ['β', 'v'], ['ɸ', 'f'], ['c', 'ky'], ['ɟ', 'gy'],
  ['q', 'k'], ['ɢ', 'g'], ['ħ', 'h'], ['ʕ', 'ah'], ['ɡ', 'g'],
  ['i', 'ee'], ['ɪ', 'ih'], ['e', 'ay'], ['ɛ', 'eh'], ['æ', 'a'], ['a', 'ah'], ['ɑ', 'ah'],
  ['ɒ', 'o'], ['ɔ', 'aw'], ['o', 'oh'], ['ʊ', 'uu'], ['u', 'oo'], ['ʌ', 'uh'], ['ə', 'uh'],
  ['ɚ', 'er'], ['ɝ', 'er'], ['y', 'ew'], ['ø', 'eu'], ['œ', 'eu'], ['ɨ', 'ih'], ['ɯ', 'oo'],
];

export function ipaToSpeakable(ipa) {
  const clean = (ipa || '').normalize('NFD').replace(/[\u0300-\u036f/[\]ˈˌː.ʰʷʲ]/g, '').trim();
  let out = '';
  for (let i = 0; i < clean.length;) {
    const hit = MAP.find(([k]) => clean.startsWith(k, i));
    if (hit) { out += hit[1]; i += hit[0].length; } else { out += clean[i]; i += 1; }
  }
  // A lone consonant needs a vowel for the voice to sound it out
  if (out && !/[aeiouy]/i.test(out)) out += 'uh';
  return out;
}

export function speakIpa(ipa) {
  const text = ipaToSpeakable(ipa);
  if (!text || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.8;
  window.speechSynthesis.speak(u);
}