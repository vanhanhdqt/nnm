import test from 'node:test';
import assert from 'node:assert/strict';
import { createWavBuffer, mergeFloat32Chunks } from './audioEncoder';

test('mergeFloat32Chunks concatenates PCM buffers in order', () => {
  const merged = mergeFloat32Chunks([new Float32Array([0.1, 0.2]), new Float32Array([0.3, -0.4])]);
  assert.equal(merged.length, 4);
  assert.ok(Math.abs(merged[0] - 0.1) < 1e-6);
  assert.ok(Math.abs(merged[3] - -0.4) < 1e-6);
});

test('createWavBuffer produces valid 44-byte RIFF WAVE PCM header and sample payload', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1.0]);
  const right = new Float32Array([0, -0.5, 0.5, -1.0]);
  const wav = createWavBuffer(left, right, 44100);

  // 44 header bytes + 4 frames * 2 channels * 2 bytes = 60 bytes
  assert.equal(wav.byteLength, 60);

  const riff = String.fromCharCode(wav[0], wav[1], wav[2], wav[3]);
  const wave = String.fromCharCode(wav[8], wav[9], wav[10], wav[11]);
  const fmt = String.fromCharCode(wav[12], wav[13], wav[14], wav[15]);
  const data = String.fromCharCode(wav[36], wav[37], wav[38], wav[39]);

  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
  assert.equal(fmt, 'fmt ');
  assert.equal(data, 'data');

  const view = new DataView(wav.buffer);
  assert.equal(view.getUint32(4, true), 52); // fileSize - 8
  assert.equal(view.getUint16(22, true), 2); // stereo channels
  assert.equal(view.getUint32(24, true), 44100); // sample rate
  assert.equal(view.getUint32(40, true), 16); // data payload bytes
});
