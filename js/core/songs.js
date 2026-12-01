// 곡 데이터. 저작권이 끝난 멜로디만, 가사 없이, C4~C5 흰 건반 안에서.
// 형식: c d e f g a b = C4~B4, C = C5. 뒤의 숫자는 박(생략하면 1). | 는 보기 좋으라고 넣는 구분.

const PITCH = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72 };
export const ALLOWED_BEATS = [0.5, 1, 1.5, 2, 3, 4];

export function parseSong(text) {
  return text
    .split(/\s+/)
    .filter((t) => t && t !== '|')
    .map((token) => {
      const m = /^([cdefgabC])(\d*\.?\d+)?$/.exec(token);
      if (!m) throw new Error(`알 수 없는 음표: ${token}`);
      const beats = m[2] === undefined ? 1 : Number(m[2]);
      if (!ALLOWED_BEATS.includes(beats)) throw new Error(`쓸 수 없는 박: ${token}`);
      return { midi: PITCH[m[1]], beats };
    });
}

const RAW = [
  {
    id: 'hot-cross-buns', title: '따끈따끈 빵', meter: 4, level: 1,
    text: 'e d c2 | e d c2 | c.5 c.5 c.5 c.5 d.5 d.5 d.5 d.5 | e d c2',
  },
  {
    id: 'airplane', title: '비행기', meter: 4, level: 1,
    text: 'e1.5 d.5 c d | e e e2 | d d d2 | e g g2 | e1.5 d.5 c d | e e e2 | d d e1.5 d.5 | c4',
  },
  {
    id: 'same', title: '똑같아요', meter: 4, level: 2,
    text: 'c e g c | e g a a | a g3 | f f f e | e e d d | d c3',
  },
  {
    id: 'twinkle', title: '작은 별', meter: 4, level: 2,
    text: 'c c g g | a a g2 | f f e e | d d c2 | g g f f | e e d2 | g g f f | e e d2 | c c g g | a a g2 | f f e e | d d c2',
  },
  {
    id: 'butterfly', title: '나비야', meter: 4, level: 2,
    text: 'g e e2 | f d d2 | c d e f | g g g2 | g e e e | f d d d | c e g g | e e e2 | d d d d | d e f2 | e e e e | e f g2 | g e e2 | f d d2 | c e g g | c c c2',
  },
  {
    id: 'three-bears', title: '곰 세 마리', meter: 4, level: 2,
    text: 'c c.5 c.5 c c | e g.5 g.5 e c | g.5 g.5 e g.5 g.5 e | c c c2 | g g e c | g g g2 | g g e c | g g g2 | g g e c | g.5 g.5 g.5 a.5 g2 | C g C g | e d c2',
  },
  {
    id: 'head-shoulders', title: '머리 어깨 무릎 발', meter: 4, level: 2,
    text: 'g1.5 a.5 g f | e f g2 | d e f2 | e f g2 | g1.5 a.5 g f | e f g2 | d2 g2 | e c2 c',
  },
  {
    id: 'fist', title: '주먹 쥐고 손을 펴서', meter: 4, level: 2,
    text: 'e e.5 d.5 c c | d d.5 f.5 e.5 d.5 c | g g.5 f.5 e e | d.5 c.5 d.5 e.5 c2',
  },
  {
    id: 'ode-to-joy', title: '환희의 송가', meter: 4, level: 2,
    text: 'e e f g | g f e d | c c d e | e1.5 d.5 d2 | e e f g | g f e d | c c d e | d1.5 c.5 c2',
  },
  {
    id: 'old-macdonald', title: '맥도날드 아저씨 농장', meter: 4, level: 3,
    text: 'f f f c | d d c2 | a a g g | f3 c | f f f c | d d c2 | a a g g | f4',
  },
  {
    id: 'baby-shark', title: '상어 가족', meter: 4, level: 3,
    text: 'g.5 a.5 C.5 C.5 C.5 C.5 C | g.5 a.5 C.5 C.5 C.5 C.5 C | g.5 a.5 C.5 C.5 C.5 C.5 C | C C b2',
  },
  {
    id: 'jingle-bells', title: '징글벨', meter: 4, level: 3,
    text: 'e e e2 | e e e2 | e g c1.5 d.5 | e4 | f f f1.5 f.5 | f e e e.5 e.5 | e d d e | d2 g2 | e e e2 | e e e2 | e g c1.5 d.5 | e4 | f f f1.5 f.5 | f e e e.5 e.5 | g g f d | c4',
  },
  {
    id: 'arirang', title: '아리랑', meter: 3, level: 3,
    text: 'c1.5 d.5 c.5 d.5 | f1.5 g.5 f.5 g.5 | a g.5 a.5 f.5 d.5 | c1.5 d.5 c.5 d.5 | f1.5 g.5 f.5 g.5 | a g.5 f.5 d.5 c.5 | d1.5 f.5 g.5 f.5 | f3',
  },
];

export const SONGS = RAW.map(({ text, ...rest }) => ({ ...rest, notes: parseSong(text) }));

export const songById = (id) => SONGS.find((s) => s.id === id);
