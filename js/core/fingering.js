// 오른손 손가락 번호. 1=엄지 … 5=새끼.
import { staffStep, midiFromStaffStep } from './notes.js';

export const FINGER_NAMES = ['엄지', '검지', '가운데', '약지', '새끼'];

// 멜로디에 손가락 번호를 붙인다. 초보용 규칙: 손을 한 자리에 두고 손가락 하나에 건반 하나,
// 다섯 건반을 벗어나면 손 전체를 옮긴다. 옮길 때는 뒤따르는 음들이 함께 들어오는 자리 가운데
// 지금 자리에서 가장 가까운 곳으로 간다.
export function fingerFor(notes) {
  const w = notes.map((n) => staffStep(typeof n === 'number' ? n : n.midi));
  const place = (i, prev) => {
    let lo = w[i];
    let hi = w[i];
    for (let j = i; j < w.length; j++) {
      const nlo = Math.min(lo, w[j]);
      const nhi = Math.max(hi, w[j]);
      if (nhi - nlo > 4) break;
      lo = nlo;
      hi = nhi;
    }
    // 엄지가 놓일 수 있는 자리는 hi-4 … lo
    if (prev === null) return lo;
    return Math.min(lo, Math.max(hi - 4, prev));
  };
  const out = [];
  let thumb = null; // 엄지가 놓인 흰 건반
  for (let i = 0; i < w.length; i++) {
    if (thumb === null || w[i] < thumb || w[i] > thumb + 4) thumb = place(i, thumb);
    out.push(w[i] - thumb + 1);
  }
  return out;
}

// 흰 건반 midi를 finger번 손가락으로 누를 때 다섯 손가락이 놓이는 건반. { 1: 엄지의 건반, … 5: 새끼의 건반 }
export function handPlacement(midi, finger) {
  const thumb = staffStep(midi) - finger + 1;
  const out = {};
  for (let f = 1; f <= 5; f++) out[f] = midiFromStaffStep(thumb + f - 1);
  return out;
}
