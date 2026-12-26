import { useState, type FormEvent } from 'react';
import { Link2, Mic, Music2, Pause, Play, RefreshCw } from 'lucide-react';
import type { SunoTrack } from '../types/suno';
import { formatDuration } from '../utils/fileNaming';
import { validateSunoUrl } from '../utils/sunoParser';

interface SunoFeedViewProps {
  tracks: SunoTrack[];
  selectedTrackId: string;
  feedMode: 'live' | 'studio-fallback';
  isRefreshing: boolean;
  onRefreshFeed: () => void;
  onSelectTrackAsTop: (track: SunoTrack) => void;
  onAddExtractedTrack: (track: SunoTrack) => void;
  previewingTrackId: string | null;
  onTogglePreviewTrack: (track: SunoTrack) => void;
}

export function SunoFeedView({
  tracks,
  selectedTrackId,
  feedMode,
  isRefreshing,
  onRefreshFeed,
  onSelectTrackAsTop,
  onAddExtractedTrack,
  previewingTrackId,
  onTogglePreviewTrack,
}: SunoFeedViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSuccess, setExtractSuccess] = useState<string | null>(null);

  const handleExtractSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setExtractError(null);
    setExtractSuccess(null);

    const validation = validateSunoUrl(urlInput);
    if (!validation.valid || !validation.normalizedUrl) {
      setExtractError(validation.error || 'Liên kết Suno không hợp lệ.');
      return;
    }

    setIsExtracting(true);
    try {
      const res = await fetch('/api/suno/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: validation.normalizedUrl }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; track?: SunoTrack };
      if (!res.ok || !data.ok || !data.track) {
        setExtractError(data.error || 'Không thể lấy nội dung bài hát từ Suno.');
        return;
      }

      onAddExtractedTrack(data.track);
      setExtractSuccess(`Đã nạp "${data.track.title}" làm bài mục tiêu để ghi âm.`);
      setUrlInput('');
    } catch {
      setExtractError('Lỗi kết nối khi trích xuất liên kết Suno.');
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* URL Extractor Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Lấy nội dung trực tiếp từ liên kết Suno
          </h2>
          <p className="text-xs text-slate-500">
            Dán đường dẫn bài hát từ Suno (ví dụ: https://suno.com/song/...) để trích xuất tiêu đề, lời nhạc, ảnh bìa và luồng âm thanh.
          </p>
        </div>

        <form onSubmit={handleExtractSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="suno-url-input" className="sr-only">
              Đường dẫn bài hát Suno
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="suno-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://suno.com/song/..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
            {extractError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {extractError}
              </p>
            )}
            {extractSuccess && (
              <p className="text-xs font-medium text-emerald-700">{extractSuccess}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isExtracting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isExtracting ? 'Đang trích xuất...' : 'Lấy nội dung Suno'}
          </button>
        </form>
      </section>

      {/* Suno Top Chart */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Danh sách bài hát Suno ({feedMode === 'live' ? 'Suno Trực tuyến' : 'Danh mục Studio Top 1'})
            </h2>
            <p className="text-xs text-slate-500">
              Bài xếp hạng #1 được chọn tự động làm mục tiêu cho máy ghi âm.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshFeed}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới Top 1 Suno</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {tracks.map((track) => {
            const isSelected = track.id === selectedTrackId;
            const isPlaying = previewingTrackId === track.id;
            return (
              <div
                key={track.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors ${
                  isSelected ? 'bg-slate-50/90' : 'hover:bg-slate-50/60'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <span
                    className={`w-7 shrink-0 font-mono text-sm font-bold tabular-nums ${
                      track.rank === 1 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    #{track.rank}
                  </span>

                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={`Bìa ${track.title}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-300">
                        <Music2 className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{track.title}</p>
                      {isSelected && (
                        <span className="text-xs font-semibold text-rose-600 whitespace-nowrap">
                          Đang chọn
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {track.artist} · {track.styleTags.slice(0, 3).join(', ')} ·{' '}
                      <span className="font-mono tabular-nums">{formatDuration(track.durationSec)}</span>
                      {track.plays > 0 && (
                        <>
                          {' '}
                          ·{' '}
                          <span className="font-mono tabular-nums">
                            {track.plays.toLocaleString('vi-VN')} lượt nghe
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTogglePreviewTrack(track)}
                    aria-label={isPlaying ? `Dừng nghe ${track.title}` : `Nghe thử ${track.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? 'Dừng' : 'Nghe thử'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTrackAsTop(track)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSelected ? 'Đang nạp máy ghi' : 'Đưa vào máy ghi'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
