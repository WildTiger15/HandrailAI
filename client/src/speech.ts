/**
 * Text-to-speech narration (build step: simultaneous text + spoken output).
 * Narrates by default for every user — no screen reader required to use or
 * test the product. When a screen reader is self-reported as active, the
 * caller should skip calling speak() and rely on the ARIA live region
 * instead, so the two voices don't talk over each other.
 *
 * There's no reliable way for a web page to detect whether a screen reader
 * is actually running — the browser doesn't expose that. So "is a screen
 * reader active" here is a plain yes/no the user tells us once, not
 * something guessed. Defaulting to "no" means TTS narrates out of the box.
 */

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;

  // Cancel whatever's currently being said rather than queueing — status
  // updates supersede each other, they shouldn't stack up and read out of
  // order relative to what's actually happening now.
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}
