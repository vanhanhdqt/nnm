/**
 * Encodes stereo or mono Float32 PCM chunks into a standard RIFF WAVE (.wav) byte buffer.
 * Pure TypeScript, zero external dependencies, deterministic output.
 */
export function createWavBuffer(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  sampleRate: number
): Uint8Array {
  const numChannels = rightChannel ? 2 : 1;
  const numFrames = leftChannel.length;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  // RIFF header
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');

  // fmt subchunk
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data subchunk
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    const lSample = Math.max(-1, Math.min(1, leftChannel[i]));
    view.setInt16(offset, lSample < 0 ? lSample * 0x8000 : lSample * 0x7fff, true);
    offset += 2;

    if (rightChannel) {
      const rSample = Math.max(-1, Math.min(1, rightChannel[i] ?? lSample));
      view.setInt16(offset, rSample < 0 ? rSample * 0x8000 : rSample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

export function mergeFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.length;
  }
  const result = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export function encodeChunksToWavBlob(
  leftChunks: Float32Array[],
  rightChunks: Float32Array[],
  sampleRate: number
): Blob {
  const mergedLeft = mergeFloat32Chunks(leftChunks);
  const mergedRight = rightChunks.length === leftChunks.length ? mergeFloat32Chunks(rightChunks) : null;
  const wavBytes = createWavBuffer(mergedLeft, mergedRight, sampleRate);
  const copy = new Uint8Array(wavBytes.byteLength);
  copy.set(wavBytes);
  return new Blob([copy.buffer], { type: 'audio/wav' });
}
