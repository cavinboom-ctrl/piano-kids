// 처음 화면: 큰 버튼 다섯 개.
import { h } from '../ui/dom.js';
import { staffUnlocked } from '../core/progress.js';

export function mount(root, ctx) {
  const open = ctx.settings.unlockAll || staffUnlocked(ctx.progress.state);
  const card = (route, icon, title, sub, cls, locked = false) =>
    h('button', {
      class: `card ${cls}${locked ? ' locked' : ''}`,
      'data-route': route,
      onclick: () => {
        if (locked) { ctx.say('맞히기 놀이 세 번째 단계를 통과하면 열려요.'); return; }
        ctx.go(route);
      },
    },
    h('span', { class: 'card-icon' }, locked ? '🔒' : icon),
    h('span', { class: 'card-title' }, title),
    h('span', { class: 'card-sub' }, locked ? '맞히기 놀이 3단계를 통과하면 열려요' : sub));

  root.append(
    h('header', { class: 'bar home-bar' },
      h('h1', {}, '🎹 피아노 놀이'),
      h('div', { class: 'stars' }, `⭐ ${ctx.progress.state.stars}`),
      h('button', { class: 'btn round', 'aria-label': '설정', 'data-route': 'settings', onclick: () => ctx.go('settings') }, '⚙️'),
    ),
    h('div', { class: 'home-grid' },
      card('learn', '🔎', '건반 배우기', '도레미가 어디 있을까?', 'c1'),
      card('quiz', '🎯', '맞히기 놀이', '건반 이름을 맞혀요', 'c2'),
      card('staff', '🎼', '악보 읽기', '음표를 읽어요', 'c3', !open),
      card('song', '🎵', '노래 치기', '노래를 연주해요', 'c4'),
      card('free', '🎈', '자유 연주', '마음대로 쳐요', 'c5'),
    ),
  );
  return () => {};
}
