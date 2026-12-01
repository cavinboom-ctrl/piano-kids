// 피아노 소리. 녹음 음원을 쓰고, 음원이 없으면 합성음으로 대신한다.
import { noteName, sampleFor, sampleMidis } from './core/notes.js';

const RELEASE = 0.4; // 손을 뗀 뒤 소리가 줄어드는 시간(초)
const buffers = new Map(); // 음원 음 → { buffer, offset }
const voices = new Map(); // 울리는 음 → { gain, node, timer }
let ctx = null;
let master = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  return ctx;
}

// 브라우저는 첫 터치 뒤에야 소리를 허락한다.
export function unlock() {
  const c = ensure();
  if (c && c.state !== 'running') c.resume().catch(() => {});
}

// mp3 앞에 붙는 무음을 건너뛰어 터치 후 소리 지연을 줄인다.
function leadingSilence(buffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, buffer.sampleRate * 0.2);
  for (let i = 0; i < limit; i++) {
    if (Math.abs(data[i]) > 0.004) return Math.max(0, i / buffer.sampleRate - 0.002);
  }
  return 0;
}

async function loadOne(base, midi) {
  const c = ensure();
  if (!c || buffers.has(midi)) return;
  const res = await fetch(`${base}/${noteName(midi)}.mp3`);
  if (!res.ok) throw new Error(`음원 없음: ${noteName(midi)}`);
  const buffer = await c.decodeAudioData(await res.arrayBuffer());
  buffers.set(midi, { buffer, offset: leadingSilence(buffer) });
}

// 가운데 도 근처부터 먼저 받는다. 실패해도 합성음이 있으니 멈추지 않는다.
export async function loadSamples(base = 'audio/piano') {
  const order = sampleMidis().sort((a, b) => Math.abs(a - 66) - Math.abs(b - 66));
  for (const midi of order) {
    try { await loadOne(base, midi); } catch { /* 합성음으로 대신한다 */ }
  }
  return buffers.size;
}

export const loadedCount = () => buffers.size;

function startVoice(midi, c) {
  const gain = c.createGain();
  gain.connect(master);
  const { sample, rate } = sampleFor(midi);
  const entry = buffers.get(sample);
  const now = c.currentTime;
  let node;
  if (entry) {
    node = c.createBufferSource();
    node.buffer = entry.buffer;
    node.playbackRate.value = rate;
    gain.gain.setValueAtTime(1, now);
    node.connect(gain);
    node.start(now, entry.offset);
  } else {
    node = c.createOscillator();
    node.type = 'triangle';
    node.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 1.8);
    node.connect(gain);
    node.start(now);
  }
  return { gain, node, timer: null };
}

function endVoice(voice, c) {
  clearTimeout(voice.timer);
  const now = c.currentTime;
  try {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(voice.gain.gain.value, 0.0001), now);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + RELEASE);
    voice.node.stop(now + RELEASE + 0.05);
  } catch { /* 이미 끝난 소리 */ }
}

export function play(midi, { duration } = {}) {
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  const old = voices.get(midi);
  if (old) endVoice(old, c);
  const voice = startVoice(midi, c);
  voices.set(midi, voice);
  if (duration) voice.timer = setTimeout(() => stop(midi), duration * 1000);
}

export function stop(midi) {
  const voice = voices.get(midi);
  if (!voice || !ctx) return;
  voices.delete(midi);
  endVoice(voice, ctx);
}

export function stopAll() {
  for (const midi of [...voices.keys()]) stop(midi);
}

export const soundingNotes = () => [...voices.keys()];
