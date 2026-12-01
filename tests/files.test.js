// 오프라인 저장 목록과 실제 파일이 어긋나지 않는지 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleMidis, noteName } from '../js/core/notes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function swFiles() {
  const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const listeners = {};
  const self = { addEventListener: (name, fn) => { listeners[name] = fn; } };
  // FILES 배열을 꺼내기 위해 스크립트 끝에 반환문을 붙여 실행한다.
  return new Function('self', 'caches', `${src}\nreturn FILES;`)(self, {});
}

function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
}

test('오프라인 저장 목록의 파일이 모두 있다', () => {
  for (const f of swFiles()) {
    if (f === './') continue;
    assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  }
});

test('앱이 쓰는 파일이 모두 오프라인 저장 목록에 있다', () => {
  const listed = new Set(swFiles());
  const needed = [...walk('js'), ...walk('css'), ...walk('audio'), ...walk('icons'), 'index.html', 'manifest.webmanifest'];
  for (const f of needed) assert.ok(listed.has(f), `sw.js에 없음: ${f}`);
});

test('음원 파일 30개가 이름 규칙대로 있다', () => {
  for (const midi of sampleMidis()) {
    const f = path.join(ROOT, 'audio/piano', `${noteName(midi)}.mp3`);
    assert.ok(fs.existsSync(f) && fs.statSync(f).size > 1000, noteName(midi));
  }
});

test('매니페스트 아이콘이 있다', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.orientation, 'landscape');
  for (const icon of m.icons) assert.ok(fs.existsSync(path.join(ROOT, icon.src)), icon.src);
});
