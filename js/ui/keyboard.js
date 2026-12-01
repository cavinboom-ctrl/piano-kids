// 화면 건반. 손가락마다 따로 추적하고, 미끄러지면 이전 음을 끄고 새 음을 켠다.
import { whiteKeys, isBlack, solfege, letter, colorOf } from '../core/notes.js';
import { noteOn, noteOff } from '../input.js';
import { h } from './dom.js';

const FINGERS = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }; // 오른손 다섯 손가락 자리

export function createKeyboard(el, options = {}) {
  let o = {
    start: 60, whiteCount: 8, labels: true, colors: true, english: false,
    fingers: false, keyWidthPx: null, interactive: true, ...options,
  };
  const keys = new Map(); // 음 → 건반 요소
  const pointers = new Map(); // 손가락 → 누르고 있는 음(없으면 null)
  const blinkTimers = new Map();
  let nowBadge = null; // 지금 쓸 손가락 번호표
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
    nowBadge = null;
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
    // 이 건반을 누를 손가락 번호를 크게 보여 준다. n이 없으면 지운다.
    showFinger(midi, n) {
      nowBadge?.parentElement?.classList.remove('has-now');
      nowBadge?.remove();
      nowBadge = null;
      const key = keys.get(midi);
      if (!key || !n) return;
      nowBadge = h('div', { class: 'kb-finger now' }, String(n));
      key.classList.add('has-now');
      key.prepend(nowBadge);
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
