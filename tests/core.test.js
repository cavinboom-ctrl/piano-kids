import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/core/notes.js';
import { parseSong, SONGS, ALLOWED_BEATS } from '../js/core/songs.js';
import { pickQuestion, createRound } from '../js/core/quiz.js';
import { createProgress, staffUnlocked, PROGRESS_KEY } from '../js/core/progress.js';
import { createSongPlayer } from '../js/core/songplayer.js';
import * as L from '../js/core/lessons.js';
import { fingerFor, handPlacement, FINGER_NAMES } from '../js/core/fingering.js';

const memory = (init = {}) => {
  const data = { ...init };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, data };
};

test('음 이름과 색', () => {
  assert.equal(N.solfege(60), '도');
  assert.equal(N.solfege(61), '도#');
  assert.equal(N.solfege(72), '도');
  assert.equal(N.letter(60), 'C');
  assert.equal(N.noteName(60), 'C4');
  assert.equal(N.noteName(63), 'Eb4');
  assert.equal(N.noteName(21), 'A0');
  assert.equal(N.noteName(108), 'C8');
  assert.equal(N.isBlack(61), true);
  assert.equal(N.isBlack(64), false);
  assert.equal(N.colorOf(60), N.colorOf(72));
  assert.notEqual(N.colorOf(60), N.colorOf(62));
});

test('오선보 칸 수', () => {
  assert.equal(N.staffStep(60), -2);
  assert.equal(N.staffStep(64), 0);
  assert.equal(N.staffStep(67), 2);
  assert.equal(N.staffStep(72), 5);
  assert.equal(N.staffStep(61), -2);
  for (const m of N.whiteKeys(48, 22)) assert.equal(N.midiFromStaffStep(N.staffStep(m)), m);
});

test('흰 건반과 음원 고르기', () => {
  assert.deepEqual(N.whiteKeys(60, 8), [60, 62, 64, 65, 67, 69, 71, 72]);
  assert.deepEqual(N.sampleFor(60), { sample: 60, rate: 1 });
  const s = N.sampleFor(61);
  assert.equal(s.sample, 60);
  assert.ok(Math.abs(s.rate - Math.pow(2, 1 / 12)) < 1e-12);
  assert.equal(N.sampleFor(62).sample, 63);
  assert.equal(N.sampleFor(108).sample, 108);
  assert.equal(N.sampleFor(21).sample, 21);
  assert.equal(N.sampleMidis().length, 30);
});

test('곡 문자열 해석', () => {
  assert.deepEqual(parseSong('e1.5 | C'), [{ midi: 64, beats: 1.5 }, { midi: 72, beats: 1 }]);
  assert.deepEqual(parseSong('c.5 d2'), [{ midi: 60, beats: 0.5 }, { midi: 62, beats: 2 }]);
  assert.throws(() => parseSong('h'));
  assert.throws(() => parseSong('c7'));
});

test('수록곡은 모두 규칙 안에 있다', () => {
  const ids = new Set();
  assert.ok(SONGS.length >= 12);
  for (const song of SONGS) {
    assert.ok(!ids.has(song.id), song.id);
    ids.add(song.id);
    let total = 0;
    for (const n of song.notes) {
      assert.ok(n.midi >= 60 && n.midi <= 72 && !N.isBlack(n.midi), `${song.title}: ${n.midi}`);
      assert.ok(ALLOWED_BEATS.includes(n.beats), `${song.title}: ${n.beats}`);
      total += n.beats;
    }
    assert.equal(total % song.meter, 0, `${song.title}: 박 합계 ${total}`);
    // 마디를 넘어가는 음표가 없어야 마디줄을 그릴 수 있다.
    let pos = 0;
    for (const n of song.notes) {
      assert.ok((pos % song.meter) + n.beats <= song.meter + 1e-9, `${song.title}: ${pos}박에서 마디를 넘는다`);
      pos += n.beats;
    }
  }
  const levels = SONGS.map((s) => s.level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
});

test('문제 고르기: 직전 음은 피한다', () => {
  for (let i = 0; i < 50; i++) assert.notEqual(pickQuestion([60, 62], {}, 60), 60);
  assert.equal(pickQuestion([60], {}, 60), 60);
});

test('문제 고르기: 틀린 음이 더 자주 나온다', () => {
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const count = { 60: 0, 62: 0, 64: 0 };
  for (let i = 0; i < 3000; i++) count[pickQuestion([60, 62, 64], { 64: 9 }, null, rand)]++;
  // 가중치 1 : 1 : 5
  assert.ok(count[64] > count[60] * 3.5 && count[64] > count[62] * 3.5, JSON.stringify(count));
});

test('한 판 채점', () => {
  const round = createRound([60, 62, 64], 10);
  for (let i = 0; i < 10; i++) {
    const q = round.next({});
    assert.equal(round.done, false);
    if (i < 2) assert.equal(round.answer(q === 60 ? 62 : 60), 'wrong');
    assert.equal(round.answer(q), 'correct');
  }
  assert.equal(round.next({}), null);
  assert.equal(round.done, true);
  assert.equal(round.firstTry, 8);
  assert.equal(round.passed, true);

  const bad = createRound([60, 62], 10);
  for (let i = 0; i < 10; i++) {
    const q = bad.next({});
    if (i < 3) bad.answer(q === 60 ? 62 : 60);
    bad.answer(q);
  }
  bad.next({});
  assert.equal(bad.firstTry, 7);
  assert.equal(bad.passed, false);
});

test('진행 기록 저장과 복구', () => {
  const store = memory();
  const p = createProgress(store);
  p.addStars(3);
  p.completeLearn('keys', 2);
  p.completeLearn('keys', 0);
  p.songDone('twinkle');
  p.miss(64); p.miss(64); p.hit(64);
  const again = createProgress(store);
  assert.equal(again.state.stars, 3);
  assert.equal(again.state.learn.keys, 3);
  assert.equal(again.state.songs.twinkle, true);
  assert.equal(again.state.misses[64], 1);
  again.reset();
  assert.equal(createProgress(store).state.stars, 0);
});

test('깨진 저장값은 초기값으로', () => {
  for (const raw of ['{{{', 'null', '[]', '"x"', '{"stars":"많이","quiz":5,"learn":null}', '{"stars":-3,"quiz":{"keys":"a"}}']) {
    const p = createProgress(memory({ [PROGRESS_KEY]: raw }));
    assert.equal(p.state.stars, 0, raw);
    assert.equal(p.state.quiz.keys, 1, raw);
    assert.equal(p.state.learn.staff, 0, raw);
    p.addStars(1);
    assert.equal(p.state.stars, 1);
  }
  const throwing = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } };
  const p = createProgress(throwing);
  p.addStars(2);
  assert.equal(p.state.stars, 2);
});

test('악보 읽기는 건반 맞히기 3단계를 통과하면 열린다', () => {
  const p = createProgress(memory());
  assert.equal(staffUnlocked(p.state), false);
  p.passQuiz('keys', 2);
  assert.equal(p.state.quiz.keys, 3);
  assert.equal(staffUnlocked(p.state), false);
  p.passQuiz('keys', 3);
  assert.equal(staffUnlocked(p.state), true);
  p.passQuiz('keys', 1);
  assert.equal(p.state.quiz.keys, 4);
});

test('곡 진행', () => {
  const player = createSongPlayer(parseSong('c d e'));
  assert.equal(player.press(62), 'wrong');
  assert.equal(player.index, 0);
  assert.equal(player.press(60), 'correct');
  assert.equal(player.current.midi, 62);
  assert.equal(player.advance(), 'correct');
  assert.equal(player.press(64), 'finished');
  assert.equal(player.finished, true);
  assert.equal(player.current, null);
  assert.equal(player.press(64), 'finished');
  assert.equal(player.index, 3);
  player.restart();
  assert.equal(player.index, 0);
});

test('단계 정의는 화면에 그릴 수 있는 범위 안에 있다', () => {
  for (const lv of L.KEY_QUIZ_LEVELS) {
    const visible = N.whiteKeys(lv.start, 8);
    for (const m of lv.pool) assert.ok(visible.includes(m), `${lv.title}: ${m}`);
  }
  for (const lv of L.STAFF_QUIZ_LEVELS) {
    for (const m of lv.pool) assert.ok(m >= 60 && m <= 72 && !N.isBlack(m));
  }
  for (const ls of [...L.KEY_LESSONS, ...L.STAFF_LESSONS]) {
    assert.ok(ls.say.length > 0 && ls.title.length > 0);
  }
});

test('손가락 번호: 다섯 손가락 자리', () => {
  assert.deepEqual(fingerFor([60, 62, 64, 65, 67]), [1, 2, 3, 4, 5]);
  assert.deepEqual(fingerFor([67, 65, 64, 62, 60]), [5, 4, 3, 2, 1]);
  assert.deepEqual(fingerFor(parseSong('e d c d e e e')), [3, 2, 1, 2, 3, 3, 3]);
  assert.deepEqual(fingerFor([]), []);
  assert.equal(FINGER_NAMES.length, 5);
});

test('손가락 번호: 다섯 건반을 벗어나면 손을 옮긴다', () => {
  // 도 도 솔 솔 | 라 라 솔: 라에서 손을 옮긴다
  assert.deepEqual(fingerFor(parseSong('c c g g a a g')), [1, 1, 5, 5, 5, 5, 4]);
  assert.deepEqual(fingerFor([60, 72]), [1, 5]);
  // 내려갈 때도 가까운 자리로: 높은 도(5) 다음 레는 엄지
  assert.deepEqual(fingerFor([72, 62]), [1, 1]);
});

test('모든 곡의 손가락 번호는 1~5이고, 같은 자리에서는 건반 하나에 손가락 하나', () => {
  for (const song of SONGS) {
    const f = fingerFor(song.notes);
    assert.equal(f.length, song.notes.length);
    f.forEach((n, i) => assert.ok(n >= 1 && n <= 5, `${song.title} ${i}: ${n}`));
    // 이웃한 두 음이 같은 음이면 같은 손가락
    for (let i = 1; i < f.length; i++) {
      if (song.notes[i].midi === song.notes[i - 1].midi) assert.equal(f[i], f[i - 1], `${song.title} ${i}`);
    }
  }
});

test('배우기 단계의 손가락 번호는 누를 건반 수와 같다', () => {
  for (const ls of L.KEY_LESSONS) {
    if (ls.fingers) {
      assert.equal(ls.fingers.length, ls.task.length, ls.title);
      for (const n of ls.fingers) assert.ok(n >= 1 && n <= 5);
    } else {
      assert.equal(ls.task.length, 0, `${ls.title}: 누를 건반이 있으면 손가락 번호도 있어야 한다`);
    }
  }
});

test('손 자리: 누르는 손가락에 맞춰 다섯 손가락이 이웃한 흰 건반에 놓인다', () => {
  assert.deepEqual(handPlacement(60, 1), { 1: 60, 2: 62, 3: 64, 4: 65, 5: 67 });
  assert.deepEqual(handPlacement(64, 3), { 1: 60, 2: 62, 3: 64, 4: 65, 5: 67 });
  assert.deepEqual(handPlacement(65, 1), { 1: 65, 2: 67, 3: 69, 4: 71, 5: 72 });
  assert.deepEqual(handPlacement(72, 5), { 1: 65, 2: 67, 3: 69, 4: 71, 5: 72 });
});
