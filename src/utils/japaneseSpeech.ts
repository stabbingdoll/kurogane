/**
 * Zero-cost Native Japanese Web Speech API (ja-JP) pronunciation utility.
 * Provides auditory-visual dual coding on post-card reveals, Study-First mini-lessons,
 * and Codex dossiers without external network dependencies.
 */

export function isJapaneseSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function speakJapanese(text: string, rate: number = 0.92): boolean {
  if (!text || !isJapaneseSpeechSupported()) return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.65, Math.min(1.25, rate));
    utter.pitch = 1.0;

    const voices = synth.getVoices();
    const jpVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ja') && /google|kyoko|haruka|nanami|ayumi|o-ren/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jpVoice) {
      utter.voice = jpVoice;
    }

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}
