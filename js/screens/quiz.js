// 맞히기 놀이: 건반 맞히기와 악보 맞히기가 같은 틀을 쓴다.
import { h, put, createScope, frame, shuffle } from '../ui/dom.js';
import { createKeyPanel } from '../ui/keypanel.js';
import { createStaff } from '../ui/staff.js';
import { onNote } from '../input.js';
import { createRound } from '../core/quiz.js';
import { KEY_QUIZ_LEVELS, STAFF_QUIZ_LEVELS } from '../core/lessons.js';
import { solfege, colorOf } from '../core/notes.js';

export function mount(root, ctx, kind = 'keys') {
  const levels = kind === 'keys' ? KEY_QUIZ_LEVELS : STAFF_QUIZ_LEVELS;
  const scope = createScope();
  const { body, refreshStars } = frame(root, ctx, {
    title: kind === 'keys' ? '맞히기 놀이' : '악보 맞히기',
    back: kind === 'keys' ? 'home' : 'staff',
  });
  let game = null; // 진행 중인 판의 정리 함수

  function pickLevel() {
    game?.();
    game = null;
    body.textContent = '';
    body.classList.remove('tall-keys');
    const opened = ctx.settings.unlockAll ? levels.length : ctx.progress.state.quiz[kind];
    const passed = ctx.progress.state.quizPassed[kind];
    body.append(h('div', { class: 'level-grid' }, levels.map((lv, i) => {
      const locked = i + 1 > opened;
      return h('button', {
        class: `level${locked ? ' locked' : ''}${i + 1 <= passed ? ' passed' : ''}`,
        'data-level': i + 1,
        onclick: () => (locked ? ctx.say('앞 단계에서 별을 여덟 개 모으면 열려요.') : play(i)),
      },
      h('span', { class: 'level-num' }, locked ? '🔒' : String(i + 1)),
      h('span', { class: 'level-title' }, lv.title),
      i + 1 <= passed ? h('span', { class: 'level-badge' }, '⭐') : null);
    })));
  }

  function play(levelIndex) {
    const lv = levels[levelIndex];
    const round = createRound(lv.pool, 10);
    const inner = createScope();
    body.textContent = '';
    let mode = null;
    let target = null;
    let locked = false; // 정답 뒤 다음 문제로 넘어가는 동안
    let choiceNotes = [];

    const count = h('div', { class: 'quiz-count' });
    const prompt = h('div', { class: 'quiz-prompt' });
    const answers = h('div', { class: 'answers' });
    const staffEl = kind === 'staff' ? h('div', { class: 'staff-box' }) : null;
    const kbHost = h('div', { class: 'kb-host' });
    body.classList.toggle('tall-keys', kind === 'keys');
    put(body,
      h('div', { class: 'quiz-head' },
        h('button', { class: 'btn small', onclick: pickLevel }, '단계 고르기'),
        prompt, count),
      staffEl, answers, kbHost,
    );
    const staff = staffEl ? createStaff(staffEl) : null;
    const panel = createKeyPanel(kbHost, ctx, {
      start: lv.start ?? 60,
      labels: kind === 'staff' ? true : lv.labels,
      fitWidth: true,
    });
    inner.add(() => { panel.destroy(); staff?.destroy(); });

    function ask() {
      locked = false;
      target = round.next(ctx.progress.state.misses);
      if (target == null) return finish();
      mode = lv.modes[(round.asked - 1) % lv.modes.length];
      count.textContent = `${round.asked} / ${round.total}`;
      answers.textContent = '';
      panel.keyboard.clearHighlight();
      body.dataset.mode = mode;
      body.dataset.target = target;
      const name = solfege(target);

      if (mode === 'name-to-key') {
        prompt.replaceChildren(
          h('span', { class: 'chip', style: `background:${colorOf(target)}` }, name),
          h('span', {}, '를 눌러 보세요'));
        panel.keyboard.setOptions({ labels: lv.labels, interactive: true });
        ctx.say(`${name}`);
      } else if (mode === 'key-to-name') {
        prompt.replaceChildren(h('span', {}, '빛나는 건반의 이름은?'));
        panel.keyboard.setOptions({ labels: false, interactive: false });
        panel.keyboard.highlight(target, 'hint');
        ctx.audio.play(target, { duration: 0.8 });
        nameButtons();
      } else if (mode === 'note-to-key') {
        prompt.replaceChildren(h('span', {}, '이 음표를 건반에서 눌러 보세요'));
        staff.setNotes([target], { labels: lv.labels, colors: lv.colors, wide: true });
        panel.keyboard.setOptions({ labels: true, interactive: true });
      } else if (mode === 'note-to-name') {
        prompt.replaceChildren(h('span', {}, '이 음표의 이름은?'));
        staff.setNotes([target], { labels: false, colors: lv.colors, wide: true });
        panel.keyboard.setOptions({ labels: true, interactive: false });
        nameButtons();
      } else if (mode === 'key-to-staff') {
        prompt.replaceChildren(h('span', {}, '빛나는 건반은 어느 음표일까요?'));
        const others = shuffle(lv.pool.filter((m) => m !== target)).slice(0, 3);
        choiceNotes = shuffle([target, ...others]);
        staff.setNotes(choiceNotes, { labels: false, colors: lv.colors, wide: true });
        panel.keyboard.setOptions({ labels: true, interactive: false });
        panel.keyboard.highlight(target, 'hint');
        ctx.audio.play(target, { duration: 0.8 });
      }
    }

    function nameButtons() {
      const seen = new Set();
      for (const midi of lv.pool) {
        const name = solfege(midi);
        if (seen.has(name)) continue;
        seen.add(name);
        answers.append(h('button', {
          class: 'btn name', 'data-name': name,
          style: lv.colors === false ? '' : `background:${colorOf(midi)}`,
          onclick: (e) => answerName(name, e.currentTarget),
        }, name));
      }
    }

    function correct() {
      locked = true;
      ctx.progress.hit(target);
      panel.keyboard.clearHighlight();
      panel.keyboard.highlight(target, 'good');
      prompt.replaceChildren(h('span', { class: 'cheer' }, '⭐ 맞았어요!'));
      inner.later(ask, 900);
    }

    function wrong(showAnswer) {
      ctx.progress.miss(target);
      showAnswer();
    }

    function answerKey(midi) {
      if (locked || target == null) return;
      if (round.answer(midi) === 'correct') correct();
      else wrong(() => panel.keyboard.blink(target));
    }

    function answerName(name, button) {
      if (locked || target == null) return;
      if (name === solfege(target)) {
        round.answer(target);
        ctx.audio.play(target, { duration: 0.8 });
        correct();
      } else {
        round.answer(-1);
        wrong(() => {
          button.classList.add('shake');
          inner.later(() => button.classList.remove('shake'), 500);
          const right = answers.querySelector(`[data-name="${solfege(target)}"]`);
          right?.classList.add('pulse');
          inner.later(() => right?.classList.remove('pulse'), 1500);
        });
      }
    }

    staff?.onNoteTap((i) => {
      if (mode !== 'key-to-staff' || locked || target == null) return;
      const midi = choiceNotes[i];
      if (midi === target) {
        round.answer(target);
        staff.mark(i, 'good', 800);
        correct();
      } else {
        round.answer(-1);
        wrong(() => staff.mark(choiceNotes.indexOf(target), 'pulse', 1500));
      }
    });

    inner.add(onNote((e) => {
      if (e.type !== 'on') return;
      if (mode === 'name-to-key' || mode === 'note-to-key') answerKey(e.midi);
    }));

    function finish() {
      const earned = round.firstTry;
      ctx.progress.addStars(earned);
      const passed = round.passed;
      if (passed) ctx.progress.passQuiz(kind, levelIndex + 1);
      refreshStars();
      inner.dispose();
      game = null;
      body.textContent = '';
      body.classList.remove('tall-keys');
      delete body.dataset.mode;
      delete body.dataset.target;
      const hasNext = passed && levelIndex + 1 < levels.length;
      body.append(h('div', { class: 'result' },
        h('div', { class: 'result-stars' }, '⭐'.repeat(earned) || '🙂'),
        h('div', { class: 'result-text' }, `별 ${earned}개를 모았어요!`),
        h('div', { class: 'result-sub' }, passed
          ? (hasNext ? '다음 단계가 열렸어요.' : '모든 단계를 통과했어요!')
          : '별 8개를 모으면 다음 단계가 열려요.'),
        h('div', { class: 'result-buttons' },
          h('button', { class: 'btn big', onclick: () => play(levelIndex) }, '한 번 더'),
          hasNext ? h('button', { class: 'btn big go ready', onclick: () => play(levelIndex + 1) }, '다음 단계 ▶') : null,
          h('button', { class: 'btn big', onclick: pickLevel }, '단계 고르기')),
      ));
      ctx.say(`별 ${earned}개를 모았어요!`);
    }

    game = () => inner.dispose();
    ask();
  }

  scope.add(() => game?.());
  pickLevel();
  return () => scope.dispose();
}
