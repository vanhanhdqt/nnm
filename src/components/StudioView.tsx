import { useState } from 'react';
import {
  Download,
  FolderCheck,
  Mic,
  MonitorSpeaker,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ActivityLogEntry,
  AudioOutputFormat,
  AutoRecordConfig,
  RecordedFile,
  SunoTrack,
} from '../types/suno';
import { formatBytes, formatDuration } from '../utils/fileNaming';
import { WaveformMeter } from './WaveformMeter';

interface StudioViewProps {
  topTrack: SunoTrack;
  feedMode: 'live' | 'studio-fallback';
  feedNotice: string | null;
  isRefreshingFeed: boolean;
  onRefreshFeed: () => void;
  config: AutoRecordConfig;
  onUpdateConfig: (patch: Partial<AutoRecordConfig>) => void;
  isRecording: boolean;
  isPreviewing: boolean;
  monitorMuted: boolean;
  onToggleMonitorMute: () => void;
  useTabAudio: boolean;
  onToggleTabAudio: (enabled: boolean) => void;
  elapsedSec: number;
  analyser: AnalyserNode | null;
  onStartAutoRecord: () => void;
  onStopAndSaveRecord: () => void;
  onTogglePreview: () => void;
  recentFiles: RecordedFile[];
  playingFileId: string | null;
  onPlaySavedFile: (file: RecordedFile) => void;
  onDownloadSavedFile: (file: RecordedFile) => void;
  pcFolderName: string | null;
  onPickPcFolder: () => void;
  logs: ActivityLogEntry[];
  onGoToChart: () => void;
  onGoToLibrary: () => void;
}

const CAPTURE_DURATION_OPTIONS = [
  { label: 'Nguyên bài (Toàn bài)', value: 0 },
  { label: '30 giây', value: 30 },
  { label: '10 giây', value: 10 },
  { label: '5 giây (Thử nhanh)', value: 5 },
];

export function StudioView({
  topTrack,
  feedMode,
  feedNotice,
  isRefreshingFeed,
  onRefreshFeed,
  config,
  onUpdateConfig,
  isRecording,
  isPreviewing,
  monitorMuted,
  onToggleMonitorMute,
  useTabAudio,
  onToggleTabAudio,
  elapsedSec,
  analyser,
  onStartAutoRecord,
  onStopAndSaveRecord,
  onTogglePreview,
  recentFiles,
  playingFileId,
  onPlaySavedFile,
  onDownloadSavedFile,
  pcFolderName,
  onPickPcFolder,
  logs,
  onGoToChart,
  onGoToLibrary,
}: StudioViewProps) {
  const [imgError, setImgError] = useState(false);

  const targetSec = config.captureLimitSec > 0 ? config.captureLimitSec : topTrack.durationSec;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {feedNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>{feedNotice}</span>
          <button
            type="button"
            onClick={onRefreshFeed}
            disabled={isRefreshingFeed}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-700 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingFeed ? 'animate-spin' : ''}`} />
            <span>Thử kết nối lại Suno</span>
          </button>
        </div>
      )}

      {/* Primary Two-Column Studio Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: Current Suno Top 1 Track Spotlight */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold tracking-wide text-rose-600 uppercase">
                Top {topTrack.rank} Suno mục tiêu
              </span>
              <button
                type="button"
                onClick={onGoToChart}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
              >
                Đổi bài hoặc dán link
              </button>
            </div>

            <div className="flex items-start gap-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                {!imgError && topTrack.coverUrl ? (
                  <img
                    src={topTrack.coverUrl}
                    alt={`Ảnh bìa ${topTrack.title}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-300">
                    <Music2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="font-display text-xl font-bold leading-snug text-slate-900 text-balance">
                  {topTrack.title}
                </h2>
                <p className="text-sm font-medium text-slate-600 truncate">{topTrack.artist}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span>{topTrack.styleTags.slice(0, 3).join(' · ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDuration(topTrack.durationSec)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{feedMode === 'live' ? 'Suno Trực tuyến' : 'Studio Nội bộ'}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-700">Lời bài hát / Nội dung từ Suno</p>
              <div className="max-h-36 overflow-y-auto rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                {topTrack.lyrics}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onTogglePreview}
                disabled={isRecording}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                {isPreviewing ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dừng nghe thử</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nghe thử bài Top {topTrack.rank}</span>
                  </>
                )}
              </button>

              {topTrack.sourceType === 'live-suno' && topTrack.audioUrl && (
                <a
                  href={`/api/suno/audio?url=${encodeURIComponent(topTrack.audioUrl)}`}
                  download={`${topTrack.title.replace(/[<>:"/\\|?*]+/g, '_')}.mp3`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tải gốc (.mp3)</span>
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={onRefreshFeed}
              disabled={isRefreshingFeed || isRecording}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingFeed ? 'animate-spin' : ''}`} />
              <span>Cập nhật Top 1</span>
            </button>
          </div>
        </section>

        {/* Right: Automatic Recorder Deck */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Máy ghi âm tự động & Xuất tệp PC
                </h2>
                <p className="text-xs text-slate-500">
                  Tự động thu âm thanh chuẩn phòng thu và lưu thẳng vào kho cá nhân trên PC khi hoàn tất.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleMonitorMute}
                aria-label={monitorMuted ? 'Bật loa kiểm âm khi ghi' : 'Tắt loa kiểm âm khi ghi'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {monitorMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Đang tắt loa</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                    <span>Kiểm âm: Bật</span>
                  </>
                )}
              </button>
            </div>

            <WaveformMeter
              analyser={analyser}
              isActive={isRecording || isPreviewing}
              isRecording={isRecording}
              elapsedSec={elapsedSec}
              targetSec={targetSec}
            />

            {/* Controls Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="capture-duration" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Thời lượng tự động dừng
                </label>
                <select
                  id="capture-duration"
                  value={config.captureLimitSec}
                  disabled={isRecording}
                  onChange={(e) => onUpdateConfig({ captureLimitSec: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none disabled:bg-slate-50"
                >
                  {CAPTURE_DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">Định dạng tệp PC</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  {(['wav', 'webm'] as AudioOutputFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={isRecording}
                      onClick={() => onUpdateConfig({ format: fmt })}
                      className={`rounded-md py-1.5 text-xs font-semibold uppercase transition-colors ${
                        config.format === fmt
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">Nguồn thu âm</span>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => onToggleTabAudio(!useTabAudio)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    useTabAudio
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <MonitorSpeaker className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{useTabAudio ? 'Tab trình duyệt' : 'Luồng Suno trực tiếp'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <FolderCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Đích lưu:{' '}
                <strong className="font-semibold text-slate-900">
                  {pcFolderName ? `Thư mục PC (${pcFolderName})` : 'Kho lưu trữ cục bộ + Tải xuống PC'}
                </strong>
              </span>
              {!pcFolderName && (
                <button
                  type="button"
                  onClick={onPickPcFolder}
                  className="font-semibold text-rose-600 hover:text-rose-700 underline underline-offset-4 whitespace-nowrap"
                >
                  Gắn thư mục PC
                </button>
              )}
            </div>

            {isRecording ? (
              <button
                type="button"
                onClick={onStopAndSaveRecord}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Dừng & Lưu vào PC</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartAutoRecord}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 whitespace-nowrap"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>Bắt đầu ghi âm tự động</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Split: Recent PC Recordings & Activity Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              Bản ghi mới lưu vào kho PC
            </h3>
            <button
              type="button"
              onClick={onGoToLibrary}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
            >
              Xem toàn bộ kho ({recentFiles.length})
            </button>
          </div>

          {recentFiles.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Chưa có bài hát nào được ghi âm</p>
              <p className="mt-1 text-xs text-slate-500">
                Nhấn &ldquo;Bắt đầu ghi âm tự động&rdquo; để thu bài Top 1 và lưu vào kho cá nhân.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentFiles.slice(0, 4).map((file) => {
                const isPlaying = playingFileId === file.id;
                return (
                  <div key={file.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        #{file.rank} {file.title}
                      </p>
                      <p className="truncate font-mono text-xs text-slate-500 tabular-nums">
                        {file.fileName} · {file.format.toUpperCase()} · {formatBytes(file.sizeBytes)} ·{' '}
                        {formatDuration(file.durationSec)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPlaySavedFile(file)}
                        aria-label={isPlaying ? `Tạm dừng ${file.title}` : `Phát ${file.title}`}
                        className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadSavedFile(file)}
                        aria-label={`Tải ${file.fileName} về PC`}
                        className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">Nhật ký ghi âm tự động</h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              Chu kỳ: {config.pollIntervalMinutes === 0 ? 'Thủ công' : `${config.pollIntervalMinutes} phút`}
            </span>
          </div>

          {logs.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Chưa có sự kiện ghi âm nào.</p>
          ) : (
            <ul className="space-y-3">
              {logs.slice(0, 5).map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p
                      className={`font-semibold ${
                        entry.status === 'error'
                          ? 'text-rose-700'
                          : entry.status === 'success'
                          ? 'text-emerald-700'
                          : entry.status === 'warning'
                          ? 'text-amber-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {entry.action}
                    </p>
                    <p className="text-slate-600">{entry.detail}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                    {entry.timestamp}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
