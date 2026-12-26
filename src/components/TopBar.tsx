import { Menu, Mic, Square } from 'lucide-react';
import type { WorkspaceTab } from '../types/suno';

interface TopBarProps {
  activeTab: WorkspaceTab;
  isRecording: boolean;
  onPrimaryRecordClick: () => void;
  onOpenMobileNav: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  studio: 'Phòng thu tự động',
  'suno-chart': 'Bảng xếp hạng Suno',
  'pc-library': 'Kho lưu trữ PC',
  automation: 'Cài đặt tự động',
};

export function TopBar({
  activeTab,
  isRecording,
  onPrimaryRecordClick,
  onOpenMobileNav,
}: TopBarProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 sm:gap-8 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Mở menu điều hướng"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden text-slate-500 sm:inline whitespace-nowrap">SunoVault</span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-sm sm:text-base font-semibold text-slate-900">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </div>

      <button
        type="button"
        onClick={onPrimaryRecordClick}
        className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 sm:px-4 text-xs sm:text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 whitespace-nowrap shrink-0 ${
          isRecording
            ? 'bg-slate-900 hover:bg-slate-800 focus-visible:outline-slate-900'
            : 'bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600'
        }`}
      >
        {isRecording ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Dừng & Lưu</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>Ghi Top 1 ngay</span>
          </>
        )}
      </button>
    </header>
  );
}
