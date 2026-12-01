// 음 계산. 화면이나 소리와 무관한 순수 함수만 둔다.

export const MIDDLE_C = 60;
export const PIANO_LOW = 21; // A0
export const PIANO_HIGH = 108; // C8

const BLACK = [false, true, false, true, false, false, true, false, true, false, true, false];
const SOLFEGE = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'];
const LETTER = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAME = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// 반음 → 온음계 칸(도=0 … 시=6). 검은 건반은 아래 흰 건반과 같다.
const DIATONIC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#29b6f6', '#3949ab', '#8e24aa'];

const pc = (midi) => ((midi % 12) + 12) % 12;
const octave = (midi) => Math.floor(midi / 12) - 1;

export const isBlack = (midi) => BLACK[pc(midi)];
export const solfege = (midi) => SOLFEGE[pc(midi)];
export const letter = (midi) => LETTER[pc(midi)];
export const noteName = (midi) => FLAT_NAME[pc(midi)] + octave(midi);
export const colorOf = (midi) => COLORS[DIATONIC[pc(midi)]];

// 높은음자리표 첫째 줄(E4)을 0으로 한 칸 수.
export function staffStep(midi) {
  return octave(midi) * 7 + DIATONIC[pc(midi)] - (4 * 7 + 2);
}

// staffStep의 반대: 칸 수 → 흰 건반 음.
export function midiFromStaffStep(step) {
  const abs = step + 4 * 7 + 2;
  const oct = Math.floor(abs / 7);
  const deg = abs - oct * 7;
  return (oct + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][deg];
}

export function whiteKeys(startMidi, count) {
  const out = [];
  for (let m = startMidi; out.length < count; m++) {
    if (!isBlack(m)) out.push(m);
  }
  return out;
}

// 음원은 21부터 3 간격으로 있다. 가장 가까운 음원과 재생 속도를 돌려준다.
export function sampleFor(midi) {
  const clamped = Math.min(PIANO_HIGH, Math.max(PIANO_LOW, midi));
  const sample = PIANO_LOW + Math.round((clamped - PIANO_LOW) / 3) * 3;
  return { sample, rate: Math.pow(2, (midi - sample) / 12) };
}

export function sampleMidis() {
  const out = [];
  for (let m = PIANO_LOW; m <= PIANO_HIGH; m += 3) out.push(m);
  return out;
}
