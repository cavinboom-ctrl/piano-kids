// 건반 위에 올리는 오른손 그림. 안내용 작은 손(hand.js)의 치수를 그대로 가져와
// 손끝이 건반 가운데에 오도록 가로·세로로 늘려 그린다.
import { s } from './dom.js';

// 작은 손 그림의 치수(hand.js와 같은 값, 그림 단위).
const ICON = {
  palm: { x: 52, y: 88, width: 100, height: 82, rx: 34 },
  fingers: {
    1: { from: [66, 132], to: [24, 96] },
    2: { from: [72, 100], to: [62, 34] },
    3: { from: [94, 96], to: [94, 20] },
    4: { from: [116, 100], to: [126, 32] },
    5: { from: [136, 110], to: [156, 58] },
  },
  spacing: 32, // 이웃한 손끝 사이 거리
};

export const HAND = {
  stretch: 2.4, // 세로로 늘리는 정도(그림 단위당 픽셀). 건반이 짧으면 줄어든다
  minTop: 0.1, // 가운데 손가락 끝이 올라갈 수 있는 가장 높은 곳(건반 길이에 대한 비율)
  width: 0.38, // 2~5번 손가락 굵기(흰 건반 폭의 배수). 검은 건반 사이 흰 부분에 들어가는 굵기
  thumbWidth: 0.5,
};

// xs: { 1..5: { x, midi } } 손끝의 가로 위치, whiteW: 흰 건반 폭, H: 건반 길이,
// floor: 엄지 끝이 내려올 수 있는 가장 낮은 높이(이름표 위), active: 강조할 손가락 번호 또는 'all'.
export function drawHand(svg, { xs, whiteW, H, floor, active = null }) {
  const thumbW = HAND.thumbWidth * whiteW;
  const fingerW = HAND.width * whiteW;
  const sx = whiteW / ICON.spacing;
  // 세로 비율: 엄지 끝을 이름표 바로 위에 두고 위로 늘린다. 건반이 짧아 위가 모자라면 덜 늘린다.
  const span = ICON.fingers[1].to[1] - ICON.fingers[3].to[1];
  const thumbY = floor - thumbW / 2 - 4;
  const topY = Math.max(H * HAND.minTop, thumbY - span * HAND.stretch);
  const sy = (thumbY - topY) / span;
  const X = (x) => xs[3].x + (x - ICON.fingers[3].to[0]) * sx;
  const Y = (y) => topY + (y - ICON.fingers[3].to[1]) * sy;

  const p = ICON.palm;
  const palm = { x: X(p.x), y: Y(p.y), width: p.width * sx, height: p.height * sy };
  const rx = Math.min(p.rx * sx, palm.width / 2);
  const ry = Math.min(p.rx * sy, palm.height / 2);
  const body = s('g', { class: 'kh-body' }); // 반투명: 아래 건반이 비쳐 보인다
  const marks = s('g', { class: 'kh-marks' }); // 번호와 테두리는 또렷하게
  let activeTip = null;
  body.append(s('rect', { ...palm, rx, ry, class: 'kh-palm' }));

  for (const f of [1, 5, 4, 3, 2]) {
    const shape = ICON.fingers[f];
    const on = active === 'all' || active === f;
    const w = f === 1 ? thumbW : fingerW;
    // 뿌리는 작은 손 그림의 자리 그대로, 손끝은 자기 건반 가운데로.
    const line = { x1: X(shape.from[0]), y1: Y(shape.from[1]), x2: xs[f].x, y2: Y(shape.to[1]) };
    const g = s('g', { class: `kh-finger${on ? ' on' : ''}`, 'data-finger': f, 'data-midi': xs[f].midi ?? '' });
    g.append(
      s('line', { ...line, class: 'kh-edge', 'stroke-width': w + 7 }),
      s('line', { ...line, class: 'kh-skin', 'stroke-width': w }),
    );
    body.append(g);
    if (on && active !== 'all') {
      activeTip = { x: line.x2, y: line.y2, r: w * 0.9, midi: xs[f].midi };
      marks.append(s('circle', { cx: line.x2, cy: line.y2, r: activeTip.r, class: 'kh-ring' }));
    }
    const t = s('text', { x: line.x2, y: line.y2 + w * 0.04, class: `kh-num${on ? ' on' : ''}`, 'data-finger': f, 'font-size': w * 0.62 });
    t.textContent = String(f);
    marks.append(t);
  }
  // 손바닥을 한 번 더 덮어 손가락 뿌리의 이음매를 가린다(작은 손 그림과 같은 방법).
  const inset = 3.5;
  body.append(s('rect', {
    x: palm.x + inset, y: palm.y + inset, width: palm.width - inset * 2, height: palm.height - inset * 2,
    rx: Math.max(0, rx - inset), ry: Math.max(0, ry - inset), class: 'kh-palm-top',
  }));
  svg.append(body, marks);
  return activeTip; // 강조한 손끝: { x, y, r, midi }
}
