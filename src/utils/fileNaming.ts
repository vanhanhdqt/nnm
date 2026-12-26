import type { AudioOutputFormat, SunoTrack } from '../types/suno';

export function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');

  return cleaned || 'Suno_Track';
}

export function buildRecordingFileName(
  track: Pick<SunoTrack, 'rank' | 'title' | 'artist'>,
  format: AudioOutputFormat,
  template = '{rank}_{title}_{date}',
  now: Date = new Date()
): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${hours}${minutes}`;

  const rankLabel = track.rank > 0 ? `Top${track.rank}` : 'Suno';
  const safeTitle = sanitizeFileName(track.title).slice(0, 60);
  const safeArtist = sanitizeFileName(track.artist).slice(0, 32);

  const populated = template
    .replace(/\{rank\}/gi, rankLabel)
    .replace(/\{title\}/gi, safeTitle)
    .replace(/\{artist\}/gi, safeArtist)
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{time\}/gi, timeStr);

  const baseName = sanitizeFileName(populated);
  const ext = format === 'wav' ? 'wav' : 'webm';
  return `${baseName}.${ext}`;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
