import { useMemo, useState } from 'react';
import { Download, FileText, FolderOpen, Pause, Play, Search, Trash2, X } from 'lucide-react';
import type { AudioOutputFormat, RecordedFile } from '../types/suno';
import { formatBytes, formatDuration } from '../utils/fileNaming';

interface PcLibraryViewProps {
  files: RecordedFile[];
  playingFileId: string | null;
  pcFolderName: string | null;
  onPickPcFolder: () => void;
  onPlayFile: (file: RecordedFile) => void;
  onDownloadFile: (file: RecordedFile) => void;
  onDeleteFile: (id: string) => void;
  onGoToStudio: () => void;
}

export function PcLibraryView({
  files,
  playingFileId,
  pcFolderName,
  onPickPcFolder,
  onPlayFile,
  onDownloadFile,
  onDeleteFile,
  onGoToStudio,
}: PcLibraryViewProps) {
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | AudioOutputFormat>('all');
  const [inspectingFile, setInspectingFile] = useState<RecordedFile | null>(null);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      if (formatFilter !== 'all' && file.format !== formatFilter) {
        return false;
      }
      if (!q) return true;
      return (
        file.title.toLowerCase().includes(q) ||
        file.artist.toLowerCase().includes(q) ||
        file.fileName.toLowerCase().includes(q)
      );
    });
  }, [files, query, formatFilter]);

  const totalBytes = useMemo(() => files.reduce((acc, item) => acc + item.sizeBytes, 0), [files]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Summary & Filter Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Kho lưu trữ cá nhân tại PC
            </h2>
            <p className="font-mono text-xs text-slate-500 tabular-nums">
              {files.length} bản ghi · Tổng dung lượng {formatBytes(totalBytes)} · Đích:{' '}
              {pcFolderName ? `Thư mục PC (${pcFolderName})` : 'Kho cục bộ trình duyệt'}
            </p>
          </div>

          <button
            type="button"
            onClick={onPickPcFolder}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pcFolderName ? `Đổi thư mục (${pcFolderName})` : 'Chọn thư mục PC'}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="library-search" className="sr-only">
              Tìm kiếm bài hát đã lưu
            </label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên bài hát, tác giả hoặc tên tệp..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Lọc định dạng">
            {(['all', 'wav', 'webm'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  formatFilter === fmt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fmt === 'all' ? 'Tất cả' : fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Library Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {files.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              Kho lưu trữ PC chưa có bản ghi nào
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Hãy vào Phòng thu tự động và nhấn &ldquo;Bắt đầu ghi âm tự động&rdquo; để thu bài Top 1 Suno và lưu thẳng về máy tính.
            </p>
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-4 inline-flex items-center rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Mở Phòng thu tự động
            </button>
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            Không tìm thấy bản ghi nào khớp với từ khóa &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-5 py-3 font-semibold">Bài hát & Tệp PC</th>
                  <th className="px-4 py-3 font-semibold">Định dạng</th>
                  <th className="px-4 py-3 font-semibold text-right">Thời lượng</th>
                  <th className="px-4 py-3 font-semibold text-right">Dung lượng</th>
                  <th className="px-4 py-3 font-semibold">Lưu trữ</th>
                  <th className="px-5 py-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFiles.map((file) => {
                  const isPlaying = playingFileId === file.id;
                  const formattedDate = new Date(file.recordedAt).toLocaleString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  });

                  return (
                    <tr key={file.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">
                          #{file.rank} {file.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {file.fileName} · {file.artist}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold uppercase text-slate-700">
                        {file.format}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatDuration(file.durationSec)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatBytes(file.sizeBytes)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className={file.savedToPcFolder ? 'font-medium text-emerald-700' : 'text-slate-700'}>
                          {file.savedToPcFolder
                            ? `Thư mục ${file.pcFolderName || 'PC'}`
                            : 'Kho cục bộ'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 tabular-nums">{formattedDate}</p>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPlayFile(file)}
                            aria-label={isPlaying ? `Tạm dừng ${file.title}` : `Phát ${file.title}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                          >
                            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectingFile(file)}
                            aria-label={`Xem lời bài hát ${file.title}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadFile(file)}
                            aria-label={`Tải ${file.fileName} về máy tính`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFile(file.id)}
                            aria-label={`Xóa ${file.title} khỏi kho`}
                            className="rounded-md border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lyrics / Metadata Modal */}
      {inspectingFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lyrics-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 id="lyrics-modal-title" className="font-display text-lg font-bold text-slate-900">
                  {inspectingFile.title}
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  {inspectingFile.artist} · {inspectingFile.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingFile(null)}
                aria-label="Đóng hộp thoại lời bài hát"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
              {inspectingFile.lyrics || 'Không có dữ liệu lời bài hát đi kèm.'}
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => onDownloadFile(inspectingFile)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải tệp âm thanh về PC</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
