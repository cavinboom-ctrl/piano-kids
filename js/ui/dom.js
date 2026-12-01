// 작은 DOM 도우미.

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid != null && kid !== false) el.append(kid);
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null && v !== false) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}

// 빈 값(null)은 건너뛰고 붙인다. Node.append는 null을 글자로 찍기 때문이다.
export function put(parent, ...kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid != null && kid !== false) parent.append(kid);
  }
  return parent;
}

// 화면이 바뀔 때 타이머와 구독을 한꺼번에 정리한다.
export function createScope() {
  const timers = new Set();
  const disposers = [];
  let dead = false;
  return {
    get dead() { return dead; },
    later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms);
      timers.add(id);
      return id;
    },
    cancel(id) { clearTimeout(id); timers.delete(id); },
    add(fn) { disposers.push(fn); return fn; },
    dispose() {
      dead = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      for (const fn of disposers.splice(0)) {
        try { fn(); } catch (err) { console.error(err); }
      }
    },
  };
}

export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 화면 공통 틀: 위쪽 막대(뒤로, 제목, 별) + 본문.
export function frame(root, ctx, { title, back = 'home' }) {
  const stars = h('div', { class: 'stars' }, `⭐ ${ctx.progress.state.stars}`);
  const body = h('div', { class: 'body' });
  root.append(
    h('header', { class: 'bar' },
      h('button', { class: 'btn round', 'aria-label': '뒤로', onclick: () => ctx.go(back) }, back === 'home' ? '🏠' : '◀'),
      h('h1', {}, title),
      stars,
    ),
    body,
  );
  return { body, refreshStars: () => { stars.textContent = `⭐ ${ctx.progress.state.stars}`; } };
}
