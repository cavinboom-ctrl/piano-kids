// 부모용 설정.
import { h, frame } from '../ui/dom.js';
import { pxPerMm } from '../settings.js';

const COIN_MM = 24; // 100원 동전 지름

export function mount(root, ctx) {
  const { body } = frame(root, ctx, { title: '설정 (부모님용)' });
  const s = ctx.settings;

  const toggle = (key, title, sub) => {
    const input = h('input', { type: 'checkbox', 'data-key': key });
    input.checked = s[key];
    input.addEventListener('change', () => { s[key] = input.checked; ctx.saveSettings(); });
    return h('label', { class: 'set-row' }, h('span', {}, h('b', {}, title), h('small', {}, sub)), input);
  };

  const modeBtn = (mode, title, sub) => h('button', {
    class: `mode${s.mode === mode ? ' on' : ''}`, 'data-mode': mode,
    onclick: () => { s.mode = mode; ctx.saveSettings(); ctx.go('settings', true); },
  }, h('b', {}, title), h('small', {}, sub));

  const coin = h('div', { class: 'coin' });
  const slider = h('input', { type: 'range', min: '3', max: '9', step: '0.02' });
  const sizeText = h('small', {});
  const applySize = () => {
    const v = Number(slider.value);
    coin.style.width = coin.style.height = `${COIN_MM * v}px`;
    sizeText.textContent = `흰 건반 폭 ${Math.round(23.5 * v)}px`;
  };
  slider.value = String(pxPerMm(s));
  slider.addEventListener('input', () => { s.pxPerMm = Number(slider.value); ctx.saveSettings(); applySize(); });
  applySize();

  let armed = false;
  const resetBtn = h('button', { class: 'btn danger', 'data-act': 'reset', onclick: () => {
    if (!armed) { armed = true; resetBtn.textContent = '정말 지울까요? 한 번 더 누르세요'; return; }
    ctx.progress.reset();
    ctx.go('settings', true);
  } }, '별과 단계 기록 지우기');

  body.append(h('div', { class: 'settings' },
    h('section', {},
      h('h2', {}, '연주 방식'),
      h('div', { class: 'modes' },
        modeBtn('tablet', '태블릿으로 연주', '화면 건반이 악기예요. 건반을 크게 보여 줍니다.'),
        modeBtn('real', '실제 피아노 옆에서', '건반을 실제 크기로 보여 주고 손가락 번호를 표시합니다.')),
      toggle('realSize', '건반을 실제 크기로', '태블릿으로 연주할 때도 실제 피아노와 같은 폭으로 보여 줍니다. 손가락 연습에 좋습니다.'),
      toggle('mute', '화면 건반 소리 끄기', '실제 피아노로 칠 때 화면에서는 소리를 내지 않습니다.'),
    ),
    h('section', {},
      h('h2', {}, '표시와 안내'),
      toggle('english', '영어 이름 함께 보기', '도 아래에 C, 레 아래에 D를 함께 보여 줍니다.'),
      toggle('fingers', '손가락 안내', '어느 손가락으로 누를지 손 그림과 번호로 보여 줍니다.'),
      toggle('voice', '음성 안내', '안내 문장을 소리 내어 읽어 줍니다.'),
      toggle('unlockAll', '모든 단계 열기', '잠긴 단계와 악보 읽기를 바로 엽니다.'),
    ),
    h('section', {},
      h('h2', {}, '실제 건반 크기 맞추기'),
      h('p', {}, '100원 동전을 아래 원에 대고, 원이 동전과 같은 크기가 되도록 맞춰 주세요.'),
      h('div', { class: 'coin-row' }, coin, h('div', { class: 'coin-ctl' }, slider, sizeText)),
    ),
    h('section', {},
      h('h2', {}, '기록'),
      h('p', {}, `지금까지 모은 별: ⭐ ${ctx.progress.state.stars}`),
      resetBtn,
    ),
    h('section', { class: 'credits' },
      h('h2', {}, '음원 출처'),
      h('p', {}, '피아노 소리: FluidR3_GM (Frank Wen), CC BY 3.0 — midi-js-soundfonts(Benjamin Gleitzman) 제공'),
    ),
  ));
  return () => {};
}
