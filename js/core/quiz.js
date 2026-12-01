// 맞히기 놀이의 문제 출제와 한 판의 채점.

// 직전 문제는 피하고, 자주 틀린 음일수록 더 자주 낸다.
export function pickQuestion(pool, misses = {}, last = null, rand = Math.random) {
  const candidates = pool.length > 1 ? pool.filter((m) => m !== last) : pool;
  const weights = candidates.map((m) => 1 + Math.min(misses[m] || 0, 4));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r < 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export const PASS_COUNT = 8;

export function createRound(pool, total = 10) {
  let asked = 0;
  let current = null;
  let triedWrong = false;
  const round = {
    total,
    firstTry: 0,
    get asked() { return asked; },
    get current() { return current; },
    get done() { return asked >= total && current === null; },
    get passed() { return round.done && round.firstTry >= Math.min(PASS_COUNT, total); },
    next(misses, rand) {
      if (asked >= total) { current = null; return null; }
      current = pickQuestion(pool, misses, current ?? round.last, rand);
      round.last = current;
      triedWrong = false;
      asked++;
      return current;
    },
    answer(midi) {
      if (current === null) return 'wrong';
      if (midi !== current) { triedWrong = true; return 'wrong'; }
      if (!triedWrong) round.firstTry++;
      current = null;
      return 'correct';
    },
    last: null,
  };
  return round;
}
