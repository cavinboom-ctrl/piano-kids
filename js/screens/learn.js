// 배우기: 건반 배우기와 악보 배우기가 같은 틀을 쓴다.
import { h, put, createScope, frame } from '../ui/dom.js';
import { createKeyPanel } from '../ui/keypanel.js';
import { createStaff } from '../ui/staff.js';
import { createHand } from '../ui/hand.js';
import { onNote } from '../input.js';
import { KEY_LESSONS, STAFF_LESSONS } from '../core/lessons.js';
import { fingerFor, handPlacement, FINGER_NAMES } from '../core/fingering.js';
import { isBlack } from '../core/notes.js';

export function mount(root, ctx, kind = 'keys') {
  const lessons = kind === 'keys' ? KEY_LESSONS : STAFF_LESSONS;
  const scope = createScope();
  const { body, refreshStars } = frame(root, ctx, {
    title: kind === 'keys' ? '건반 배우기' : '악보 배우기',
    back: kind === 'keys' ? 'home' : 'staff',
  });
  const useFingers = ctx.settings.fingers;

  let index = Math.min(ctx.progress.state.learn[kind], lessons.length - 1);
  let taskAt = 0;
  let fingers = []; // 지금 단계의 건반별 손가락 번호
  let panel = null;
  let staff = null;
  let extra = null; // 방금 누른 음(보여 줄 음표가 없는 단계에서)

  const dots = h('div', { class: 'dots' });
  const titleEl = h('div', { class: 'lesson-title' });
  const sayEl = h('div', { class: 'lesson-say' });
  const prev = h('button', { class: 'btn round', 'aria-label': '이전', onclick: () => show(index - 1) }, '◀');
  const next = h('button', { class: 'btn big go', onclick: () => finishOrNext() }, '다음 ▶');
  const again = h('button', { class: 'btn round', 'aria-label': '다시 듣기', onclick: () => ctx.say(lessons[index].say) }, '🔊');
  const handBox = useFingers ? h('div', { class: 'hand-box' }) : null;
  const hand = handBox ? createHand(handBox) : null;
  const staffEl = kind === 'staff' ? h('div', { class: 'staff-box' }) : null;
  const kbHost = h('div', { class: 'kb-host' });

  if (kind === 'keys') body.classList.add('tall-keys');
  put(body,
    h('div', { class: 'lesson' },
      put(h('div', { class: 'lesson-head' }), prev, h('div', { class: 'lesson-text' }, titleEl, sayEl), handBox, again, next),
      dots,
    ),
    staffEl,
    kbHost,
  );
  if (staffEl) {
    staff = createStaff(staffEl);
    staff.onNoteTap((i) => {
      const midi = shownNotes()[i]?.midi;
      if (midi == null) return;
      ctx.audio.play(midi, { duration: 0.8 });
      panel?.keyboard.blink(midi, 900);
    });
    scope.add(() => staff.destroy());
  }

  const lesson = () => lessons[index];
  const shownNotes = () => lesson().show.map((n) => (typeof n === 'number' ? { midi: n, beats: 1 } : n));

  function drawStaff() {
    if (!staff) return;
    const notes = shownNotes();
    const list = notes.length ? notes : (extra != null ? [{ midi: extra, beats: 1 }] : []);
    const sameAsTask = notes.length === fingers.length && notes.every((n, i) => n.midi === lesson().task[i]);
    staff.setNotes(list, { labels: true, colors: true, wide: true, fingers: useFingers && sameAsTask ? fingers : null });
  }

  function show(i) {
    if (i < 0 || i >= lessons.length) return;
    index = i;
    taskAt = 0;
    extra = null;
    const ls = lesson();
    fingers = ls.fingers || (ls.task.length ? fingerFor(ls.task) : []);
    titleEl.textContent = `${index + 1}. ${ls.title}`;
    sayEl.textContent = ls.say;
    prev.disabled = index === 0;
    dots.textContent = '';
    lessons.forEach((_, n) => dots.append(h('span', { class: `dot${n < ctx.progress.state.learn[kind] ? ' done' : ''}${n === index ? ' now' : ''}` })));

    panel?.destroy();
    kbHost.textContent = '';
    panel = createKeyPanel(kbHost, ctx, {
      start: ls.start ?? 60,
      whiteCount: ls.whiteCount ?? 8,
      fitWidth: Boolean(ls.whiteCount),
      minimap: Boolean(ls.whiteCount),
      labels: ls.labels !== false,
    });
    if (kind === 'keys') panel.keyboard.highlight(ls.show, 'hint');
    drawStaff();
    updateNext();
    pointAtTask();
    ctx.say(ls.say);
  }

  function pointAtTask() {
    const ls = lesson();
    const pending = taskAt < ls.task.length;
    panel.keyboard.clearHighlight('target');
    if (pending) panel.keyboard.highlight(ls.task[taskAt], 'target');
    if (staff && ls.task.length) staff.setCurrent(Math.min(taskAt, ls.task.length - 1));
    // 어느 손가락으로 누를지: 건반 위 손 모양과 위쪽 손 그림
    const finger = pending ? fingers[taskAt] : null;
    let placement = null;
    if (useFingers && finger) {
      const target = ls.task[taskAt];
      // 검은 건반 단계는 그 단계에서 쓰는 손가락만, 흰 건반은 다섯 손가락을 모두 올려 보여 준다.
      placement = isBlack(target)
        ? Object.fromEntries(ls.task.map((m, n) => [fingers[n], m]))
        : handPlacement(target, finger);
    } else if (useFingers && kind === 'keys' && ls.hand === 'all') {
      placement = handPlacement(60, 1); // 손가락 번호·손 모양 단계: 도~솔 위에 손을 올려 보여 준다
    }
    panel.keyboard.showHand(placement, finger ?? 'all');
    hand?.show(finger ?? (ls.hand === 'all' ? 'all' : null));
    body.dataset.finger = finger ?? '';
  }

  function updateNext() {
    const ls = lesson();
    const done = taskAt >= ls.task.length;
    next.disabled = !done;
    next.classList.toggle('ready', done);
    next.textContent = index === lessons.length - 1 ? '끝! 🎉' : '다음 ▶';
  }

  function finishOrNext() {
    const firstTime = index >= ctx.progress.state.learn[kind];
    ctx.progress.completeLearn(kind, index);
    if (firstTime) { ctx.progress.addStars(1); refreshStars(); }
    if (index === lessons.length - 1) ctx.go(kind === 'keys' ? 'quiz' : 'staff-quiz');
    else show(index + 1);
  }

  scope.add(onNote((e) => {
    if (e.type !== 'on') return;
    const ls = lesson();
    if (staff && !ls.show.length && e.midi >= 60 && e.midi <= 72 && !isBlack(e.midi)) {
      extra = e.midi;
      drawStaff();
    }
    if (taskAt >= ls.task.length) return;
    if (e.midi === ls.task[taskAt]) {
      panel.keyboard.highlight(e.midi, 'good');
      staff?.mark(taskAt, 'good', 0);
      taskAt++;
      pointAtTask();
      updateNext();
      if (taskAt >= ls.task.length) ctx.say('잘했어요!');
    } else {
      panel.keyboard.blink(ls.task[taskAt]);
      if (useFingers && fingers[taskAt]) ctx.say(`${fingers[taskAt]}번, ${FINGER_NAMES[fingers[taskAt] - 1]} 손가락이에요.`);
    }
  }));

  scope.add(() => panel?.destroy());
  show(index);
  return () => scope.dispose();
}
