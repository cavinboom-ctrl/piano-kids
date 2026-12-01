// 별과 열린 단계 기록. 저장소는 getItem/setItem만 있으면 된다.

export const PROGRESS_KEY = 'piano-kids-progress-v1';

const initial = () => ({
  stars: 0,
  learn: { keys: 0, staff: 0 }, // 끝낸 배우기 단계 수
  quiz: { keys: 1, staff: 1 }, // 열린 맞히기 단계(1부터)
  quizPassed: { keys: 0, staff: 0 }, // 통과한 가장 높은 단계
  songs: {}, // 끝낸 곡 id → true
  misses: {}, // 음 → 틀린 횟수
});

function load(storage) {
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return initial();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return initial();
    const base = initial();
    const obj = (v, d) => (v && typeof v === 'object' && !Array.isArray(v) ? { ...d, ...v } : d);
    const num = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d);
    const s = {
      stars: num(data.stars, 0),
      learn: obj(data.learn, base.learn),
      quiz: obj(data.quiz, base.quiz),
      quizPassed: obj(data.quizPassed, base.quizPassed),
      songs: obj(data.songs, {}),
      misses: obj(data.misses, {}),
    };
    for (const k of ['keys', 'staff']) {
      s.learn[k] = num(s.learn[k], 0);
      s.quiz[k] = Math.max(1, num(s.quiz[k], 1));
      s.quizPassed[k] = num(s.quizPassed[k], 0);
    }
    return s;
  } catch {
    return initial();
  }
}

// 악보 읽기는 건반 맞히기 3단계(한 옥타브)를 통과하면 열린다.
export const STAFF_UNLOCK_LEVEL = 3;
export const staffUnlocked = (state) => state.quizPassed.keys >= STAFF_UNLOCK_LEVEL;

export function createProgress(storage) {
  const p = {
    state: load(storage),
    save() {
      try { storage.setItem(PROGRESS_KEY, JSON.stringify(p.state)); } catch { /* 저장 실패는 무시 */ }
    },
    addStars(n) { p.state.stars += n; p.save(); },
    completeLearn(kind, index) {
      p.state.learn[kind] = Math.max(p.state.learn[kind], index + 1);
      p.save();
    },
    passQuiz(kind, level) {
      p.state.quizPassed[kind] = Math.max(p.state.quizPassed[kind], level);
      p.state.quiz[kind] = Math.max(p.state.quiz[kind], level + 1);
      p.save();
    },
    songDone(id) { p.state.songs[id] = true; p.save(); },
    miss(midi) { p.state.misses[midi] = (p.state.misses[midi] || 0) + 1; p.save(); },
    hit(midi) {
      if (p.state.misses[midi]) { p.state.misses[midi]--; p.save(); }
    },
    reset() { p.state = initial(); p.save(); },
  };
  return p;
}
