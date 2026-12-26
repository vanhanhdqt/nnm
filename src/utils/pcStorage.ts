import type { AutoRecordConfig, RecordedFile, SunoTrack } from '../types/suno';

const DB_NAME = 'SunoVaultPC_DB';
const DB_VERSION = 1;
const STORE_FILES = 'recorded_files';
const CONFIG_STORAGE_KEY = 'sunovault_auto_config_v3';

interface StoredRecord extends RecordedFile {
  blob: Blob;
}

export interface DirectoryHandleLike {
  name: string;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob | string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export const DEFAULT_AUTO_CONFIG: AutoRecordConfig = {
  autoSaveToFolder: true,
  autoDownloadFallback: true,
  format: 'wav',
  captureLimitSec: 0,
  pollIntervalMinutes: 0,
  skipDuplicates: true,
  includeMetadataJson: true,
  fileNameTemplate: '{rank}_{title}_{date}',
};

export function loadAutoConfig(): AutoRecordConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTO_CONFIG;
    return { ...DEFAULT_AUTO_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AUTO_CONFIG;
  }
}

export function saveAutoConfig(config: AutoRecordConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không khả dụng trong trình duyệt này.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở kho lưu trữ cục bộ.'));
  });
}

export async function saveRecordingToLocalArchive(file: RecordedFile, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const record: StoredRecord = { ...file, blob };
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Lỗi khi lưu tệp ghi âm.'));
    };
  });
}

export async function listLocalArchiveRecordings(): Promise<RecordedFile[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const store = tx.objectStore(STORE_FILES);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredRecord[]) || [];
        const metadataOnly: RecordedFile[] = rows
          .map(({ blob: _blob, ...meta }) => meta)
          .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
        db.close();
        resolve(metadataOnly);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return [];
  }
}

export async function getRecordingBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const store = tx.objectStore(STORE_FILES);
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredRecord | undefined;
        db.close();
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteLocalArchiveRecording(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function pickPcDirectory(): Promise<{
  handle: DirectoryHandleLike | null;
  status: 'selected' | 'cancelled' | 'unsupported';
  message?: string;
}> {
  const picker = (window as unknown as { showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirectoryHandleLike> })
    .showDirectoryPicker;

  if (!picker) {
    return {
      handle: null,
      status: 'unsupported',
      message:
        'Trình duyệt hoặc khung xem trước hiện tại không hỗ trợ API chọn thư mục trực tiếp. Bản ghi sẽ được lưu tự động vào Kho trình duyệt và cho phép tải ngay về thư mục Downloads trên PC.',
    };
  }

  try {
    const handle = await picker({ mode: 'readwrite' });
    return { handle, status: 'selected' };
  } catch (err) {
    const errorName = err instanceof Error ? err.name : '';
    if (errorName === 'AbortError') {
      return { handle: null, status: 'cancelled' };
    }
    return {
      handle: null,
      status: 'unsupported',
      message:
        'Khung nhúng (iframe) chặn quyền truy cập trực tiếp thư mục PC. Mở ứng dụng ở tab trình duyệt riêng để ghi thẳng vào ổ đĩa, hoặc dùng Kho lưu trữ cục bộ + Tải xuống PC.',
    };
  }
}

export async function writeRecordingToPcFolder(
  dirHandle: DirectoryHandleLike,
  fileName: string,
  audioBlob: Blob,
  track?: SunoTrack,
  includeMetadataJson = true
): Promise<boolean> {
  try {
    const audioHandle = await dirHandle.getFileHandle(fileName, { create: true });
    const writable = await audioHandle.createWritable();
    await writable.write(audioBlob);
    await writable.close();

    if (includeMetadataJson && track) {
      const jsonFileName = fileName.replace(/\.(wav|webm)$/i, '.json');
      const jsonHandle = await dirHandle.getFileHandle(jsonFileName, { create: true });
      const jsonWritable = await jsonHandle.createWritable();
      const payload = JSON.stringify(
        {
          rank: track.rank,
          title: track.title,
          artist: track.artist,
          styleTags: track.styleTags,
          sunoUrl: track.sunoUrl,
          lyrics: track.lyrics,
          recordedAt: new Date().toISOString(),
        },
        null,
        2
      );
      await jsonWritable.write(payload);
      await jsonWritable.close();
    }
    return true;
  } catch {
    return false;
  }
}

export function triggerPcDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function saveRecordingToServerVault(
  fileName: string,
  audioBlob: Blob,
  track?: SunoTrack,
  includeMetadataJson = true
): Promise<{ ok: boolean; vaultPath?: string }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': audioBlob.type || 'application/octet-stream',
    };
    if (includeMetadataJson && track) {
      const metaPayload = JSON.stringify({
        rank: track.rank,
        title: track.title,
        artist: track.artist,
        styleTags: track.styleTags,
        sunoUrl: track.sunoUrl,
        lyrics: track.lyrics,
        recordedAt: new Date().toISOString(),
      });
      headers['x-suno-meta'] = encodeURIComponent(metaPayload);
    }

    const res = await fetch(`/api/pc-vault/save?fileName=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers,
      body: audioBlob,
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { ok?: boolean; vaultPath?: string };
    return { ok: Boolean(data.ok), vaultPath: data.vaultPath };
  } catch {
    return { ok: false };
  }
}
