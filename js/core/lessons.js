// 배우기 단계와 맞히기 단계 정의. 글은 한 문장으로.

const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, B = 71, C5 = 72;
const OCTAVE = [C, D, E, F, G, A, B, C5];

// show: 빛나게 보여 줄 건반, task: 아이가 차례로 눌러야 하는 건반
export const KEY_LESSONS = [
  { title: '검은 건반 찾기', say: '검은 건반은 두 개, 세 개씩 모여 있어요. 두 개짜리를 눌러 보세요.', show: [61, 63], task: [61, 63], start: 60 },
  { title: '세 개짜리 검은 건반', say: '이번에는 세 개짜리 검은 건반을 눌러 보세요.', show: [66, 68, 70], task: [66, 68, 70], start: 60 },
  { title: '도 찾기', say: '검은 건반 두 개의 바로 왼쪽이 도예요. 도를 눌러 보세요.', show: [C], task: [C], start: 60 },
  { title: '도 레 미', say: '도 다음은 레, 그 다음은 미예요. 차례로 눌러 보세요.', show: [C, D, E], task: [C, D, E], start: 60 },
  { title: '파 찾기', say: '검은 건반 세 개의 바로 왼쪽이 파예요. 파를 눌러 보세요.', show: [F], task: [F], start: 60 },
  { title: '파 솔 라 시', say: '파, 솔, 라, 시를 차례로 눌러 보세요.', show: [F, G, A, B], task: [F, G, A, B], start: 60 },
  { title: '도레미파솔라시도', say: '도부터 높은 도까지 차례로 올라가 보세요.', show: OCTAVE, task: OCTAVE, start: 60 },
  { title: '거꾸로 내려오기', say: '이번에는 높은 도부터 거꾸로 내려와 보세요.', show: OCTAVE, task: [...OCTAVE].reverse(), start: 60 },
  { title: '다른 자리의 도', say: '도는 여러 개 있어요. 검은 건반 두 개 왼쪽의 도를 모두 눌러 보세요.', show: [48, 60, 72], task: [48, 60, 72], start: 48, whiteCount: 15 },
];

// modes: 'name-to-key'(이름을 듣고 건반 누르기), 'key-to-name'(빛나는 건반의 이름 고르기)
export const KEY_QUIZ_LEVELS = [
  { title: '도 레 미', pool: [C, D, E], labels: true, start: 60, modes: ['name-to-key', 'key-to-name'] },
  { title: '파 솔 라 시 도', pool: [F, G, A, B, C5], labels: true, start: 60, modes: ['name-to-key', 'key-to-name'] },
  { title: '한 옥타브', pool: OCTAVE, labels: true, start: 60, modes: ['name-to-key', 'key-to-name'] },
  { title: '이름 없이', pool: OCTAVE, labels: false, start: 60, modes: ['name-to-key', 'key-to-name'] },
  { title: '다른 자리에서', pool: [48, 50, 52, 53, 55, 57, 59], labels: false, start: 48, modes: ['name-to-key', 'key-to-name'] },
];

// show: 오선보에 보여 줄 음표, task: 건반으로 눌러 볼 음
export const STAFF_LESSONS = [
  { title: '다섯 줄', say: '악보에는 줄이 다섯 개 있어요. 음표는 줄 위나 줄 사이에 앉아요.', show: [], task: [] },
  { title: '높은음자리표', say: '맨 앞의 꼬불꼬불한 그림은 높은음자리표예요. 오른손으로 치는 악보예요.', show: [], task: [] },
  { title: '가운데 도', say: '도는 다섯 줄 아래에 작은 줄을 하나 긋고 앉아요. 도를 눌러 보세요.', show: [C], task: [C] },
  { title: '도 레 미', say: '위로 한 칸씩 올라가면 레, 미예요. 차례로 눌러 보세요.', show: [C, D, E], task: [C, D, E] },
  { title: '파 솔', say: '미 위의 칸이 파, 둘째 줄이 솔이에요. 눌러 보세요.', show: [F, G], task: [F, G] },
  { title: '라 시 도', say: '계속 올라가면 라, 시, 높은 도예요. 눌러 보세요.', show: [A, B, C5], task: [A, B, C5] },
  { title: '줄에 앉은 음', say: '줄에 꿰인 음은 아래부터 미, 솔, 시예요. 눌러 보세요.', show: [E, G, B], task: [E, G, B] },
  { title: '칸에 앉은 음', say: '줄 사이 칸에 앉은 음은 아래부터 파, 라, 도예요. 눌러 보세요.', show: [F, A, C5], task: [F, A, C5] },
  { title: '음표의 길이', say: '까만 음표는 한 박, 하얀 음표는 두 박, 기둥 없는 음표는 네 박 동안 눌러요.', show: [{ midi: G, beats: 1 }, { midi: G, beats: 2 }, { midi: G, beats: 4 }], task: [] },
];

// modes: 'note-to-key'(음표를 보고 건반), 'key-to-staff'(빛나는 건반을 오선보에서 찾기), 'note-to-name'(음표의 이름 고르기)
export const STAFF_QUIZ_LEVELS = [
  { title: '도 레 미', pool: [C, D, E], labels: true, colors: true, modes: ['note-to-key', 'note-to-name'] },
  { title: '파 솔', pool: [C, D, E, F, G], labels: true, colors: true, modes: ['note-to-key', 'note-to-name'] },
  { title: '라 시 도', pool: [G, A, B, C5], labels: true, colors: true, modes: ['note-to-key', 'note-to-name'] },
  { title: '한 옥타브', pool: OCTAVE, labels: false, colors: true, modes: ['note-to-key', 'key-to-staff', 'note-to-name'] },
  { title: '검은 음표만', pool: OCTAVE, labels: false, colors: false, modes: ['note-to-key', 'key-to-staff', 'note-to-name'] },
];
