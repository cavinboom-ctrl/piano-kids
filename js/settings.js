// 부모용 설정.

export const SETTINGS_KEY = 'piano-kids-settings-v1';
export const TABLET_WIDTH_MM = 237; // 갤럭시탭 A9+ 화면 가로
export const WHITE_KEY_MM = 23.5; // 실제 피아노 흰 건반 폭

const defaults = () => ({
  mode: 'tablet', // 'tablet' | 'real'
  english: false,
  voice: true,
  mute: false, // 실제 피아노 모드에서 화면 건반 소리 끄기
  pxPerMm: null, // null이면 화면 폭에서 계산
  unlockAll: false,
  fingers: true, // 손가락 안내 보기
  realSize: false, // 태블릿 모드에서도 건반을 실제 크기로
});

export function loadSettings(storage) {
  const s = defaults();
  try {
    const data = JSON.parse(storage.getItem(SETTINGS_KEY) || 'null');
    if (data && typeof data === 'object') {
      if (data.mode === 'real' || data.mode === 'tablet') s.mode = data.mode;
      for (const k of ['english', 'voice', 'mute', 'unlockAll', 'fingers', 'realSize']) {
        if (typeof data[k] === 'boolean') s[k] = data[k];
      }
      if (Number.isFinite(data.pxPerMm) && data.pxPerMm > 1 && data.pxPerMm < 30) s.pxPerMm = data.pxPerMm;
    }
  } catch { /* 초기값 사용 */ }
  return s;
}

export function saveSettings(storage, s) {
  try { storage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* 무시 */ }
}

export const pxPerMm = (s) => s.pxPerMm || Math.max(window.innerWidth, window.innerHeight) / TABLET_WIDTH_MM;
