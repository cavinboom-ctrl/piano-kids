// 자유 연주.
import { h, createScope, frame } from '../ui/dom.js';
import { createKeyPanel } from '../ui/keypanel.js';
import { createStaff } from '../ui/staff.js';
import { onNote } from '../input.js';
import { isBlack } from '../core/notes.js';

const KEEP = 10; // 오선보에 남겨 둘 음 개수

export function mount(root, ctx) {
  const scope = createScope();
  const { body } = frame(root, ctx, { title: '자유 연주' });
  let wide = false;
  let showStaff = false;
  let played = [];
  let panel = null;
  let staff = null;

  const wideBtn = h('button', { class: 'btn', 'data-act': 'wide', onclick: () => { wide = !wide; build(); } });
  const staffBtn = h('button', { class: 'btn', 'data-act': 'staff', onclick: () => { showStaff = !showStaff; build(); } });
  const tools = h('div', { class: 'free-tools' }, wideBtn, staffBtn);
  const staffEl = h('div', { class: 'staff-box' });
  const kbHost = h('div', { class: 'kb-host' });
  body.append(tools, staffEl, kbHost);

  function draw() {
    staff?.setNotes(played, { labels: true, colors: true });
    staff?.setCurrent(played.length - 1); // 방금 친 음을 강조한다
  }

  function build() {
    const start = panel ? panel.start : 60;
    panel?.destroy();
    staff?.destroy();
    staff = null;
    kbHost.textContent = '';
    staffEl.textContent = '';
    staffEl.hidden = !showStaff;
    wideBtn.textContent = wide ? '건반 크게' : '건반 많이';
    staffBtn.textContent = showStaff ? '악보 숨기기' : '악보 보기';
    if (showStaff) { staff = createStaff(staffEl); draw(); }
    panel = createKeyPanel(kbHost, ctx, {
      start, whiteCount: wide ? 15 : 8, fitWidth: wide, shiftable: true, minimap: true,
    });
    body.classList.toggle('tall-keys', !showStaff);
  }

  scope.add(onNote((e) => {
    if (e.type !== 'on' || !showStaff) return;
    // 악보에는 배운 범위(가운데 도~높은 도, 흰 건반)만 찍는다.
    if (e.midi < 60 || e.midi > 72 || isBlack(e.midi)) return;
    played = [...played, { midi: e.midi, beats: 1 }].slice(-KEEP);
    draw();
  }));
  scope.add(() => { panel?.destroy(); staff?.destroy(); });
  build();
  return () => scope.dispose();
}
