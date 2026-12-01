// 크롬을 띄워 화면을 실제로 눌러 보며 점검한다.
// 사용: node tools/browser-check.mjs [화면 저장 폴더]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { KEY_LESSONS, STAFF_LESSONS } from '../js/core/lessons.js';
import { SONGS } from '../js/core/songs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.argv[2] || path.join(os.tmpdir(), 'piano-kids-shots');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 8765;
const DEBUG_PORT = 9377;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '통과' : '실패'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'piano-kids-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--window-size=1280,800', '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'], { stdio: 'ignore' });

let ws; let seq = 0; const pending = new Map();
async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        ws.onmessage = (m) => {
          const msg = JSON.parse(m.data);
          if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
        };
        return;
      }
    } catch { /* 아직 준비 중 */ }
    await sleep(200);
  }
  throw new Error('크롬에 연결하지 못했습니다');
}
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
async function js(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description || ''}\n  in: ${expression}`);
  return r.result.value;
}
const touch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i })) });
async function tapAt(x, y, hold = 60) { await touch('touchStart', [[x, y]]); await sleep(hold); await touch('touchEnd', []); await sleep(60); }
async function center(selector) {
  const p = await js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  if (!p) throw new Error(`요소 없음: ${selector}`);
  return p;
}
// 흰 건반은 검은 건반에 가려지지 않는 아래쪽을 누른다.
async function keyPoint(midi) {
  return js(`(() => { const el = document.querySelector('.kb-key[data-midi="${midi}"]'); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * (el.classList.contains('black') ? 0.4 : 0.82)]; })()`);
}
async function tapKey(midi) { const p = await keyPoint(midi); if (!p) throw new Error(`건반 없음: ${midi}`); await tapAt(p[0], p[1]); }
async function tap(selector) { const [x, y] = await center(selector); await tapAt(x, y); }
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}
async function open(hash, { reload = false } = {}) {
  if (reload) {
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html#${hash}` });
    await sleep(100);
    await send('Page.reload');
    await sleep(700);
  } else {
    await js(`location.hash = ${JSON.stringify(hash)}`);
    await sleep(250);
  }
}
const errors = () => js('window.__piano ? window.__piano.errors : ["앱이 뜨지 않음"]');
const state = () => js('JSON.parse(JSON.stringify(window.__piano.progress.state))');
const sounding = () => js('window.__piano.audio.soundingNotes()');

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1.5, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 10 });

  // ── 처음 화면
  await open('home', { reload: true });
  check('처음 화면에 버튼 다섯 개', (await js('document.querySelectorAll(".home-grid .card").length')) === 5);
  check('악보 읽기는 처음에 잠겨 있다', await js('document.querySelector(\'[data-route="staff"]\').classList.contains("locked")'));
  await shot('01-home');
  for (let i = 0; i < 40 && (await js('window.__piano.audio.loadedCount()')) < 30; i++) await sleep(250);
  check('음원 30개를 모두 불러온다', (await js('window.__piano.audio.loadedCount()')) === 30);
  await tap('[data-route="free"]');
  await sleep(250);
  check('버튼을 누르면 화면이 바뀐다', (await js('location.hash')) === '#free');

  // ── 자유 연주: 터치, 미끄러짐, 여러 손가락
  const c = await keyPoint(60); const e = await keyPoint(64); const g = await keyPoint(67);
  await touch('touchStart', [c]); await sleep(80);
  check('건반을 누르면 소리가 난다', (await sounding()).includes(60));
  check('누른 건반이 눌린 모양이 된다', await js('document.querySelector(\'.kb-key[data-midi="60"]\').classList.contains("down")'));
  await touch('touchMove', [e]); await sleep(80);
  let s = await sounding();
  check('미끄러지면 이전 음은 꺼지고 새 음이 난다', s.includes(64) && !s.includes(60), JSON.stringify(s));
  await touch('touchMove', [[e[0], 150]]); await sleep(80);
  check('건반 밖으로 나가면 소리가 꺼진다', (await sounding()).length === 0);
  await touch('touchEnd', []); await sleep(60);
  await touch('touchStart', [c, e, g]); await sleep(80);
  s = await sounding();
  check('세 손가락으로 세 음을 함께 낸다', [60, 64, 67].every((m) => s.includes(m)), JSON.stringify(s));
  await shot('02-free');
  await touch('touchEnd', []); await sleep(80);
  check('손을 떼면 모두 꺼진다', (await sounding()).length === 0);
  const black = await keyPoint(61);
  await tapAt(black[0], black[1]);
  await tap('[data-act="staff"]'); await sleep(150);
  await tapKey(60); await tapKey(67); await tapKey(72);
  check('친 음이 오선보에 찍힌다', (await js('document.querySelectorAll(".staff-note").length')) === 3);
  await shot('03-free-staff');
  await tap('[data-act="wide"]'); await sleep(150);
  check('건반 많이: 흰 건반 15개', (await js('document.querySelectorAll(".kb-key.white").length')) === 15);
  await tap('[aria-label="높은 쪽으로"]'); await sleep(150);
  check('옥타브 이동', (await js('document.querySelector(".kb-key.white").dataset.midi')) === '72');
  await shot('04-free-wide');

  // ── 화면 전환 중 손가락이 건반 위에 있음
  await open('free');
  const p = await keyPoint(72) || await keyPoint(60);
  await open('home'); await open('free');
  const q = await keyPoint(60);
  await touch('touchStart', [q]); await sleep(60);
  await js('location.hash = "home"'); await sleep(250);
  check('화면이 바뀌면 울리던 소리가 정리된다', (await sounding()).length === 0 && p !== undefined);
  await touch('touchEnd', []); await sleep(60);

  // ── 건반 배우기: 모든 단계
  await open('learn');
  await shot('05-learn');
  for (let i = 0; i < KEY_LESSONS.length; i++) {
    if (i === 0) await shot('05b-learn-fingers');
    if (KEY_LESSONS[i].title === '다섯 손가락 자리') await shot('06-learn-five');
    if (KEY_LESSONS[i].title === '다섯 손가락 자리') {
      // 손 모양이 터치를 막지 않는지: 빛나는 손끝 자리를 그대로 눌러 본다
      const tip = await js('(() => { const g = document.querySelector(".kh-num.on").getBoundingClientRect(); return [g.left + g.width / 2, g.top + g.height / 2]; })()');
      await tapAt(tip[0], tip[1]);
      check('건반 위 손 모양은 터치를 막지 않는다(손끝 자리를 눌러도 건반이 눌린다)', (await js('document.querySelector(".kh-finger.on").dataset.finger')) === '2');
      // 2번 손끝에서 오른쪽으로 치우쳐 검은 건반 위를 눌러도, 테두리 안이면 레로 인정한다.
      const off = await js('(() => { const t = document.querySelector(".kh-num.on").getBoundingClientRect(); const k = document.querySelector(\'.kb-key[data-midi="62"]\').getBoundingClientRect(); const x = t.left + t.width / 2 + k.width * 0.27; const y = t.top + t.height / 2; return [x, y, document.elementFromPoint(x, y).closest(".kb-key").dataset.midi]; })()');
      await tapAt(off[0], off[1]);
      check('손끝 테두리 안은 검은 건반에 걸쳐도 그 손가락의 건반으로 인정한다', off[2] === '63' && (await js('document.querySelector(".kh-finger.on").dataset.finger')) === '3', JSON.stringify(off));
      await js('location.hash = "home"'); await sleep(200); await js('location.hash = "learn"'); await sleep(250);
    }
    const lesson = KEY_LESSONS[i];
    if (lesson.title === '도 레 미') await tapKey(62); // 틀린 건반을 눌러도 멈추지 않는다
    if (lesson.fingers) {
      const shown = await js('[document.querySelector(".kh-finger.on")?.dataset.finger, document.querySelector(".hand-finger.on")?.dataset.finger, document.querySelector(".kh-finger.on")?.dataset.midi]');
      check(`${lesson.title}: 첫 건반에 손가락 ${lesson.fingers[0]}번을 건반과 손 그림에 보여 준다`, shown[0] === String(lesson.fingers[0]) && shown[1] === String(lesson.fingers[0]) && shown[2] === String(lesson.task[0]), JSON.stringify(shown));
    } else {
      check(`${lesson.title}: 건반 위에 다섯 손가락이 도~솔에 놓인다`, (await js('[...document.querySelectorAll(".kh-finger")].map(g => g.dataset.midi).sort().join()')) === '60,62,64,65,67' && (await js('document.querySelectorAll(".hand-finger.on").length')) === 5);
    }
    if (lesson.title === '엄지 넣기') { await tapKey(64); check('엄지 넣기: 미 다음 파에 1번 손가락', (await js('document.querySelector(".kh-finger.on").dataset.finger + ":" + [...document.querySelectorAll(".kh-finger")].map(g => g.dataset.midi).sort().join()')) === '1:65,67,69,71,72'); await shot('06b-learn-thumb'); await tapKey(65); await tap('.btn.go'); await sleep(200); continue; }
    for (const midi of KEY_LESSONS[i].task) await tapKey(midi);
    if (i === KEY_LESSONS.length - 1) await shot('07-learn-last');
    check(`건반 배우기 ${i + 1}단계를 마치면 다음 버튼이 켜진다`, !(await js('document.querySelector(".btn.go").disabled')));
    await tap('.btn.go'); await sleep(200);
  }
  check('건반 배우기를 끝내면 맞히기 놀이로 간다', (await js('location.hash')) === '#quiz');
  check(`배우기 별 ${KEY_LESSONS.length}개`, (await state()).stars === KEY_LESSONS.length, String((await state()).stars));

  // ── 맞히기 놀이
  async function playRound({ wrongFirst = 0 } = {}) {
    for (let n = 0; n < 10; n++) {
      const mode = await js('document.querySelector(".body").dataset.mode');
      const target = Number(await js('document.querySelector(".body").dataset.target'));
      const name = await js(`(() => { const N = ['도','도#','레','레#','미','파','파#','솔','솔#','라','라#','시']; return N[${target} % 12]; })()`);
      if (mode === 'name-to-key' || mode === 'note-to-key') {
        if (n < wrongFirst) { const other = await js(`[...document.querySelectorAll('.kb-key.white')].map(k => Number(k.dataset.midi)).find(m => m !== ${target})`); await tapKey(other); }
        await tapKey(target);
      } else if (mode === 'key-to-name' || mode === 'note-to-name') {
        if (n < wrongFirst) { await js(`[...document.querySelectorAll('.btn.name')].find(b => b.dataset.name !== ${JSON.stringify(name)}).click()`); await sleep(50); }
        await tap(`.btn.name[data-name="${name}"]`);
      } else if (mode === 'key-to-staff') {
        const [x, y] = await js(`(() => { const b = document.querySelector('.staff-note[data-midi="${target}"] rect').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
        await tapAt(x, y);
      } else throw new Error(`모르는 방식: ${mode}`);
      if (!(await js('!!document.querySelector(".cheer")'))) throw new Error(`${n + 1}번 문제(${mode})에서 정답 처리가 안 됨`);
      await sleep(1000);
    }
  }
  await shot('08-quiz-levels');
  check('맞히기 2단계는 처음에 잠겨 있다', await js('document.querySelector(\'[data-level="2"]\').classList.contains("locked")'));
  await tap('[data-level="1"]'); await sleep(200);
  await shot('09-quiz-name-to-key');
  let before = (await state()).stars;
  await playRound({ wrongFirst: 3 });
  await shot('10-quiz-result-fail');
  let st = await state();
  check('세 문제를 틀렸다가 맞히면 별 7개, 다음 단계는 잠긴 채', st.stars - before === 7 && st.quiz.keys === 1, `${st.stars - before}, ${st.quiz.keys}`);
  check('틀린 음이 기록된다', Object.keys(st.misses).length > 0);
  for (let level = 1; level <= 3; level++) {
    await open('home'); await open('quiz');
    await tap(`[data-level="${level}"]`); await sleep(200);
    if (level === 1) { await tapKey((await js('Number(document.querySelector(".body").dataset.target)'))); await sleep(1000); await shot('11-quiz-key-to-name'); await open('home'); await open('quiz'); await tap('[data-level="1"]'); await sleep(200); }
    await playRound();
  }
  st = await state();
  check('세 단계를 통과하면 4단계가 열린다', st.quiz.keys === 4 && st.quizPassed.keys === 3, JSON.stringify(st.quiz));
  await shot('12-quiz-result-pass');
  await open('home');
  check('악보 읽기가 열린다', !(await js('document.querySelector(\'[data-route="staff"]\').classList.contains("locked")')));

  // ── 악보 읽기
  await open('staff'); await shot('13-staff-menu');
  await open('staff-learn'); await shot('14-staff-learn-lines');
  for (let i = 0; i < STAFF_LESSONS.length; i++) {
    if (i === 0) { await tapKey(64); check('보여 줄 음표가 없는 단계에서는 누른 음이 오선보에 나타난다', (await js('document.querySelectorAll(".staff-note").length')) === 1); }
    if (i === 3) await shot('15-staff-learn-doremi');
    if (i === 8) await shot('16-staff-learn-length');
    for (const midi of STAFF_LESSONS[i].task) await tapKey(midi);
    await tap('.btn.go'); await sleep(200);
  }
  check('악보 배우기를 끝내면 악보 맞히기로 간다', (await js('location.hash')) === '#staff-quiz');
  await js('window.__piano.settings.unlockAll = true'); await open('home'); await open('staff-quiz');
  await tap('[data-level="4"]'); await sleep(200);
  await shot('17-staff-quiz-note-to-key');
  await tapKey((await js('Number(document.querySelector(".body").dataset.target)'))); await sleep(1000);
  await shot('18-staff-quiz-key-to-staff');
  await open('home'); await open('staff-quiz'); await tap('[data-level="5"]'); await sleep(200);
  before = (await state()).stars;
  await playRound();
  check('악보 맞히기 한 판(세 가지 방식)을 끝까지 진행한다', (await state()).stars - before === 10);
  await shot('19-staff-quiz-result');

  // ── 노래 치기
  await open('home'); await open('song'); await shot('20-song-list');
  for (const [guide, songId, name] of [['names', 'airplane', '21-song-names'], ['both', 'twinkle', '22-song-both'], ['staff', 'arirang', '23-song-staff']]) {
    await open('home'); await open('song');
    await tap(`[data-guide="${guide}"]`); await sleep(150);
    await js(`document.querySelector('[data-song="${songId}"]').scrollIntoView()`);
    await tap(`[data-song="${songId}"]`); await sleep(200);
    const song = SONGS.find((x) => x.id === songId);
    for (let i = 0; i < song.notes.length; i++) {
      if (i === 5) await shot(name);
      if (i === 0 && guide !== 'staff') { const f = await js('[document.querySelector(".kh-finger.on")?.dataset.finger, document.querySelector(".hand-finger.on")?.dataset.finger]'); check(`노래 치기(${guide}): 첫 음의 손가락을 건반과 손 그림에 보여 준다`, f[0] && f[0] === f[1], JSON.stringify(f)); }
      if (i === 0 && guide === 'staff') check('악보만: 건반 위에는 손 모양이 없고 위쪽 손 그림만 보인다', (await js('document.querySelector(".kb-hand") === null && document.querySelectorAll(".hand-finger.on").length === 1')));
      if (i === 0 && guide === 'both') check('악보 + 계이름: 음표 위에 손가락 번호가 있다', (await js('document.querySelectorAll(".staff-finger").length')) === song.notes.length);
      if (i === 2) await tapKey(song.notes[i].midi === 60 ? 62 : 60); // 틀린 음은 제자리
      await tapKey(song.notes[i].midi);
    }
    check(`노래 끝까지 치기: ${song.title} (${guide})`, await js('!!document.querySelector(".overlay")') && (await state()).songs[songId] === true);
  }
  await shot('24-song-done');
  await open('home'); await open('song'); await tap('[data-song="hot-cross-buns"]'); await sleep(200);
  await tap('[data-act="listen"]'); await sleep(1200);
  check('듣기를 누르면 곡이 재생된다', (await sounding()).length > 0);
  await tapKey(64);
  await tap('[data-act="listen"]'); await sleep(150);
  check('듣는 동안에는 건반을 눌러도 진행되지 않는다', (await js('document.querySelector(".name-chip.current").dataset.index')) === '0');
  check('그만을 누르면 멈춘다', (await sounding()).length === 0);

  // ── 실제 피아노 모드
  await open('settings'); await shot('25-settings');
  await tap('[data-mode="real"]'); await sleep(250);
  check('실제 피아노 모드로 바뀐다', (await js('window.__piano.settings.mode')) === 'real');
  await open('song'); await tap('[data-song="airplane"]'); await sleep(200);
  const real = await js('(() => { const k = document.querySelector(".kb-key.white").getBoundingClientRect(); return { w: k.width, fingers: document.querySelectorAll(".kh-finger").length, n: document.querySelectorAll(".kb-key.white").length }; })()');
  check('실제 크기 건반: 폭 23.5mm, 건반 위 손가락 5개', Math.abs(real.w - 23.5 * 1280 / 237) < 1 && real.fingers === 5, JSON.stringify(real));
  await shot('26-real-song');
  const [nx, ny] = await center('.names-strip');
  for (let i = 0; i < 4; i++) await tapAt(nx, ny);
  check('실제 피아노 모드: 화면을 누르면 다음 음으로 넘어간다', (await js('document.querySelectorAll(".name-chip.done").length')) === 4);
  await open('learn'); await shot('27-real-learn');
  await open('settings'); await tap('[data-mode="tablet"]'); await sleep(250);

  await js('window.__piano.settings.fingers = false'); await open('home'); await open('learn');
  check('손가락 안내를 끄면 손 그림과 건반 위 손 모양이 없다', await js('document.querySelector(".hand") === null && document.querySelector(".kb-hand") === null'));
  await js('window.__piano.settings.fingers = true; window.__piano.settings.realSize = true'); await open('home'); await open('song'); await tap('[data-song="airplane"]'); await sleep(200);
  const rs = await js('(() => { const k = document.querySelector(".kb-key.white").getBoundingClientRect(); return k.width; })()');
  await tapKey(64);
  check('건반을 실제 크기로: 태블릿 모드에서도 23.5mm 폭이고 직접 칠 수 있다', Math.abs(rs - 23.5 * 1280 / 237) < 1 && (await js('document.querySelectorAll(".name-chip.done").length')) === 1, String(rs));
  await shot('28-realsize-song');
  await js('window.__piano.settings.realSize = false'); await open('home');

  check('여기까지 스크립트 오류 없음', (await errors()).length === 0, JSON.stringify(await errors()));

  // ── 깨진 저장값
  await js('localStorage.setItem("piano-kids-progress-v1", "{{{"); localStorage.setItem("piano-kids-settings-v1", "[1,2")');
  await open('home', { reload: true });
  check('저장값이 깨져도 처음 화면이 뜬다', (await js('document.querySelectorAll(".home-grid .card").length')) === 5 && (await errors()).length === 0 && (await state()).stars === 0);

  // ── 음성 기능이 없는 기기
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'Object.defineProperty(window, "speechSynthesis", { value: undefined }); window.SpeechSynthesisUtterance = undefined;' });
  // ── 음원을 못 받는 상태
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*.mp3'] });
  await open('learn', { reload: true });
  await sleep(500);
  check('음원이 하나도 없는 상태', (await js('window.__piano.audio.loadedCount()')) === 0);
  for (const midi of KEY_LESSONS[0].task) await tapKey(midi);
  check('음성 기능이 없어도 배우기가 진행된다', !(await js('document.querySelector(".btn.go").disabled')));
  const k = await keyPoint(61);
  await touch('touchStart', [k]); await sleep(80);
  check('음원이 없어도 합성음으로 소리가 난다', (await sounding()).includes(61));
  await touch('touchEnd', []); await sleep(80);
  check('음원·음성 없이도 스크립트 오류 없음', (await errors()).length === 0, JSON.stringify(await errors()));
} catch (err) {
  check(`점검 중단: ${err.message}`, false);
  try { await shot('99-error'); } catch { /* 무시 */ }
} finally {
  try { ws?.close(); } catch { /* 무시 */ }
  chrome.kill();
  server.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}개 통과, ${failed}개 실패. 화면: ${SHOTS}`);
  process.exit(failed ? 1 : 0);
}
