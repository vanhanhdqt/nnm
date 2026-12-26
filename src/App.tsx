import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, X } from 'lucide-react';
import { AutomationView } from './components/AutomationView';
import { PcLibraryView } from './components/PcLibraryView';
import { Sidebar } from './components/Sidebar';
import { StudioView } from './components/StudioView';
import { SunoFeedView } from './components/SunoFeedView';
import { TopBar } from './components/TopBar';
import { STUDIO_SUNO_CATALOG } from './data/sunoCatalog';
import type {
  ActivityLogEntry,
  AutoRecordConfig,
  RecordedFile,
  SunoTrack,
  WorkspaceTab,
} from './types/suno';
import { buildRecordingFileName, formatDuration } from './utils/fileNaming';
import {
  deleteLocalArchiveRecording,
  getRecordingBlob,
  listLocalArchiveRecordings,
  loadAutoConfig,
  pickPcDirectory,
  saveAutoConfig,
  saveRecordingToLocalArchive,
  saveRecordingToServerVault,
  triggerPcDownload,
  writeRecordingToPcFolder,
  type DirectoryHandleLike,
} from './utils/pcStorage';
import { isDuplicateTrack, selectTopOneTrack } from './utils/sunoParser';
import {
  startTrackPreview,
  startTrackRecording,
  type ActivePreviewSession,
  type ActiveRecordingSession,
} from './utils/synthEngine';

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [tracks, setTracks] = useState<SunoTrack[]>(STUDIO_SUNO_CATALOG);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(STUDIO_SUNO_CATALOG[0].id);
  const [feedMode, setFeedMode] = useState<'live' | 'studio-fallback'>('studio-fallback');
  const [feedNotice, setFeedNotice] = useState<string | null>(null);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);

  const [config, setConfig] = useState<AutoRecordConfig>(() => loadAutoConfig());
  const [savedFiles, setSavedFiles] = useState<RecordedFile[]>([]);
  const [pcDirHandle, setPcDirHandle] = useState<DirectoryHandleLike | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{ text: string; tone: 'info' | 'success' | 'warning' } | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null);
  const [monitorMuted, setMonitorMuted] = useState(false);
  const [useTabAudio, setUseTabAudio] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeAnalyser, setActiveAnalyser] = useState<AnalyserNode | null>(null);

  const [playingFileId, setPlayingFileId] = useState<string | null>(null);
  const [playingFileTitle, setPlayingFileTitle] = useState<string | null>(null);
  const [playbackCurrentSec, setPlaybackCurrentSec] = useState(0);
  const [playbackTotalSec, setPlaybackTotalSec] = useState(0);

  const [logs, setLogs] = useState<ActivityLogEntry[]>([
    {
      id: 'init-log',
      timestamp: nowTimeLabel(),
      action: 'Khởi tạo phòng thu SunoVault',
      detail: 'Sẵn sàng nạp Top 1 từ Suno và lưu trực tiếp vào kho PC.',
      status: 'info',
    },
  ]);

  const recordingSessionRef = useRef<ActiveRecordingSession | null>(null);
  const previewSessionRef = useRef<ActivePreviewSession | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const savedAudioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const savedAudioUrlRef = useRef<string | null>(null);
  const isStoppingRef = useRef(false);

  const appendLog = useCallback(
    (action: string, detail: string, status: ActivityLogEntry['status'] = 'info') => {
      setLogs((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTimeLabel(),
          action,
          detail,
          status,
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  const selectedTrack = useMemo(() => {
    return tracks.find((t) => t.id === selectedTrackId) || selectTopOneTrack(tracks) || STUDIO_SUNO_CATALOG[0];
  }, [tracks, selectedTrackId]);

  const handleUpdateConfig = useCallback((patch: Partial<AutoRecordConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAutoConfig(next);
      return next;
    });
  }, []);

  // Load saved PC archive from IndexedDB on mount
  useEffect(() => {
    listLocalArchiveRecordings().then((items) => {
      setSavedFiles(items);
    });
  }, []);

  // Fetch Suno Top Trending on mount (gracefully merges with Studio catalog if unreachable)
  const refreshSunoTrending = useCallback(async () => {
    setIsRefreshingFeed(true);
    try {
      const res = await fetch('/api/suno/trending');
      const data = (await res.json()) as {
        mode?: 'live' | 'studio-fallback';
        reason?: string;
        tracks?: SunoTrack[];
      };

      if (data.mode === 'live' && Array.isArray(data.tracks) && data.tracks.length > 0) {
        setTracks(data.tracks);
        setSelectedTrackId(data.tracks[0].id);
        setFeedMode('live');
        setFeedNotice(null);
        appendLog('Cập nhật bảng xếp hạng Suno', `Top 1 hiện tại: ${data.tracks[0].title}`, 'success');
      } else {
        setFeedMode('studio-fallback');
        setFeedNotice(
          data.reason ||
            'Đang dùng danh mục Studio Top 1 tích hợp (bạn vẫn có thể dán liên kết Suno trực tiếp ở tab Bảng xếp hạng Suno).'
        );
      }
    } catch {
      setFeedMode('studio-fallback');
      setFeedNotice('Không thể kết nối máy chủ Suno từ xa; đang sử dụng danh mục Studio Top 1 tích hợp.');
    } finally {
      setIsRefreshingFeed(false);
    }
  }, [appendLog]);

  useEffect(() => {
    refreshSunoTrending();
  }, [refreshSunoTrending]);

  const stopPreview = useCallback(() => {
    if (previewSessionRef.current) {
      previewSessionRef.current.stop();
      previewSessionRef.current = null;
    }
    setIsPreviewing(false);
    setPreviewingTrackId(null);
    if (!recordingSessionRef.current) {
      setActiveAnalyser(null);
    }
  }, []);

  const stopSavedAudioPlayer = useCallback(() => {
    if (savedAudioPlayerRef.current) {
      savedAudioPlayerRef.current.pause();
      savedAudioPlayerRef.current = null;
    }
    if (savedAudioUrlRef.current) {
      URL.revokeObjectURL(savedAudioUrlRef.current);
      savedAudioUrlRef.current = null;
    }
    setPlayingFileId(null);
    setPlayingFileTitle(null);
    setPlaybackCurrentSec(0);
    setPlaybackTotalSec(0);
  }, []);

  useEffect(() => {
    return () => {
      stopPreview();
      stopSavedAudioPlayer();
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      recordingSessionRef.current?.cancel();
    };
  }, [stopPreview, stopSavedAudioPlayer]);

  const handleTogglePreviewTrack = useCallback(
    async (track: SunoTrack) => {
      if (isRecording) return;
      if (isPreviewing && previewingTrackId === track.id) {
        stopPreview();
        return;
      }

      stopPreview();
      stopSavedAudioPlayer();
      try {
        const session = await startTrackPreview(track);
        previewSessionRef.current = session;
        setActiveAnalyser(session.analyser);
        setIsPreviewing(true);
        setPreviewingTrackId(track.id);
      } catch {
        setBannerMessage({
          text: 'Không thể khởi tạo trình phát âm thanh trong trình duyệt.',
          tone: 'warning',
        });
      }
    },
    [isRecording, isPreviewing, previewingTrackId, stopPreview, stopSavedAudioPlayer]
  );

  const finalizeAndSaveRecording = useCallback(
    async (trackToSave: SunoTrack) => {
      if (isStoppingRef.current || !recordingSessionRef.current) return;
      isStoppingRef.current = true;

      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }

      const session = recordingSessionRef.current;
      recordingSessionRef.current = null;

      try {
        const { blob, durationSec, actualFormat } = await session.stopAndExport();
        setIsRecording(false);
        setActiveAnalyser(null);

        const fileName = buildRecordingFileName(
          trackToSave,
          actualFormat,
          config.fileNameTemplate
        );

        let savedToPcFolder = false;
        if (pcDirHandle && config.autoSaveToFolder) {
          savedToPcFolder = await writeRecordingToPcFolder(
            pcDirHandle,
            fileName,
            blob,
            trackToSave,
            config.includeMetadataJson
          );
        }

        const recordMeta: RecordedFile = {
          id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          trackId: trackToSave.id,
          rank: trackToSave.rank,
          title: trackToSave.title,
          artist: trackToSave.artist,
          format: actualFormat,
          fileName,
          sizeBytes: blob.size,
          durationSec,
          recordedAt: new Date().toISOString(),
          savedToPcFolder,
          pcFolderName: savedToPcFolder ? pcDirHandle?.name : undefined,
          lyrics: trackToSave.lyrics,
          coverUrl: trackToSave.coverUrl,
          sunoUrl: trackToSave.sunoUrl,
        };

        await saveRecordingToLocalArchive(recordMeta, blob);
        const serverVaultResult = await saveRecordingToServerVault(
          fileName,
          blob,
          trackToSave,
          config.includeMetadataJson
        );
        setSavedFiles((prev) => [recordMeta, ...prev]);

        let downloadedToPc = false;
        if (!savedToPcFolder && config.autoDownloadFallback) {
          triggerPcDownload(blob, fileName);
          downloadedToPc = true;
        }

        const destDesc = savedToPcFolder
          ? `Đã ghi & lưu thẳng vào thư mục PC "${pcDirHandle?.name}": ${fileName}`
          : downloadedToPc
          ? `Đã ghi âm & tải xuống PC: ${fileName}${
              serverVaultResult.ok ? ` (đã lưu thêm tại ${serverVaultResult.vaultPath})` : ''
            }`
          : `Đã lưu vào Kho lưu trữ PC (${fileName})`;

        appendLog('Hoàn tất ghi âm Top ' + trackToSave.rank, destDesc, 'success');
        setBannerMessage({
          text: destDesc,
          tone: 'success',
        });
      } catch {
        setIsRecording(false);
        setActiveAnalyser(null);
        appendLog('Lỗi lưu bản ghi', 'Không thể xuất tệp âm thanh từ bộ đệm.', 'error');
        setBannerMessage({
          text: 'Có lỗi xảy ra khi hoàn tất tệp ghi âm.',
          tone: 'warning',
        });
      } finally {
        isStoppingRef.current = false;
      }
    },
    [pcDirHandle, config, appendLog]
  );

  const handleStartAutoRecord = useCallback(
    async (overrideTrack?: SunoTrack) => {
      if (isRecording) return;
      const targetTrack = overrideTrack || selectedTrack;

      stopPreview();
      stopSavedAudioPlayer();
      setElapsedSec(0);
      setBannerMessage(null);

      try {
        let targetLimitSec = config.captureLimitSec > 0 ? config.captureLimitSec : targetTrack.durationSec;

        const session = await startTrackRecording({
          track: targetTrack,
          format: config.format,
          monitorMuted,
          useSystemTabAudio: useTabAudio,
          onDurationDetected: (detectedSec) => {
            if (config.captureLimitSec === 0 && detectedSec > 0) {
              targetLimitSec = detectedSec;
              setTracks((prev) =>
                prev.map((t) => (t.id === targetTrack.id ? { ...t, durationSec: detectedSec } : t))
              );
            }
          },
          onNaturalEnd: () => {
            if (config.captureLimitSec === 0) {
              finalizeAndSaveRecording(targetTrack);
            }
          },
        });

        recordingSessionRef.current = session;
        setActiveAnalyser(session.analyser);
        setIsRecording(true);
        appendLog(
          `Bắt đầu ghi âm Top ${targetTrack.rank}`,
          `Đang thu ${config.captureLimitSec === 0 ? 'nguyên bài' : `${targetLimitSec} giây`} "${targetTrack.title}" (${config.format.toUpperCase()}).`,
          'info'
        );

        const startTimeMs = Date.now();

        recordTimerRef.current = window.setInterval(() => {
          const secs = Math.floor((Date.now() - startTimeMs) / 1000);
          setElapsedSec(secs);
          if (secs >= targetLimitSec) {
            finalizeAndSaveRecording(targetTrack);
          }
        }, 250);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể bắt đầu ghi âm.';
        appendLog('Không thể ghi âm', msg, 'error');
        setBannerMessage({ text: msg, tone: 'warning' });
      }
    },
    [
      isRecording,
      selectedTrack,
      stopPreview,
      stopSavedAudioPlayer,
      config.format,
      config.captureLimitSec,
      monitorMuted,
      useTabAudio,
      appendLog,
      finalizeAndSaveRecording,
    ]
  );

  // Auto-Poll Scheduler when pollIntervalMinutes > 0
  useEffect(() => {
    if (config.pollIntervalMinutes <= 0) return;
    const ms = config.pollIntervalMinutes * 60 * 1000;
    const timer = window.setInterval(async () => {
      if (isRecording) return;
      await refreshSunoTrending();
      const top = selectTopOneTrack(tracks);
      if (top && (!config.skipDuplicates || !isDuplicateTrack(top.id, savedFiles))) {
        handleStartAutoRecord(top);
      }
    }, ms);

    return () => window.clearInterval(timer);
  }, [
    config.pollIntervalMinutes,
    config.skipDuplicates,
    isRecording,
    refreshSunoTrending,
    tracks,
    savedFiles,
    handleStartAutoRecord,
  ]);

  const handleToggleMonitorMute = useCallback(() => {
    setMonitorMuted((prev) => {
      const next = !prev;
      recordingSessionRef.current?.setMonitorMute(next);
      return next;
    });
  }, []);

  const handlePickPcFolder = useCallback(async () => {
    const result = await pickPcDirectory();
    if (result.status === 'selected' && result.handle) {
      setPcDirHandle(result.handle);
      appendLog('Đã gắn thư mục PC', `Lưu trữ trực tiếp vào "${result.handle.name}".`, 'success');
      setBannerMessage({
        text: `Đã kết nối thư mục PC "${result.handle.name}". Mọi bản ghi mới sẽ được lưu thẳng vào ổ đĩa.`,
        tone: 'success',
      });
    } else if (result.status === 'unsupported' && result.message) {
      setBannerMessage({
        text: result.message,
        tone: 'info',
      });
    }
  }, [appendLog]);

  const handlePlaySavedFile = useCallback(
    async (file: RecordedFile) => {
      if (playingFileId === file.id && savedAudioPlayerRef.current) {
        if (savedAudioPlayerRef.current.paused) {
          savedAudioPlayerRef.current.play().catch(() => {});
        } else {
          stopSavedAudioPlayer();
        }
        return;
      }

      stopPreview();
      stopSavedAudioPlayer();

      const blob = await getRecordingBlob(file.id);
      if (!blob) {
        setBannerMessage({
          text: 'Không tìm thấy dữ liệu âm thanh trong kho cục bộ.',
          tone: 'warning',
        });
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      savedAudioUrlRef.current = objectUrl;
      const audio = new Audio(objectUrl);
      savedAudioPlayerRef.current = audio;

      audio.ontimeupdate = () => {
        setPlaybackCurrentSec(Math.floor(audio.currentTime));
        setPlaybackTotalSec(Math.floor(audio.duration || file.durationSec));
      };
      audio.onended = () => {
        stopSavedAudioPlayer();
      };

      setPlayingFileId(file.id);
      setPlayingFileTitle(file.title);
      setPlaybackTotalSec(file.durationSec);
      await audio.play().catch(() => {});
    },
    [playingFileId, stopPreview, stopSavedAudioPlayer]
  );

  const handleDownloadSavedFile = useCallback(
    async (file: RecordedFile) => {
      const blob = await getRecordingBlob(file.id);
      if (!blob) {
        setBannerMessage({ text: 'Không tìm thấy tệp để tải xuống.', tone: 'warning' });
        return;
      }
      triggerPcDownload(blob, file.fileName);
      appendLog('Tải xuống PC', `Đã xuất tệp ${file.fileName} về thư mục Downloads.`, 'info');
    },
    [appendLog]
  );

  const handleDeleteSavedFile = useCallback(
    async (id: string) => {
      if (playingFileId === id) {
        stopSavedAudioPlayer();
      }
      await deleteLocalArchiveRecording(id);
      setSavedFiles((prev) => prev.filter((item) => item.id !== id));
      appendLog('Xóa bản ghi', 'Đã xóa bản ghi khỏi kho lưu trữ cục bộ.', 'info');
    },
    [playingFileId, stopSavedAudioPlayer, appendLog]
  );

  const handleAddExtractedTrack = useCallback(
    (track: SunoTrack) => {
      setTracks((prev) => {
        const withoutSame = prev.filter((t) => t.id !== track.id);
        return [{ ...track, rank: 1 }, ...withoutSame.map((t, idx) => ({ ...t, rank: idx + 2 }))];
      });
      setSelectedTrackId(track.id);
      appendLog('Trích xuất liên kết Suno', `Đã nạp "${track.title}" làm Top 1 mục tiêu.`, 'success');
    },
    [appendLog]
  );

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        savedCount={savedFiles.length}
        pcFolderName={pcDirHandle?.name ?? null}
        onPickPcFolder={handlePickPcFolder}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeTab={activeTab}
          isRecording={isRecording}
          onPrimaryRecordClick={() => {
            if (isRecording) {
              finalizeAndSaveRecording(selectedTrack);
            } else {
              setActiveTab('studio');
              handleStartAutoRecord();
            }
          }}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {bannerMessage && (
            <div
              role="status"
              className={`mx-auto mb-5 flex max-w-6xl items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                bannerMessage.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : bannerMessage.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              <span>{bannerMessage.text}</span>
              <button
                type="button"
                onClick={() => setBannerMessage(null)}
                aria-label="Đóng thông báo"
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'studio' && (
            <StudioView
              topTrack={selectedTrack}
              feedMode={feedMode}
              feedNotice={feedNotice}
              isRefreshingFeed={isRefreshingFeed}
              onRefreshFeed={refreshSunoTrending}
              config={config}
              onUpdateConfig={handleUpdateConfig}
              isRecording={isRecording}
              isPreviewing={isPreviewing}
              monitorMuted={monitorMuted}
              onToggleMonitorMute={handleToggleMonitorMute}
              useTabAudio={useTabAudio}
              onToggleTabAudio={setUseTabAudio}
              elapsedSec={elapsedSec}
              analyser={activeAnalyser}
              onStartAutoRecord={() => handleStartAutoRecord()}
              onStopAndSaveRecord={() => finalizeAndSaveRecording(selectedTrack)}
              onTogglePreview={() => handleTogglePreviewTrack(selectedTrack)}
              recentFiles={savedFiles}
              playingFileId={playingFileId}
              onPlaySavedFile={handlePlaySavedFile}
              onDownloadSavedFile={handleDownloadSavedFile}
              pcFolderName={pcDirHandle?.name ?? null}
              onPickPcFolder={handlePickPcFolder}
              logs={logs}
              onGoToChart={() => setActiveTab('suno-chart')}
              onGoToLibrary={() => setActiveTab('pc-library')}
            />
          )}

          {activeTab === 'suno-chart' && (
            <SunoFeedView
              tracks={tracks}
              selectedTrackId={selectedTrack.id}
              feedMode={feedMode}
              isRefreshing={isRefreshingFeed}
              onRefreshFeed={refreshSunoTrending}
              onSelectTrackAsTop={(track) => {
                setSelectedTrackId(track.id);
                setActiveTab('studio');
              }}
              onAddExtractedTrack={handleAddExtractedTrack}
              previewingTrackId={previewingTrackId}
              onTogglePreviewTrack={handleTogglePreviewTrack}
            />
          )}

          {activeTab === 'pc-library' && (
            <PcLibraryView
              files={savedFiles}
              playingFileId={playingFileId}
              pcFolderName={pcDirHandle?.name ?? null}
              onPickPcFolder={handlePickPcFolder}
              onPlayFile={handlePlaySavedFile}
              onDownloadFile={handleDownloadSavedFile}
              onDeleteFile={handleDeleteSavedFile}
              onGoToStudio={() => setActiveTab('studio')}
            />
          )}

          {activeTab === 'automation' && (
            <AutomationView
              config={config}
              onUpdateConfig={handleUpdateConfig}
              sampleTrack={selectedTrack}
              pcFolderName={pcDirHandle?.name ?? null}
              onPickPcFolder={handlePickPcFolder}
            />
          )}
        </main>

        {playingFileId && playingFileTitle && (
          <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Volume2 className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                <p className="truncate text-xs font-semibold text-slate-900">
                  Đang phát từ kho PC: {playingFileTitle}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {formatDuration(playbackCurrentSec)} / {formatDuration(playbackTotalSec)}
                </span>
                <button
                  type="button"
                  onClick={stopSavedAudioPlayer}
                  aria-label="Dừng phát bản ghi"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {savedAudioPlayerRef.current?.paused ? (
                    <Play className="h-3 w-3" />
                  ) : (
                    <Pause className="h-3 w-3" />
                  )}
                  <span>Dừng</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
