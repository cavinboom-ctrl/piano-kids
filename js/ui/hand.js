// 오른손 그림. 지금 쓸 손가락을 색으로 알려 준다.
import { s, h } from './dom.js';
import { FINGER_NAMES } from '../core/fingering.js';

// 손등을 위에서 본 오른손: 엄지가 왼쪽.
const SHAPES = [
  { from: [66, 132], to: [24, 96] },
  { from: [72, 100], to: [62, 34] },
  { from: [94, 96], to: [94, 20] },
  { from: [116, 100], to: [126, 32] },
  { from: [136, 110], to: [156, 58] },
];

export function createHand(el) {
  el.classList.add('hand');
  const svg = s('svg', { viewBox: '0 0 180 180' });
  svg.append(s('rect', { x: 52, y: 88, width: 100, height: 82, rx: 34, class: 'hand-palm' }));
  const fingers = SHAPES.map((f, i) => {
    const g = s('g', { class: 'hand-finger', 'data-finger': i + 1 });
    const line = { x1: f.from[0], y1: f.from[1], x2: f.to[0], y2: f.to[1] };
    g.append(s('line', { ...line, class: 'hand-edge' }), s('line', { ...line, class: 'hand-skin' }));
    const t = s('text', { x: f.to[0], y: f.to[1] + 6, class: 'hand-num' });
    t.textContent = String(i + 1);
    g.append(t);
    svg.append(g);
    return g;
  });
  // 손바닥을 손가락 뿌리 위에 한 번 더 그려 이음매를 가린다.
  svg.append(s('rect', { x: 55, y: 92, width: 94, height: 75, rx: 31, class: 'hand-palm-top' }));
  const caption = h('div', { class: 'hand-caption' }, '오른손');
  el.append(svg, caption);

  return {
    // n: 1~5, 없으면 강조를 끈다. 'all'이면 모두 강조한다.
    show(n) {
      fingers.forEach((g, i) => g.classList.toggle('on', n === 'all' || n === i + 1));
      el.dataset.finger = typeof n === 'number' ? n : '';
      caption.textContent = typeof n === 'number' ? `${n}번 · ${FINGER_NAMES[n - 1]}` : '오른손';
    },
  };
}
