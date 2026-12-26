import { FolderOpen } from 'lucide-react';
import type { AutoRecordConfig, SunoTrack } from '../types/suno';
import { buildRecordingFileName } from '../utils/fileNaming';

interface AutomationViewProps {
  config: AutoRecordConfig;
  onUpdateConfig: (patch: Partial<AutoRecordConfig>) => void;
  sampleTrack: SunoTrack;
  pcFolderName: string | null;
  onPickPcFolder: () => void;
}

export function AutomationView({
  config,
  onUpdateConfig,
  sampleTrack,
  pcFolderName,
  onPickPcFolder,
}: AutomationViewProps) {
  const previewFileName = buildRecordingFileName(
    sampleTrack,
    config.format,
    config.fileNameTemplate
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Quy tắc theo dõi & Ghi âm Top 1 tự động
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Cấu hình lịch kiểm tra bảng xếp hạng Suno, chống ghi trùng bài và quy ước đặt tên tệp khi lưu về PC.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="poll-interval" className="mb-1.5 block text-xs font-semibold text-slate-800">
              Tự động kiểm tra Top 1 định kỳ
            </label>
            <select
              id="poll-interval"
              value={config.pollIntervalMinutes}
              onChange={(e) =>
                onUpdateConfig({
                  pollIntervalMinutes: Number(e.target.value) as AutoRecordConfig['pollIntervalMinutes'],
                })
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value={0}>Thủ công (Chỉ ghi khi nhấn nút)</option>
              <option value={15}>Tự động mỗi 15 phút</option>
              <option value={60}>Tự động mỗi 1 giờ</option>
              <option value={360}>Tự động mỗi 6 giờ</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Khi phát hiện bài hát mới đứng vị trí #1 trên Suno, hệ thống sẽ tự ghi và lưu vào PC.
            </p>
          </div>

          <div>
            <label htmlFor="filename-template" className="mb-1.5 block text-xs font-semibold text-slate-800">
              Mẫu đặt tên tệp lưu trữ trên PC
            </label>
            <input
              id="filename-template"
              type="text"
              value={config.fileNameTemplate}
              onChange={(e) => onUpdateConfig({ fileNameTemplate: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Xem trước: <span className="font-mono text-slate-800">{previewFileName}</span>
            </p>
          </div>

          <div>
            <label htmlFor="auto-capture-duration" className="mb-1.5 block text-xs font-semibold text-slate-800">
              Thời lượng ghi âm tự động
            </label>
            <select
              id="auto-capture-duration"
              value={config.captureLimitSec}
              onChange={(e) => onUpdateConfig({ captureLimitSec: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value={0}>Nguyên bài (Toàn bài đến khi kết thúc)</option>
              <option value={30}>30 giây</option>
              <option value={10}>10 giây</option>
              <option value={5}>5 giây (Thử nhanh)</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Chọn &ldquo;Nguyên bài&rdquo; để máy ghi âm thu trọn vẹn từ đầu đến cuối bài hát rồi tự lưu về PC.
            </p>
          </div>
        </div>

        <div className="space-y-4 border-t border-slate-100 pt-5">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.skipDuplicates}
              onChange={(e) => onUpdateConfig({ skipDuplicates: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                Bỏ qua nếu bài Top 1 đã có trong kho PC
              </span>
              <span className="block text-xs text-slate-500">
                Tránh ghi âm trùng lặp cùng một ID bài hát khi bảng xếp hạng Suno chưa thay đổi vị trí #1.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeMetadataJson}
              onChange={(e) => onUpdateConfig({ includeMetadataJson: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                Lưu kèm tệp lời bài hát & thông tin (.json) vào thư mục PC
              </span>
              <span className="block text-xs text-slate-500">
                Khi ghi thẳng vào thư mục trên PC, tạo thêm tệp metadata chứa lời bài hát và liên kết gốc Suno.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoDownloadFallback}
              onChange={(e) => onUpdateConfig({ autoDownloadFallback: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                Tự động tải xuống thư mục Downloads khi chưa gắn thư mục PC
              </span>
              <span className="block text-xs text-slate-500">
                Nếu chưa chọn thư mục đích bằng File System Access, trình duyệt sẽ tự tải tệp về PC ngay khi ghi xong.
              </span>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <div>
            <p className="text-sm font-semibold text-slate-900">Thư mục cá nhân trên PC</p>
            <p className="font-mono text-xs text-slate-500">
              {pcFolderName ? `Đang liên kết: ${pcFolderName}` : 'Chưa chọn thư mục cục bộ trực tiếp'}
            </p>
          </div>
          <button
            type="button"
            onClick={onPickPcFolder}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pcFolderName ? 'Chọn lại thư mục PC' : 'Chọn thư mục PC ngay'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
