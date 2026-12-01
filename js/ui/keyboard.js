// 화면 건반. 손가락마다 따로 추적하고, 미끄러지면 이전 음을 끄고 새 음을 켠다.
import { whiteKeys, isBlack, solfege, letter, colorOf } from '../core/notes.js';
import { noteOn, noteOff } from '../input.js';
import { h, s } from './dom.js';

const FINGERS = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }; // 오른손 다섯 손가락 자리
// 손끝이 닿는 높이(건반 길이에 대한 비율). 검은 건반 아래, 이름표 위.
const TIP_Y = { 1: 0.7, 2: 0.64, 3: 0.62, 4: 0.64, 5: 0.69 };

export function createKeyboard(el, options = {}) {
  let o = {
    start: 60, whiteCount: 8, labels: true, colors: true, english: false,
    fingers: false, keyWidthPx: null, interactive: true, ...options,
  };
  const keys = new Map(); // 음 → 건반 요소
  const pointers = new Map(); // 손가락 → 누르고 있는 음(없으면 null)
  const blinkTimers = new Map();
  let handEl = null; // 건반 위 손 모양
  el.classList.add('kb');

  function keyEl(midi, kind) {
    const key = h('div', { class: `kb-key ${kind}`, 'data-midi': midi });
    if (kind === 'white') {
      if (o.fingers && FINGERS[midi]) key.append(h('div', { class: 'kb-finger' }, String(FINGERS[midi])));
      const label = h('div', { class: 'kb-label' },
        h('span', { class: 'kb-name' }, solfege(midi)),
        o.english ? h('span', { class: 'kb-eng' }, letter(midi)) : null,
      );
      if (o.colors) label.style.background = colorOf(midi);
      else label.classList.add('plain');
      key.append(label);
    }
    keys.set(midi, key);
    return key;
  }

  function build() {
    releaseAll();
    el.textContent = '';
    keys.clear();
    handEl = null;
    el.classList.toggle('no-labels', !o.labels);
    el.classList.toggle('guide-only', !o.interactive);
    const inner = h('div', { class: 'kb-inner' });
    if (o.keyWidthPx) inner.style.width = `${o.keyWidthPx * o.whiteCount}px`;
    const whites = whiteKeys(o.start, o.whiteCount);
    const w = 100 / o.whiteCount;
    whites.forEach((midi, i) => {
      const key = keyEl(midi, 'white');
      key.style.left = `${i * w}%`;
      key.style.width = `${w}%`;
      inner.append(key);
    });
    whites.forEach((midi, i) => {
      if (i < whites.length - 1 && isBlack(midi + 1)) {
        const key = keyEl(midi + 1, 'black');
        key.style.left = `${(i + 1) * w - w * 0.3}%`;
        key.style.width = `${w * 0.6}%`;
        inner.append(key);
      }
    });
    el.append(inner);
  }

  function keyAt(x, y) {
    const target = document.elementFromPoint(x, y);
    const key = target && target.closest ? target.closest('.kb-key') : null;
    return key && el.contains(key) ? Number(key.dataset.midi) : null;
  }

  function press(midi) {
    keys.get(midi)?.classList.add('down');
    noteOn(midi, 'touch');
  }

  function release(midi) {
    noteOff(midi, 'touch');
    if (![...pointers.values()].includes(midi)) keys.get(midi)?.classList.remove('down');
  }

  function releaseAll() {
    const heldNow = [...pointers.values()].filter((m) => m != null);
    pointers.clear();
    for (const midi of heldNow) release(midi);
  }

  function onDown(e) {
    if (!o.interactive) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* 일부 기기에서 실패해도 동작한다 */ }
    const midi = keyAt(e.clientX, e.clientY);
    pointers.set(e.pointerId, midi);
    if (midi != null) press(midi);
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const midi = keyAt(e.clientX, e.clientY);
    if (midi === prev) return;
    pointers.set(e.pointerId, midi);
    if (prev != null) release(prev);
    if (midi != null) press(midi);
  }

  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (prev != null) release(prev);
  }

  const noMenu = (e) => e.preventDefault();
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('lostpointercapture', onUp);
  el.addEventListener('contextmenu', noMenu);
  window.addEventListener('blur', releaseAll);

  build();

  return {
    get options() { return o; },
    has: (midi) => keys.has(midi),
    setOptions(next) { o = { ...o, ...next }; build(); },
    setRange(start, whiteCount = o.whiteCount) { o = { ...o, start, whiteCount }; build(); },
    highlight(midis, cls = 'hint') {
      for (const midi of [].concat(midis)) keys.get(midi)?.classList.add(cls);
    },
    clearHighlight(cls) {
      const list = cls ? [cls] : ['hint', 'good', 'target'];
      for (const key of keys.values()) key.classList.remove(...list);
    },
    // 정답 건반을 부드럽게 깜빡인다.
    blink(midi, ms = 1500) {
      const key = keys.get(midi);
      if (!key) return;
      clearTimeout(blinkTimers.get(midi));
      key.classList.remove('blink');
      void key.offsetWidth; // 애니메이션 다시 시작
      key.classList.add('blink');
      blinkTimers.set(midi, setTimeout(() => key.classList.remove('blink'), ms));
    },
    // 건반 위에 손 모양을 올려 보여 준다. placement: { 손가락 번호: 건반 }, active: 지금 쓸 손가락(또는 'all').
    // 손가락 하나가 자기 건반 위에 놓이고, 터치는 그대로 건반에 전달된다.
    showHand(placement, active) {
      handEl?.remove();
      handEl = null;
      const inner = el.firstElementChild;
      if (!placement || !inner) return;
      const H = inner.clientHeight;
      const whiteW = inner.clientWidth / o.whiteCount;
      const wd = whiteW * 0.34; // 손가락 굵기: 검은 건반 사이 흰 부분에 들어가는 폭
      const pts = [];
      for (let f = 1; f <= 5; f++) {
        const key = keys.get(placement[f]);
        if (!key) continue; // 화면 밖 건반에 놓이는 손가락은 그리지 않는다
        const black = key.classList.contains('black');
        const w = black ? Math.min(wd, key.offsetWidth * 0.8) : wd;
        // 손끝이 이름표를 가리지 않게 이름표 위에서 멈춘다.
        const label = key.querySelector('.kb-label');
        const limit = label ? label.offsetTop - w / 2 - 8 : H;
        const y = Math.min(H * (black ? 0.4 : TIP_Y[f]), limit);
        pts.push({ f, midi: placement[f], x: key.offsetLeft + key.offsetWidth / 2, y, w });
      }
      if (!pts.length) return;
      const body = pts.some((p) => p.f > 1) ? pts.filter((p) => p.f > 1) : pts;
      const left = Math.min(...body.map((p) => p.x)) - wd * 0.8;
      const right = Math.max(...body.map((p) => p.x)) + wd * 0.8;
      const palmTop = -H * 0.015; // 위쪽 악보나 안내를 가리지 않게 건반 안쪽에 둔다
      const palmBottom = H * 0.12;
      const svg = s('svg', { class: 'kb-hand', width: inner.clientWidth, height: H });
      for (const p of pts) {
        const on = active === 'all' || active === p.f;
        const thumbAside = p.f === 1 && body !== pts; // 엄지는 손바닥 옆에서 비스듬히 나온다
        const line = { x1: thumbAside ? left + wd * 0.4 : p.x, y1: palmBottom - H * 0.03, x2: p.x, y2: p.y };
        const g = s('g', { class: `kh-finger${on ? ' on' : ''}`, 'data-finger': p.f, 'data-midi': p.midi });
        g.append(
          s('line', { ...line, class: 'kh-edge', 'stroke-width': p.w + 6 }),
          s('line', { ...line, class: 'kh-skin', 'stroke-width': p.w }),
        );
        if (on && active !== 'all') g.append(s('circle', { cx: p.x, cy: p.y, r: p.w * 0.78, class: 'kh-ring' }));
        const t = s('text', { x: p.x, y: p.y, class: 'kh-num', 'font-size': p.w * 0.66 });
        t.textContent = String(p.f);
        g.append(t);
        svg.append(g);
      }
      svg.append(s('rect', { x: left, y: palmTop, width: right - left, height: palmBottom - palmTop, rx: wd * 0.7, class: 'kh-palm' }));
      inner.append(svg);
      handEl = svg;
    },
    // 듣기 때 건반이 눌리는 모습만 보여 준다(소리는 내지 않는다).
    flash(midi, ms = 300) {
      const key = keys.get(midi);
      if (!key) return;
      key.classList.add('down');
      setTimeout(() => { if (![...pointers.values()].includes(midi)) key.classList.remove('down'); }, ms);
    },
    destroy() {
      releaseAll();
      for (const id of blinkTimers.values()) clearTimeout(id);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('lostpointercapture', onUp);
      el.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('blur', releaseAll);
    },
  };
}
