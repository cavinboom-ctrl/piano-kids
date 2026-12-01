// 노래 치기.
import { h, put, createScope, frame } from '../ui/dom.js';
import { createKeyPanel } from '../ui/keypanel.js';
import { createStaff } from '../ui/staff.js';
import { onNote } from '../input.js';
import { SONGS } from '../core/songs.js';
import { createSongPlayer } from '../core/songplayer.js';
import { staffUnlocked } from '../core/progress.js';
import { solfege, colorOf } from '../core/notes.js';
import { createHand } from '../ui/hand.js';
import { fingerFor, handPlacement } from '../core/fingering.js';

const GUIDES = [
  { id: 'names', label: '계이름', needsStaff: false },
  { id: 'both', label: '악보 + 계이름', needsStaff: true },
  { id: 'staff', label: '악보만', needsStaff: true },
];
const BEAT_SEC = 0.5; // 듣기 속도
const AUTO_BEAT_SEC = 0.7; // 실제 피아노 모드 자동 진행 속도

export function mount(root, ctx) {
  const scope = createScope();
  const { body, refreshStars } = frame(root, ctx, { title: '노래 치기' });
  const staffOpen = ctx.settings.unlockAll || staffUnlocked(ctx.progress.state);
  let guide = 'names';
  let game = null;

  function list() {
    game?.();
    game = null;
    body.textContent = '';
    body.classList.remove('mid-keys');
    const tabs = h('div', { class: 'tabs' }, GUIDES.map((g) => {
      const locked = g.needsStaff && !staffOpen;
      return h('button', {
        class: `tab${g.id === guide ? ' on' : ''}${locked ? ' locked' : ''}`,
        'data-guide': g.id,
        onclick: () => {
          if (locked) { ctx.say('악보 읽기를 배우면 열려요.'); return; }
          guide = g.id;
          list();
        },
      }, locked ? `🔒 ${g.label}` : g.label);
    }));
    const grid = h('div', { class: 'song-grid' }, SONGS.map((song) =>
      h('button', { class: `song level${song.level}`, 'data-song': song.id, onclick: () => play(song) },
        h('span', { class: 'song-level' }, '●'.repeat(song.level)),
        h('span', { class: 'song-title' }, song.title),
        ctx.progress.state.songs[song.id] ? h('span', { class: 'song-done' }, '⭐') : null)));
    body.append(h('div', { class: 'song-list' }, tabs, grid));
  }

  function play(song) {
    const inner = createScope();
    const player = createSongPlayer(song.notes);
    const real = ctx.settings.mode === 'real';
    const showKeyHint = guide !== 'staff';
    const fingers = ctx.settings.fingers ? fingerFor(song.notes) : null;
    const handBox = fingers ? h('div', { class: 'hand-box' }) : null;
    const hand = handBox ? createHand(handBox) : null;
    let listening = null; // 듣기 중이면 타이머 id
    let auto = null;
    body.textContent = '';
    body.classList.toggle('mid-keys', Boolean(fingers)); // 손 그림이 납작해지지 않게 건반을 길게

    const listenBtn = h('button', { class: 'btn', 'data-act': 'listen', onclick: () => (listening ? stopListen() : listen()) }, '▶ 듣기');
    const autoBtn = real ? h('button', { class: 'btn', 'data-act': 'auto', onclick: () => (auto ? stopAuto() : startAuto()) }, '▶ 자동') : null;
    const guideEl = h('div', { class: guide === 'names' ? 'names-strip' : 'staff-box song-staff' });
    const kbHost = h('div', { class: 'kb-host' });
    put(body,
      h('div', { class: 'song-head' },
        h('button', { class: 'btn small', onclick: list }, '노래 고르기'),
        h('div', { class: 'song-name' }, song.title),
        listenBtn, autoBtn,
        h('button', { class: 'btn', 'data-act': 'restart', onclick: restart }, '↺ 처음부터')),
      put(h('div', { class: 'guide-row' }), guideEl, handBox),
      real ? h('div', { class: 'real-tip' }, '피아노로 치고, 화면을 누르면 다음 음으로 넘어가요.') : null,
      kbHost,
    );

    let staff = null;
    let chips = [];
    if (guide === 'names') {
      chips = song.notes.map((n, i) => h('span', {
        class: 'name-chip', 'data-index': i,
        style: `background:${colorOf(n.midi)};min-width:${2.4 + n.beats * 1.6}em`,
      }, solfege(n.midi)));
      guideEl.append(...chips);
    } else {
      staff = createStaff(guideEl);
      staff.setNotes(song.notes, { labels: guide === 'both', colors: guide === 'both', meter: song.meter, fingers: guide === 'both' ? fingers : null });
      inner.add(() => staff.destroy());
    }
    const panel = createKeyPanel(kbHost, ctx, { start: 60, labels: true, interactive: !real });
    inner.add(() => panel.destroy());

    function setCurrent(i) {
      if (staff) staff.setCurrent(i);
      chips.forEach((c, n) => {
        c.classList.toggle('done', n < i);
        c.classList.toggle('current', n === i);
      });
      chips[i]?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }

    function pointAtCurrent() {
      setCurrent(player.index);
      panel.keyboard.clearHighlight();
      body.dataset.target = player.current ? player.current.midi : '';
      const hinted = player.current && (showKeyHint || real);
      if (hinted) panel.keyboard.highlight(player.current.midi, 'target');
      // 손가락 안내: 건반 위 손 모양(건반 힌트가 있을 때만)과 위쪽 손 그림
      const finger = fingers && player.current ? fingers[player.index] : null;
      panel.keyboard.showHand(hinted && finger ? handPlacement(player.current.midi, finger) : null, finger);
      hand?.show(finger);
      body.dataset.finger = finger ?? '';
    }

    function restart() {
      stopListen();
      stopAuto();
      player.restart();
      pointAtCurrent();
    }

    function listen() {
      stopAuto();
      listenBtn.textContent = '■ 그만';
      let i = 0;
      const step = () => {
        if (i >= song.notes.length) { stopListen(); return; }
        const n = song.notes[i];
        setCurrent(i);
        ctx.audio.play(n.midi, { duration: n.beats * BEAT_SEC * 0.92 });
        panel.keyboard.flash(n.midi, Math.max(120, n.beats * BEAT_SEC * 700));
        i++;
        listening = inner.later(step, n.beats * BEAT_SEC * 1000);
      };
      listening = inner.later(step, 10);
    }

    function stopListen() {
      if (!listening) return;
      inner.cancel(listening);
      listening = null;
      listenBtn.textContent = '▶ 듣기';
      ctx.audio.stopAll();
      pointAtCurrent();
    }

    function onResult(result) {
      if (result === 'finished') return celebrate();
      pointAtCurrent();
    }

    // 실제 피아노 모드: 음 확인 없이 다음으로.
    function advance() {
      if (listening || player.finished) return;
      const n = player.current;
      if (!ctx.settings.mute) ctx.audio.play(n.midi, { duration: 0.6 });
      onResult(player.advance());
    }

    function startAuto() {
      stopListen();
      autoBtn.textContent = '■ 멈춤';
      const tick = () => {
        if (player.finished) { stopAuto(); return; }
        const beats = player.current.beats;
        advance();
        if (!player.finished) auto = inner.later(tick, beats * AUTO_BEAT_SEC * 1000);
        else auto = null;
      };
      auto = inner.later(tick, 600);
    }

    function stopAuto() {
      if (!auto) return;
      inner.cancel(auto);
      auto = null;
      if (autoBtn) autoBtn.textContent = '▶ 자동';
    }

    function celebrate() {
      stopAuto();
      const first = !ctx.progress.state.songs[song.id];
      const earned = first ? 3 : 1;
      ctx.progress.songDone(song.id);
      ctx.progress.addStars(earned);
      refreshStars();
      panel.keyboard.clearHighlight();
      panel.keyboard.showHand(null);
      setCurrent(song.notes.length);
      const overlay = h('div', { class: 'overlay' },
        h('div', { class: 'result' },
          h('div', { class: 'result-stars' }, '⭐'.repeat(earned)),
          h('div', { class: 'result-text' }, '끝까지 쳤어요! 🎉'),
          h('div', { class: 'result-buttons' },
            h('button', { class: 'btn big', onclick: () => { overlay.remove(); restart(); } }, '한 번 더'),
            h('button', { class: 'btn big go ready', onclick: list }, '다른 노래 ▶'))));
      body.append(overlay);
      ctx.say('끝까지 쳤어요! 잘했어요!');
    }

    inner.add(onNote((e) => {
      if (e.type !== 'on' || listening || real || player.finished) return;
      const expected = player.current.midi;
      const result = player.press(e.midi);
      if (result === 'wrong') panel.keyboard.blink(expected);
      else onResult(result);
    }));

    if (real) {
      const tap = (e) => { if (!e.target.closest('button')) advance(); };
      guideEl.addEventListener('click', tap);
      kbHost.addEventListener('click', tap);
    }

    game = () => { ctx.audio.stopAll(); inner.dispose(); };
    pointAtCurrent();
  }

  scope.add(() => game?.());
  list();
  return () => scope.dispose();
}
