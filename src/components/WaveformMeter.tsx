import { useEffect, useRef, useState } from 'react';
import { formatDuration } from '../utils/fileNaming';

interface WaveformMeterProps {
  analyser: AnalyserNode | null;
  isActive: boolean;
  isRecording: boolean;
  elapsedSec: number;
  targetSec: number;
}

export function WaveformMeter({
  analyser,
  isActive,
  isRecording,
  elapsedSec,
  targetSec,
}: WaveformMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [peakDb, setPeakDb] = useState<string>('-∞ dB');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(64);
    const timeData = analyser ? new Uint8Array(analyser.fftSize) : new Uint8Array(128);
    let lastDbUpdate = 0;

    const renderFrame = (timestamp: number) => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, width, height);

      // Subtle studio grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let y = 1; y < 4; y += 1) {
        const yPos = Math.round((height / 4) * y) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, yPos);
        ctx.lineTo(width, yPos);
        ctx.stroke();
      }

      if (analyser && isActive) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);

        const bars = 40;
        const gap = 3;
        const barWidth = Math.max(3, Math.floor((width - gap * (bars - 1)) / bars));
        let maxAmp = 0;

        for (let i = 0; i < bars; i += 1) {
          const binIdx = Math.min(freqData.length - 1, Math.floor((i / bars) * (freqData.length * 0.7)));
          const val = freqData[binIdx] / 255;
          if (val > maxAmp) maxAmp = val;
          const barH = Math.max(4, Math.round(val * (height * 0.72)));
          const x = i * (barWidth + gap);
          const y = height - barH;

          ctx.fillStyle = isRecording
            ? val > 0.78
              ? '#F43F5E'
              : '#FB7185'
            : val > 0.78
            ? '#38BDF8'
            : '#94A3B8';
          ctx.fillRect(x, y, barWidth, barH);
        }

        // Crisp oscilloscope trace overlay
        ctx.strokeStyle = isRecording ? 'rgba(255, 255, 255, 0.85)' : 'rgba(226, 232, 240, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const step = timeData.length / width;
        for (let x = 0; x < width; x += 2) {
          const sample = (timeData[Math.floor(x * step)] - 128) / 128;
          const y = height * 0.45 + sample * (height * 0.34);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        if (timestamp - lastDbUpdate > 160) {
          const db = maxAmp > 0.005 ? Math.round(20 * Math.log10(maxAmp)) : -60;
          setPeakDb(`${Math.max(-60, Math.min(0, db))} dBFS`);
          lastDbUpdate = timestamp;
        }
      } else {
        // Clean flat studio reference baseline when idle
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, height * 0.5);
        ctx.lineTo(width, height * 0.5);
        ctx.stroke();
        setPeakDb('-∞ dB');
      }

      if (isActive) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(0);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [analyser, isActive, isRecording]);

  const progressPct = targetSec > 0 ? Math.min(100, Math.round((elapsedSec / targetSec) * 100)) : 0;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            {isActive && (
              <span
                className={`h-2 w-2 rounded-full ${isRecording ? 'bg-rose-500' : 'bg-emerald-500'}`}
                aria-hidden="true"
              />
            )}
            <span className="font-medium text-white">
              {isRecording ? 'ĐANG GHI ÂM' : isActive ? 'ĐANG PHÁT THỬ' : 'CHỜ TÍN HIỆU'}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums text-slate-400">
            <span>Đỉnh: {peakDb}</span>
            <span className="text-slate-200">
              {formatDuration(elapsedSec)} / {formatDuration(targetSec)}
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={640}
          height={128}
          data-testid="waveform-canvas"
          className="block h-32 w-full"
        />

        <div className="h-1.5 w-full bg-slate-800">
          <div
            className={`h-full transition-all duration-200 ${
              isRecording ? 'bg-rose-500' : 'bg-slate-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
