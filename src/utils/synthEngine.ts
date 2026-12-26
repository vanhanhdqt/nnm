import type { AudioOutputFormat, SunoTrack, SynthPreset } from '../types/suno';
import { encodeChunksToWavBlob } from './audioEncoder';

export interface ActiveRecordingSession {
  analyser: AnalyserNode;
  setMonitorMute: (muted: boolean) => void;
  stopAndExport: () => Promise<{ blob: Blob; durationSec: number; actualFormat: AudioOutputFormat }>;
  cancel: () => void;
}

export interface ActivePreviewSession {
  analyser: AnalyserNode;
  stop: () => void;
}

interface PresetConfig {
  bpm: number;
  chords: number[][];
  bassNotes: number[];
  arpNotes: number[];
  waveform: OscillatorType;
}

const PRESET_CONFIGS: Record<SynthPreset, PresetConfig> = {
  midnight: {
    bpm: 84,
    // Dm9 -> Gm7 -> Cmaj9 -> A7alt
    chords: [
      [293.66, 349.23, 440.0, 523.25],
      [196.0, 233.08, 293.66, 349.23],
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 277.18, 329.63, 392.0],
    ],
    bassNotes: [73.42, 98.0, 65.41, 55.0],
    arpNotes: [587.33, 659.25, 523.25, 440.0, 392.0, 523.25],
    waveform: 'triangle',
  },
  lofi: {
    bpm: 76,
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
    bassNotes: [87.31, 82.41, 73.42, 65.41],
    arpNotes: [523.25, 440.0, 392.0, 349.23, 329.63, 392.0],
    waveform: 'sine',
  },
  solar: {
    bpm: 96,
    // Cmaj7 -> Gmaj7 -> Am7 -> Fmaj7
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 369.99],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
    ],
    bassNotes: [65.41, 98.0, 110.0, 87.31],
    arpNotes: [523.25, 659.25, 783.99, 659.25, 587.33, 493.88],
    waveform: 'triangle',
  },
};

function startSynthArrangement(ctx: AudioContext, destination: AudioNode, preset: SynthPreset): () => void {
  const config = PRESET_CONFIGS[preset] || PRESET_CONFIGS.midnight;
  const stepMs = (60 / config.bpm / 2) * 1000; // Eighth-note pulse
  let stepIndex = 0;

  const masterBus = ctx.createGain();
  masterBus.gain.value = 0.72;
  masterBus.connect(destination);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2600;
  filter.connect(masterBus);

  const triggerStep = () => {
    const now = ctx.currentTime;
    const barStep = stepIndex % 8;
    const chordIdx = Math.floor(stepIndex / 8) % config.chords.length;

    // Warm chord pad on beat 1 and beat 5
    if (barStep === 0 || barStep === 4) {
      const chord = config.chords[chordIdx];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = config.waveform;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.085, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (stepMs * 3.8) / 1000);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(now);
        osc.stop(now + (stepMs * 4) / 1000);
      });
    }

    // Bass groove
    if (barStep === 0 || barStep === 3 || barStep === 6) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(config.bassNotes[chordIdx], now);

      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      bassOsc.connect(bassGain);
      bassGain.connect(masterBus);
      bassOsc.start(now);
      bassOsc.stop(now + 0.36);
    }

    // Melodic arpeggio
    const arpFreq = config.arpNotes[stepIndex % config.arpNotes.length];
    const arpOsc = ctx.createOscillator();
    const arpGain = ctx.createGain();
    arpOsc.type = 'sine';
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpGain.gain.setValueAtTime(0.001, now);
    arpGain.gain.exponentialRampToValueAtTime(0.07, now + 0.015);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    arpOsc.connect(arpGain);
    arpOsc.connect(filter);
    arpOsc.start(now);
    arpOsc.stop(now + 0.26);

    // Soft Kick drum on 0 and 4
    if (barStep === 0 || barStep === 4) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(135, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kickGain.gain.setValueAtTime(0.32, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      kickOsc.connect(kickGain);
      kickGain.connect(masterBus);
      kickOsc.start(now);
      kickOsc.stop(now + 0.2);
    }

    // Crisp Hi-hat tick
    const hatOsc = ctx.createOscillator();
    const hatFilter = ctx.createBiquadFilter();
    const hatGain = ctx.createGain();
    hatOsc.type = 'square';
    hatOsc.frequency.setValueAtTime(barStep % 2 === 0 ? 4800 : 6400, now);
    hatFilter.type = 'highpass';
    hatFilter.frequency.value = 4200;
    hatGain.gain.setValueAtTime(0.025, now);
    hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    hatOsc.connect(hatFilter);
    hatFilter.connect(hatGain);
    hatGain.connect(masterBus);
    hatOsc.start(now);
    hatOsc.stop(now + 0.05);

    stepIndex += 1;
  };

  triggerStep();
  const intervalId = window.setInterval(triggerStep, stepMs);

  return () => {
    window.clearInterval(intervalId);
    try {
      masterBus.disconnect();
    } catch {
      // ignore disconnect errors
    }
  };
}

export async function startTrackPreview(track: SunoTrack): Promise<ActivePreviewSession> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;
  analyser.connect(ctx.destination);

  let cleanupSource: () => void = () => {};

  if (track.sourceType === 'live-suno' && track.audioUrl) {
    const audioEl = new Audio(`/api/suno/audio?url=${encodeURIComponent(track.audioUrl)}`);
    audioEl.crossOrigin = 'anonymous';
    const mediaSource = ctx.createMediaElementSource(audioEl);
    mediaSource.connect(analyser);

    try {
      await audioEl.play();
      cleanupSource = () => {
        audioEl.pause();
        audioEl.src = '';
        mediaSource.disconnect();
      };
    } catch {
      // Fallback to studio synth if remote CDN stream fails
      cleanupSource = startSynthArrangement(ctx, analyser, track.synthPreset || 'midnight');
    }
  } else {
    cleanupSource = startSynthArrangement(ctx, analyser, track.synthPreset || 'midnight');
  }

  return {
    analyser,
    stop: () => {
      cleanupSource();
      ctx.close().catch(() => {});
    },
  };
}

export async function startTrackRecording(options: {
  track: SunoTrack;
  format: AudioOutputFormat;
  monitorMuted: boolean;
  useSystemTabAudio?: boolean;
  onDurationDetected?: (durationSec: number) => void;
  onNaturalEnd?: () => void;
}): Promise<ActiveRecordingSession> {
  const { track, format, monitorMuted, useSystemTabAudio, onDurationDetected, onNaturalEnd } = options;

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;

  const speakerGain = ctx.createGain();
  speakerGain.gain.value = monitorMuted ? 0 : 0.85;
  analyser.connect(speakerGain);
  speakerGain.connect(ctx.destination);

  const startedAt = Date.now();
  let cleanupSource: () => void = () => {};
  let tabStream: MediaStream | null = null;

  if (useSystemTabAudio) {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      await ctx.close();
      throw new Error('Trình duyệt hiện tại không hỗ trợ ghi âm trực tiếp từ Tab.');
    }
    tabStream = await navigator.mediaDevices.getDisplayMedia({
      audio: true,
      video: true,
    });
    const audioTracks = tabStream.getAudioTracks();
    if (audioTracks.length === 0) {
      tabStream.getTracks().forEach((t) => t.stop());
      await ctx.close();
      throw new Error('Bạn chưa bật tùy chọn "Chia sẻ âm thanh tab" khi chọn Tab Suno.');
    }
    const streamSource = ctx.createMediaStreamSource(new MediaStream(audioTracks));
    streamSource.connect(analyser);
    cleanupSource = () => {
      tabStream?.getTracks().forEach((t) => t.stop());
      streamSource.disconnect();
    };
  } else if (track.sourceType === 'live-suno' && track.audioUrl) {
    const audioEl = new Audio(`/api/suno/audio?url=${encodeURIComponent(track.audioUrl)}`);
    audioEl.crossOrigin = 'anonymous';
    audioEl.loop = false;
    const mediaSource = ctx.createMediaElementSource(audioEl);
    mediaSource.connect(analyser);

    const handleLoadedMeta = () => {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        onDurationDetected?.(Math.round(audioEl.duration));
      }
    };
    const handleEnded = () => {
      onNaturalEnd?.();
    };
    audioEl.addEventListener('loadedmetadata', handleLoadedMeta);
    audioEl.addEventListener('ended', handleEnded);

    try {
      await Promise.race([
        audioEl.play(),
        new Promise((_, reject) => window.setTimeout(() => reject(new Error('stream-timeout')), 2500)),
      ]);
      cleanupSource = () => {
        audioEl.removeEventListener('loadedmetadata', handleLoadedMeta);
        audioEl.removeEventListener('ended', handleEnded);
        audioEl.pause();
        audioEl.src = '';
        mediaSource.disconnect();
      };
    } catch {
      audioEl.removeEventListener('loadedmetadata', handleLoadedMeta);
      audioEl.removeEventListener('ended', handleEnded);
      audioEl.pause();
      audioEl.src = '';
      mediaSource.disconnect();
      cleanupSource = startSynthArrangement(ctx, analyser, track.synthPreset || 'midnight');
    }
  } else {
    cleanupSource = startSynthArrangement(ctx, analyser, track.synthPreset || 'midnight');
  }

  // Always capture PCM chunks for WAV encoding and as fallback
  const leftChunks: Float32Array[] = [];
  const rightChunks: Float32Array[] = [];
  const recorderNode = ctx.createScriptProcessor(4096, 2, 2);
  const silentSink = ctx.createGain();
  silentSink.gain.value = 0;

  recorderNode.onaudioprocess = (ev) => {
    const left = ev.inputBuffer.getChannelData(0);
    const right = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : left;
    leftChunks.push(new Float32Array(left));
    rightChunks.push(new Float32Array(right));
  };

  analyser.connect(recorderNode);
  recorderNode.connect(silentSink);
  silentSink.connect(ctx.destination);

  let mediaRecorder: MediaRecorder | null = null;
  const webmChunks: BlobPart[] = [];
  let mediaDest: MediaStreamAudioDestinationNode | null = null;

  if (format === 'webm' && typeof MediaRecorder !== 'undefined') {
    try {
      mediaDest = ctx.createMediaStreamDestination();
      analyser.connect(mediaDest);
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      mediaRecorder = new MediaRecorder(mediaDest.stream, { mimeType: preferredMime });
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          webmChunks.push(ev.data);
        }
      };
      mediaRecorder.start(250);
    } catch {
      mediaRecorder = null;
    }
  }

  const teardown = () => {
    cleanupSource();
    try {
      recorderNode.disconnect();
      silentSink.disconnect();
      mediaDest?.disconnect();
    } catch {
      // ignore cleanup error
    }
  };

  return {
    analyser,
    setMonitorMute: (muted: boolean) => {
      speakerGain.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.03);
    },
    cancel: () => {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try {
          mediaRecorder.stop();
        } catch {
          // ignore
        }
      }
      teardown();
      ctx.close().catch(() => {});
    },
    stopAndExport: async () => {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        const webmBlob = await new Promise<Blob>((resolve) => {
          mediaRecorder!.onstop = () => {
            resolve(new Blob(webmChunks, { type: mediaRecorder!.mimeType || 'audio/webm' }));
          };
          mediaRecorder!.stop();
        });

        teardown();
        const sampleRate = ctx.sampleRate || 44100;
        await ctx.close().catch(() => {});

        if (webmBlob.size > 0) {
          return { blob: webmBlob, durationSec, actualFormat: 'webm' };
        }
        // Fallback to WAV if MediaRecorder yielded empty bytes in headless mode
        const fallbackWav = encodeChunksToWavBlob(leftChunks, rightChunks, sampleRate);
        return { blob: fallbackWav, durationSec, actualFormat: 'wav' };
      }

      const sampleRate = ctx.sampleRate || 44100;
      teardown();
      await ctx.close().catch(() => {});

      // Ensure non-empty PCM even if stopped immediately in under 100ms
      if (leftChunks.length === 0) {
        leftChunks.push(new Float32Array(Math.floor(sampleRate * 0.5)));
        rightChunks.push(new Float32Array(Math.floor(sampleRate * 0.5)));
      }
      const wavBlob = encodeChunksToWavBlob(leftChunks, rightChunks, sampleRate);
      return { blob: wavBlob, durationSec, actualFormat: 'wav' };
    },
  };
}
