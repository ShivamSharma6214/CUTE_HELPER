export function speakText(text: string, onEnd?: () => void) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.0;
  utterance.pitch = 1.1;
  utterance.volume = 1;
  if (onEnd) utterance.onend = onEnd;

  setTimeout(() => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      utterance.voice =
        voices.find(
          (voice) => voice.name === "Microsoft Zira - English (United States)",
        ) ?? voices[0];
      window.speechSynthesis.speak(utterance);
      return;
    }

    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        const v = window.speechSynthesis.getVoices();
        utterance.voice =
          v.find(
            (voice) =>
              voice.name === "Microsoft Zira - English (United States)",
          ) ?? v[0];
        window.speechSynthesis.speak(utterance);
      },
      { once: true },
    );
  }, 100);
}
