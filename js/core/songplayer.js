// 곡 진행 상태. 맞는 음을 눌러야 다음으로 넘어간다.

export function createSongPlayer(notes) {
  let index = 0;
  const step = () => {
    index++;
    return index >= notes.length ? 'finished' : 'correct';
  };
  return {
    get index() { return index; },
    get current() { return index < notes.length ? notes[index] : null; },
    get finished() { return index >= notes.length; },
    press(midi) {
      if (index >= notes.length) return 'finished';
      if (midi !== notes[index].midi) return 'wrong';
      return step();
    },
    // 실제 피아노 모드: 음 확인 없이 넘긴다.
    advance() {
      if (index >= notes.length) return 'finished';
      return step();
    },
    restart() { index = 0; },
  };
}
