// 88건반 미니 지도. 지금 보는 구간과 가운데 도의 위치를 보여 준다.
import { whiteKeys, isBlack, PIANO_LOW, MIDDLE_C } from '../core/notes.js';
import { s } from './dom.js';

const WHITES = whiteKeys(PIANO_LOW, 52);
const W = 10; // 흰 건반 하나의 폭(그림 단위)

export function createMinimap(el, { onPick } = {}) {
  el.classList.add('minimap');
  const svg = s('svg', { viewBox: `0 0 ${52 * W} 34`, preserveAspectRatio: 'none' });
  WHITES.forEach((midi, i) => {
    svg.append(s('rect', { x: i * W, y: 0, width: W - 0.6, height: 34, class: 'mm-white' }));
    if (i < 51 && isBlack(midi + 1)) {
      svg.append(s('rect', { x: (i + 1) * W - 3, y: 0, width: 6, height: 20, class: 'mm-black' }));
    }
  });
  const windowRect = s('rect', { y: 0.5, height: 33, class: 'mm-window', rx: 2 });
  const middle = s('circle', { cx: WHITES.indexOf(MIDDLE_C) * W + W / 2, cy: 28, r: 3, class: 'mm-middle' });
  svg.append(windowRect, middle);
  el.append(svg);

  function onClick(e) {
    if (!onPick) return;
    const box = svg.getBoundingClientRect();
    const index = Math.floor(((e.clientX - box.left) / box.width) * 52);
    const midi = WHITES[Math.min(51, Math.max(0, index))];
    onPick(Math.floor(midi / 12) * 12); // 그 옥타브의 도
  }
  svg.addEventListener('click', onClick);

  return {
    setWindow(startMidi, whiteCount) {
      const i = Math.max(0, WHITES.indexOf(startMidi));
      windowRect.setAttribute('x', i * W);
      windowRect.setAttribute('width', Math.min(whiteCount, 52 - i) * W);
    },
    destroy() { svg.removeEventListener('click', onClick); },
  };
}
