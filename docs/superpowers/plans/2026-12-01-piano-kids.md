# 어린이 피아노 학습 앱 구현 계획

> **작업자에게:** superpowers:executing-plans 방식으로 작업 단위별로 진행한다. 각 단계는 체크박스(`- [ ]`)로 추적한다.

**목표:** 갤럭시탭 A9+ 크롬에서 동작하는 설치형 웹앱으로, 건반 위치 익히기 · 악보 읽기 · 동요 연주를 제공한다.

**구조:** 빌드 단계 없는 ES 모듈 웹앱. 음 계산·곡 진행·문제 출제·진행 기록은 화면과 분리된 순수 모듈(`js/core/`)로 두고 `node --test`로 검증한다. 건반 입력은 "음이 눌렸다"는 공통 신호(`js/input.js`)로 흐르고, 소리와 각 화면이 이 신호를 구독한다.

**기술:** HTML / CSS / JavaScript(ES 모듈), Web Audio, SVG, 서비스 워커, Node 내장 테스트 러너.

**설계 문서:** `docs/superpowers/specs/2026-12-01-piano-kids-design.md`

## 전체 제약

- 대상: 갤럭시탭 A9+ 크롬, 가로 고정, 화면 가로 약 237mm, CSS 기준 약 1280×800.
- 프레임워크·빌드 도구·외부 CDN 금지. 모든 파일은 앱 폴더 안에 있고 상대 경로로 불러온다(GitHub Pages 하위 경로에서도 동작).
- 태블릿 모드 기본 건반: C4~C5(흰 건반 8개). 실제 피아노 모드: 흰 건반 폭 23.5mm.
- 악보 범위: 높은음자리표 C4~C5, 흰 건반 음만.
- 곡: 저작권이 끝난 멜로디만, 가사 없음, C4~C5 흰 건반 안.
- 틀렸을 때 감점·경고음 없음. 정답 건반이 깜빡이고 다시 시도.
- 화면의 모든 글은 한국어, 한 문장 이내.
- 음원: FluidR3_GM 피아노(CC BY 3.0, midi-js-soundfonts). 앱 안에 출처를 표시한다.
- 커밋은 사용자가 요청할 때만 한다.

## 점검 초점

1. 음원 파일을 못 불러온 상태에서 건반을 누름 → 합성음으로라도 소리가 난다.
2. 저장된 진행 기록이 깨졌거나 예전 형식 → 초기값으로 시작하고 멈추지 않는다.
3. 손가락을 누른 채 옆 건반으로 미끄러짐, 화면 밖으로 나감 → 소리가 계속 울리며 남지 않는다.
4. 음성 읽기 기능이 없는 기기 → 글과 그림만으로 모든 단계가 진행된다.
5. 화면 전환 중 손가락이 건반 위에 있음 → 이전 화면의 구독과 소리가 정리된다.

---

## 파일 구조

```
index.html              앱 껍데기
manifest.webmanifest    홈 화면 설치 정보
sw.js                   오프라인 저장
css/app.css
js/main.js              화면 전환(주소의 # 뒤 이름), 첫 터치 때 소리 켜기
js/input.js             음 신호 버스
js/audio.js             음원 재생
js/settings.js          설정 읽기/쓰기
js/speech.js            음성 안내
js/core/notes.js        음 계산
js/core/songs.js        곡 데이터와 해석
js/core/quiz.js         문제 출제
js/core/progress.js     별·단계 기록
js/core/songplayer.js   곡 진행 상태
js/core/lessons.js      배우기 단계와 맞히기 단계 정의
js/ui/keyboard.js       건반
js/ui/minimap.js        88건반 미니 지도
js/ui/staff.js          오선보(SVG)
js/screens/home.js learn.js quiz.js staffread.js song.js free.js settings.js
audio/piano/*.mp3       단3도 간격 음원 30개
icons/                  앱 아이콘
tests/*.test.js
tools/fetch-samples.sh  음원 받기
tools/make-icons.py     아이콘 만들기
tools/browser-check.mjs 크롬을 띄워 화면별 동작 확인
```

## 작업 1: 음 계산 (`js/core/notes.js`)

**만드는 것**
- `isBlack(midi): boolean`
- `solfege(midi): string` — 60 → `'도'`, 61 → `'도#'`
- `letter(midi): string` — 60 → `'C'`
- `noteName(midi): string` — 60 → `'C4'`, 63 → `'Eb4'` (음원 파일 이름 규칙: 플랫 표기)
- `colorOf(midi): string` — 도 빨강, 레 주황, 미 노랑, 파 초록, 솔 하늘, 라 파랑, 시 보라
- `staffStep(midi): number` — 높은음자리표 첫째 줄(E4)을 0으로 한 온음계 칸 수. C4 → -2, G4 → 2, C5 → 5. 검은 건반은 아래 흰 건반과 같은 값.
- `whiteKeys(startMidi, count): number[]`
- `sampleFor(midi): {sample: number, rate: number}` — 21부터 3 간격 음원 중 가장 가까운 것과 재생 속도
- `MIDDLE_C = 60`, `PIANO_LOW = 21`, `PIANO_HIGH = 108`

- [ ] `tests/notes.test.js`: 위 예시 값, `whiteKeys(60,8)`이 `[60,62,64,65,67,69,71,72]`, `sampleFor(61)`이 `{sample:60, rate:2^(1/12)}`, `sampleFor(108).sample === 108`
- [ ] 실패 확인 → 구현 → `node --test` 통과

## 작업 2: 곡 데이터 (`js/core/songs.js`)

**만드는 것**
- 곡 문자열 형식: 공백으로 나눈 토큰. `c d e f g a b`는 C4~B4, `C`는 C5, 뒤의 숫자는 박(생략하면 1). 예: `e1.5 d.5 c d`. `|`는 무시.
- `parseSong(text): {midi:number, beats:number}[]`
- `SONGS: {id, title, meter, level, notes}[]` — level 1(음 3개) → 3(한 옥타브) 순.
- 수록: 따끈따끈 빵, 비행기, 똑같아요, 작은 별, 나비야, 곰 세 마리, 머리 어깨 무릎 발, 주먹 쥐고 손을 펴서, 환희의 송가, 맥도날드 아저씨 농장, 상어 가족, 징글벨, 아리랑.
- 설계 문서의 생일 축하 노래·열 꼬마 인디언은 한 옥타브 흰 건반에 들어가지 않아 뺀다. 퐁당퐁당은 정확한 멜로디를 확인하지 못해 뺀다.

- [ ] `tests/songs.test.js`: 모든 곡의 음이 60~72 흰 건반, 박이 `.5 1 1.5 2 3 4` 중 하나, 전체 박의 합이 `meter`의 배수, id 중복 없음, `parseSong('e1.5 C')`가 `[{midi:64,beats:1.5},{midi:72,beats:1}]`, 모르는 토큰은 오류
- [ ] 실패 확인 → 구현 → 통과

## 작업 3: 문제 출제와 진행 기록 (`js/core/quiz.js`, `progress.js`, `lessons.js`)

**만드는 것**
- `pickQuestion(pool: number[], misses: Record<number,number>, last: number|null, rand = Math.random): number` — 직전 문제와 같은 음은 피하고(음이 2개 이상일 때), 틀린 횟수만큼 가중치를 더한다(가중치 = 1 + min(틀린 횟수, 4)).
- `createRound(pool, total = 10)` → `{ next(misses, rand), answer(midi): 'correct'|'wrong', done, firstTry, total }`. 첫 시도에 맞힌 것만 `firstTry`에 센다. `passed`는 `firstTry >= 8`.
- `createProgress(storage)` → `{ state, addStars(n), completeLearn(kind, index), unlockQuiz(kind, level), songDone(id), miss(midi), hit(midi), reset() }`. `kind`는 `'keys' | 'staff'`. `storage`는 `getItem/setItem`만 있으면 된다. 저장 키 `piano-kids-progress-v1`. 읽은 값이 깨졌으면 초기값.
- `staffUnlocked(state): boolean` — 건반 맞히기 3단계(한 옥타브)를 통과했으면 참.
- `lessons.js`: `KEY_LESSONS`, `KEY_QUIZ_LEVELS`, `STAFF_LESSONS`, `STAFF_QUIZ_LEVELS`. 각 맞히기 단계는 `{title, pool, labels: boolean, color: boolean, modes}`.
  - 건반: ①도레미 ②파솔라시도 ③한 옥타브 ④이름 없이 ⑤다른 옥타브에서
  - 악보: ①도레미 ②파솔 ③라시도 ④한 옥타브(색 있음) ⑤검은 음표만

- [ ] `tests/quiz.test.js`: 직전 음 회피, 가중치(틀린 음이 더 자주 나옴: 고정 난수열로 확인), 10문제 뒤 `done`, 틀린 뒤 맞히면 `firstTry` 불변
- [ ] `tests/progress.test.js`: 저장 후 다시 읽기, 깨진 JSON → 초기값, `staffUnlocked` 경계, `reset`
- [ ] 실패 확인 → 구현 → 통과

## 작업 4: 곡 진행 (`js/core/songplayer.js`)

**만드는 것**
- `createSongPlayer(notes)` → `{ index, current, press(midi): 'correct'|'wrong'|'finished', advance(): 'correct'|'finished', finished, restart() }`. 마지막 음을 맞히면 `'finished'`. `advance()`는 실제 피아노 모드에서 음 확인 없이 넘길 때 쓴다.

- [ ] `tests/songplayer.test.js`: 맞는 음만 진행, 틀린 음은 제자리, 끝난 뒤 입력 무시, `restart`
- [ ] 실패 확인 → 구현 → 통과

## 작업 5: 소리와 입력 (`js/input.js`, `js/audio.js`, `tools/fetch-samples.sh`)

**만드는 것**
- `input.js`: `noteOn(midi, source)`, `noteOff(midi, source)`, `onNote(fn): () => void`(구독 해제 함수 반환), `allOff()`.
- `audio.js`: `unlock()`(첫 터치 때 호출), `play(midi, {duration?})`, `stop(midi)`, `stopAll()`, `setMuted(bool)`, `loadSamples(base)`.
  - 음원은 C4~C5 근처부터 먼저 받고 나머지는 뒤에서 받는다.
  - mp3 앞쪽 무음을 디코딩 후 건너뛰어 재생한다(터치 후 소리 지연 줄이기).
  - 음원이 없으면 합성음으로 대신한다.
  - 뗄 때 0.25초에 걸쳐 줄인다.
- `tools/fetch-samples.sh`: `https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/acoustic_grand_piano-mp3/<이름>.mp3`에서 21~108, 3 간격 30개를 `audio/piano/`로 받는다.

- [ ] 음원 30개 받기, 전체 용량 확인
- [ ] 구현 (브라우저 확인은 작업 11)

## 작업 6: 건반 · 미니 지도 · 앱 껍데기 · 자유 연주 · 설정

**만드는 것**
- `ui/keyboard.js`: `createKeyboard(el, {start, whiteCount, labels, colors, english, fingers, keyWidthPx?, interactive})` → `{ setRange(start, whiteCount), highlight(midis, cls), clearHighlight(), blink(midi), setOptions(o), destroy() }`. 포인터 이벤트로 손가락별 추적, 미끄러지면 이전 음을 끄고 새 음을 켠다. `pointercancel`·화면 이탈 때 끈다.
- `ui/minimap.js`: `createMinimap(el, {onPick})` → `{ setWindow(start, endMidi) }`. 가운데 도에 표시.
- `settings.js`: `{mode: 'tablet'|'real', english, voice, mute, pxPerMm, unlockAll}`. 저장 키 `piano-kids-settings-v1`. `pxPerMm` 기본값은 `innerWidth / 237`.
- `screens/settings.js`: 모드 전환, 영어 이름, 음성 안내, 화면 건반 소리, 모두 열기, 건반 크기 맞추기(100원 동전 지름 24mm 원에 맞추는 슬라이더), 기록 초기화, 음원 출처.
- `main.js`: `#home #learn #quiz #staff #song #free #settings`. 화면 모듈은 `mount(root, ctx): () => void`. 화면을 바꿀 때 이전 화면의 해제 함수와 `allOff()`를 부른다.
- `screens/home.js`: 큰 버튼 다섯 개와 별 개수, 잠긴 메뉴 표시.
- `screens/free.js`: 한 옥타브/두 옥타브 전환, 옥타브 이동, 친 음을 오선보에 찍는 보기(작업 8 뒤 연결).

- [ ] 구현

## 작업 7: 건반 배우기 · 맞히기 놀이 (`screens/learn.js`, `screens/quiz.js`)

- 배우기: `KEY_LESSONS` 순서대로 한 문장 안내 + 음성 → 지정된 건반을 직접 눌러 보면 다음 단계.
- 맞히기: 단계 선택 → 10문제. 두 가지 방식(이름 → 건반, 건반 → 이름 버튼)을 번갈아. 맞으면 별, 틀리면 정답 건반이 깜빡이고 다시. 8개 이상 첫 시도 정답이면 다음 단계가 열린다.

- [ ] 구현

## 작업 8: 오선보와 악보 읽기 (`ui/staff.js`, `screens/staffread.js`)

**만드는 것**
- `createStaff(el, {clef: true})` → `{ setNotes(notes, {labels, colors, meter}), setCurrent(index), flash(index), onPick(fn), showTarget(midi|null), destroy() }`. `notes`는 `{midi, beats}[]`. 음표 길이: 8분(.5)·4분(1)·점4분(1.5)·2분(2)·점2분(3)·온음표(4). 가운데 도의 덧줄, B4 이상은 기둥을 아래로. 음이 많으면 가로로 스크롤하고 현재 음을 따라간다. `onPick`은 줄·칸을 눌렀을 때 그 자리의 음을 알려 준다.
- 악보 읽기 화면: 위에 오선보, 아래에 건반. 건반을 누르면 음표가 찍히고, 오선보 자리를 누르면 건반이 빛난다. 배우기 단계(`STAFF_LESSONS`)와 맞히기 단계(`STAFF_QUIZ_LEVELS`: 음표 → 건반, 건반 → 오선보 자리, 음표 → 이름).

- [ ] 구현

## 작업 9: 노래 치기 (`screens/song.js`)

- 곡 목록(쉬운 순, 끝낸 곡 표시) → 안내 단계 선택(계이름 줄 / 악보+계이름 / 악보만. 악보 읽기가 열리기 전에는 첫 단계만).
- 듣기 버튼: 박에 맞춰 자동 재생(1박 0.5초).
- 태블릿 모드: 맞는 건반을 누르면 진행. 실제 피아노 모드: 화면을 누르면 다음 음, 또는 자동 진행.
- 끝나면 축하 화면과 별.

- [ ] 구현

## 작업 10: 설치와 오프라인 (`manifest.webmanifest`, `sw.js`, `icons/`, `tools/make-icons.py`)

- 매니페스트: `display: fullscreen`, `orientation: landscape`, 192·512 아이콘.
- 서비스 워커: 모든 파일을 미리 저장하고 저장본 우선으로 응답. 버전 문자열을 바꾸면 새로 받는다.

- [ ] 구현

## 작업 11: 브라우저 확인과 안내서 (`tools/browser-check.mjs`, `README.md`)

- 크롬을 1280×800으로 띄워 각 화면을 열고, 스크립트 오류가 없는지, 건반 터치로 음 신호가 나오는지, 맞히기 한 판과 곡 하나가 끝까지 진행되는지 확인하고 화면을 저장한다.
- 점검 초점 1~5를 이 스크립트에서 확인한다(음원 없는 경로, 깨진 저장값, 미끄러짐, 음성 기능 제거, 화면 전환 중 누름).
- `README.md`: PC에서 실행하는 법, 태블릿에서 여는 법.

- [ ] 전체 `node --test` 통과
- [ ] 브라우저 확인 통과
