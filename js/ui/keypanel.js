// 건반 묶음: 미니 지도 + 옥타브 이동 + 건반. 태블릿 모드와 실제 피아노 모드의 차이를 여기서 처리한다.
import { createKeyboard } from './keyboard.js';
import { createMinimap } from './minimap.js';
import { h } from './dom.js';
import { pxPerMm, WHITE_KEY_MM } from '../settings.js';

const LOWEST = 24; // C1
const HIGHEST = 96; // C7

export function createKeyPanel(parent, ctx, options = {}) {
  const o = {
    start: 60, whiteCount: 8, labels: true, colors: true,
    shiftable: false, minimap: false, interactive: true, fitWidth: false, ...options,
  };
  const real = (ctx.settings.mode === 'real' || ctx.settings.realSize) && !o.fitWidth;
  const mapEl = h('div', {});
  const kbEl = h('div', {});
  const left = h('button', { class: 'btn round', 'aria-label': '낮은 쪽으로', onclick: () => shift(-12) }, '◀');
  const right = h('button', { class: 'btn round', 'aria-label': '높은 쪽으로', onclick: () => shift(12) }, '▶');
  const top = h('div', { class: 'kp-top' }, o.shiftable ? left : null, mapEl, o.shiftable ? right : null);
  const panel = h('div', { class: `keypanel${real ? ' real' : ''}` }, (o.minimap || o.shiftable || real) ? top : null, kbEl);
  parent.append(panel);

  let start = o.start;
  let whiteCount = o.whiteCount;
  let keyWidthPx = null;
  if (real) {
    keyWidthPx = WHITE_KEY_MM * pxPerMm(ctx.settings);
    const available = kbEl.clientWidth || window.innerWidth; // 좌우 여백을 뺀 폭
    whiteCount = Math.max(o.whiteCount, Math.floor(available / keyWidthPx));
    if (whiteCount * keyWidthPx > available) { whiteCount = o.whiteCount; keyWidthPx = Math.min(keyWidthPx, available / whiteCount); }
  }

  const minimap = (o.minimap || o.shiftable || real)
    ? createMinimap(mapEl, { onPick: o.shiftable ? (c) => setStart(c) : null })
    : null;
  const keyboard = createKeyboard(kbEl, {
    start, whiteCount, keyWidthPx,
    labels: o.labels, colors: o.colors,
    english: ctx.settings.english, fingers: false, // 손가락은 건반 위 손 모양으로 보여 준다
    interactive: o.interactive,
  });
  minimap?.setWindow(start, whiteCount);

  function setStart(next, count = whiteCount) {
    start = Math.min(HIGHEST - 12, Math.max(LOWEST, next));
    whiteCount = count;
    keyboard.setRange(start, whiteCount);
    minimap?.setWindow(start, whiteCount);
    o.onRange?.(start, whiteCount);
  }
  function shift(by) { setStart(start + by); }

  return {
    keyboard, panel, real,
    get start() { return start; },
    get whiteCount() { return whiteCount; },
    setStart,
    destroy() { keyboard.destroy(); minimap?.destroy(); },
  };
}
