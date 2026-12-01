// 음성 안내. 기기에 읽기 기능이 없으면 아무 일도 하지 않는다.

export function say(text, enabled = true) {
  if (!enabled) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return;
    synth.cancel();
    const u = new window.SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    u.rate = 0.9;
    synth.speak(u);
  } catch { /* 글과 그림만으로 진행 */ }
}

export function hush() {
  try { window.speechSynthesis?.cancel(); } catch { /* 무시 */ }
}
