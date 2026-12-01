// 오선보(SVG). 높은음자리표 한 줄, 단선율만 그린다.
import { staffStep, solfege, colorOf } from '../core/notes.js';
import { s } from './dom.js';

const H = 200; // 그림 높이(단위)
const Y0 = 130; // 첫째 줄(E4)의 y
const STEP = 10; // 칸 하나의 높이
const INK = '#263238';
const yOf = (step) => Y0 - step * STEP;

function clef() {
  // 높은음자리표: 둘째 줄(솔)을 감싸는 모양
  return s('path', {
    class: 'staff-clef',
    d: 'M 30 172 C 21 174, 19 163, 27 161 M 30 172 C 38 170, 39 160, 37 150 L 31 46 C 28 26, 42 20, 43 38 C 44 58, 13 78, 13 104 C 13 128, 36 134, 44 121 C 51 108, 41 93, 30 97 C 21 100, 21 114, 30 117',
  });
}

function noteGroup(note, index, x, slotStart, slotWidth, opts) {
  const step = staffStep(note.midi);
  const y = yOf(step);
  const color = opts.colors ? colorOf(note.midi) : INK;
  const hollow = note.beats >= 2;
  const g = s('g', { class: 'staff-note', 'data-index': index, 'data-midi': note.midi });
  g.append(s('rect', { x: slotStart, y: 0, width: slotWidth, height: H, fill: 'transparent' }));
  g.append(s('circle', { class: 'staff-halo', cx: x, cy: y, r: 24 }));
  // 덧줄
  for (let st = -2; st >= step; st -= 2) g.append(s('line', { x1: x - 19, x2: x + 19, y1: yOf(st), y2: yOf(st), class: 'staff-line' }));
  for (let st = 10; st <= step; st += 2) g.append(s('line', { x1: x - 19, x2: x + 19, y1: yOf(st), y2: yOf(st), class: 'staff-line' }));
  g.append(s('ellipse', {
    cx: x, cy: y, rx: 11.5, ry: 8, transform: `rotate(-20 ${x} ${y})`,
    fill: hollow ? '#fff' : color, stroke: color, 'stroke-width': hollow ? 3.2 : 1,
  }));
  if (note.beats < 4) {
    const up = step < 4;
    const sx = up ? x + 10.6 : x - 10.6;
    const end = up ? y - 58 : y + 58;
    g.append(s('line', { x1: sx, x2: sx, y1: up ? y - 3 : y + 3, y2: end, stroke: color, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    if (note.beats === 0.5) {
      const d = up ? `M ${sx} ${end} c 3 16, 20 18, 13 38` : `M ${sx} ${end} c 3 -16, 20 -18, 13 -38`;
      g.append(s('path', { d, stroke: color, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }));
    }
  }
  if (note.beats === 1.5 || note.beats === 3) {
    g.append(s('circle', { cx: x + 20, cy: step % 2 === 0 ? y - 5 : y, r: 3.2, fill: color }));
  }
  if (opts.fingers && opts.fingers[index]) {
    const f = s('text', { x, y: 26, class: 'staff-finger' });
    f.textContent = String(opts.fingers[index]);
    g.append(f);
  }
  if (opts.labels) {
    const t = s('text', { x, y: 192, class: 'staff-label', fill: opts.colors ? color : INK });
    t.textContent = solfege(note.midi);
    g.append(t);
  }
  return g;
}

export function createStaff(el) {
  el.classList.add('staff');
  const svg = s('svg', { class: 'staff-svg' });
  el.append(svg);
  let groups = [];
  let xs = [];
  let tapFn = null;

  function onClick(e) {
    const g = e.target.closest ? e.target.closest('.staff-note') : null;
    if (g && tapFn) tapFn(Number(g.dataset.index));
  }
  svg.addEventListener('click', onClick);

  // notes: {midi, beats}[] 또는 음 번호 배열
  function setNotes(list, options = {}) {
    const opts = { labels: false, colors: false, meter: 0, wide: false, fingers: null, ...options };
    const notes = list.map((n) => (typeof n === 'number' ? { midi: n, beats: 1 } : n));
    svg.textContent = '';
    groups = [];
    xs = [];
    const lines = s('g');
    const marks = s('g');
    let x = 78;
    let pos = 0;
    notes.forEach((note, i) => {
      if (opts.meter && i > 0 && Math.abs(pos % opts.meter) < 1e-9) {
        marks.append(s('line', { x1: x, x2: x, y1: yOf(8), y2: yOf(0), class: 'staff-line' }));
        x += 8;
      }
      const width = opts.wide ? 96 : 36 + 16 * note.beats;
      const cx = x + (opts.wide ? 48 : 22);
      const g = noteGroup(note, i, cx, x, width, opts);
      groups.push(g);
      xs.push(cx);
      marks.append(g);
      x += width;
      pos += note.beats;
    });
    const total = Math.max(x + 14, 430);
    if (opts.meter && notes.length) {
      marks.append(s('line', { x1: total - 12, x2: total - 12, y1: yOf(8), y2: yOf(0), class: 'staff-line' }));
      marks.append(s('line', { x1: total - 7, x2: total - 7, y1: yOf(8), y2: yOf(0), class: 'staff-line', 'stroke-width': 4 }));
    }
    for (let st = 0; st <= 8; st += 2) {
      lines.append(s('line', { x1: 6, x2: total - 6, y1: yOf(st), y2: yOf(st), class: 'staff-line' }));
    }
    svg.setAttribute('viewBox', `0 0 ${total} ${H}`);
    svg.style.aspectRatio = `${total} / ${H}`;
    svg.append(lines, clef(), marks);
    el.scrollLeft = 0;
  }

  return {
    setNotes,
    get count() { return groups.length; },
    // 지금 칠 음표를 강조하고 지난 음표는 흐리게 한다.
    setCurrent(index) {
      groups.forEach((g, i) => {
        g.classList.toggle('done', i < index);
        g.classList.toggle('current', i === index);
      });
      if (index >= 0 && index < xs.length) {
        const scale = svg.clientHeight / H || 1;
        const left = xs[index] * scale - el.clientWidth * 0.35;
        try { el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); } catch { el.scrollLeft = Math.max(0, left); }
      }
    },
    mark(index, cls, ms = 900) {
      const g = groups[index];
      if (!g) return;
      g.classList.add(cls);
      if (ms) setTimeout(() => g.classList.remove(cls), ms);
    },
    onNoteTap(fn) { tapFn = fn; },
    destroy() { svg.removeEventListener('click', onClick); },
  };
}
