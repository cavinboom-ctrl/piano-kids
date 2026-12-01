// 악보 읽기 메뉴: 배우기와 맞히기로 나뉜다.
import { h, frame } from '../ui/dom.js';
import { STAFF_LESSONS } from '../core/lessons.js';

export function mount(root, ctx) {
  const { body } = frame(root, ctx, { title: '악보 읽기' });
  const learned = ctx.progress.state.learn.staff;
  body.append(h('div', { class: 'home-grid two' },
    h('button', { class: 'card c3', 'data-route': 'staff-learn', onclick: () => ctx.go('staff-learn') },
      h('span', { class: 'card-icon' }, '🎼'),
      h('span', { class: 'card-title' }, '악보 배우기'),
      h('span', { class: 'card-sub' }, `${Math.min(learned, STAFF_LESSONS.length)} / ${STAFF_LESSONS.length} 단계`)),
    h('button', { class: 'card c2', 'data-route': 'staff-quiz', onclick: () => ctx.go('staff-quiz') },
      h('span', { class: 'card-icon' }, '🎯'),
      h('span', { class: 'card-title' }, '악보 맞히기'),
      h('span', { class: 'card-sub' }, '음표를 보고 맞혀요')),
  ));
  return () => {};
}
