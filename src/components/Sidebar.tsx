import { Disc3, FolderArchive, FolderOpen, ListMusic, Radio, SlidersHorizontal, X } from 'lucide-react';
import type { WorkspaceTab } from '../types/suno';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  savedCount: number;
  pcFolderName: string | null;
  onPickPcFolder: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof Radio }> = [
  { id: 'studio', label: 'Phòng thu tự động', icon: Radio },
  { id: 'suno-chart', label: 'Bảng xếp hạng Suno', icon: ListMusic },
  { id: 'pc-library', label: 'Kho lưu trữ PC', icon: FolderArchive },
  { id: 'automation', label: 'Cài đặt tự động', icon: SlidersHorizontal },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  savedCount,
  pcFolderName,
  onPickPcFolder,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Disc3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              SunoVault
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh điều hướng"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'pc-library' && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {savedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-slate-700">Thư mục PC đích</span>
              <span className={pcFolderName ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                {pcFolderName ? 'Đã gắn kết' : 'Kho trình duyệt'}
              </span>
            </div>
            <p className="truncate font-mono text-xs text-slate-700" title={pcFolderName || 'Kho cục bộ IndexedDB'}>
              {pcFolderName ? `PC://${pcFolderName}` : 'Kho cục bộ + Tải PC'}
            </p>
            <button
              type="button"
              onClick={onPickPcFolder}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{pcFolderName ? 'Đổi thư mục PC' : 'Chọn thư mục PC'}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
