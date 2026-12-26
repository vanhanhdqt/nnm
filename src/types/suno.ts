export type TrackSourceType = 'live-suno' | 'studio-synth' | 'tab-capture';
export type SynthPreset = 'midnight' | 'lofi' | 'solar';
export type AudioOutputFormat = 'wav' | 'webm';
export type WorkspaceTab = 'studio' | 'suno-chart' | 'pc-library' | 'automation';

export interface SunoTrack {
  id: string;
  rank: number;
  title: string;
  artist: string;
  styleTags: string[];
  durationSec: number;
  plays: number;
  likes: number;
  lyrics: string;
  sunoUrl: string;
  audioUrl?: string;
  coverUrl: string;
  sourceType: TrackSourceType;
  synthPreset?: SynthPreset;
  fetchedAt: string;
}

export interface RecordedFile {
  id: string;
  trackId: string;
  rank: number;
  title: string;
  artist: string;
  format: AudioOutputFormat;
  fileName: string;
  sizeBytes: number;
  durationSec: number;
  recordedAt: string;
  savedToPcFolder: boolean;
  pcFolderName?: string;
  lyrics?: string;
  coverUrl?: string;
  sunoUrl?: string;
}

export interface AutoRecordConfig {
  autoSaveToFolder: boolean;
  autoDownloadFallback: boolean;
  format: AudioOutputFormat;
  captureLimitSec: number; // 0 means full track duration
  pollIntervalMinutes: 0 | 15 | 60 | 360;
  skipDuplicates: boolean;
  includeMetadataJson: boolean;
  fileNameTemplate: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  status: 'success' | 'warning' | 'error' | 'info';
}
