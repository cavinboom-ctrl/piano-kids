// 음 신호 버스. 화면 터치든 나중에 붙일 전자 건반이든 여기로 "음이 눌렸다"를 보낸다.

const listeners = new Set();
const held = new Map(); // 음 → 누르고 있는 손가락 수

function emit(event) {
  for (const fn of [...listeners]) {
    try { fn(event); } catch (err) { console.error(err); }
  }
}

export function noteOn(midi, source = 'touch') {
  held.set(midi, (held.get(midi) || 0) + 1);
  emit({ type: 'on', midi, source });
}

export function noteOff(midi, source = 'touch') {
  const count = held.get(midi) || 0;
  if (count <= 1) {
    if (count === 1) held.delete(midi);
    emit({ type: 'off', midi, source });
  } else {
    held.set(midi, count - 1);
  }
}

export function onNote(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function allOff() {
  for (const midi of [...held.keys()]) {
    held.delete(midi);
    emit({ type: 'off', midi, source: 'system' });
  }
}

export const heldNotes = () => [...held.keys()];
