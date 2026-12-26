import type { RecordedFile, SunoTrack } from '../types/suno';

const ALLOWED_SUNO_HOSTS = new Set([
  'suno.com',
  'www.suno.com',
  'suno.ai',
  'app.suno.ai',
  'cdn1.suno.ai',
  'cdn2.suno.ai',
  'audiopipe.suno.ai',
  'studio-api.prod.suno.com',
]);

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  songId?: string;
  error?: string;
}

export function isAllowedSunoHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (ALLOWED_SUNO_HOSTS.has(lower)) {
    return true;
  }
  return lower.endsWith('.suno.com') || lower.endsWith('.suno.ai');
}

export function validateSunoUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Vui lòng nhập đường dẫn bài hát Suno.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Đường dẫn không đúng định dạng URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Chỉ hỗ trợ giao thức HTTP hoặc HTTPS.' };
  }

  if (!isAllowedSunoHost(parsed.hostname)) {
    return {
      valid: false,
      error: 'Chỉ chấp nhận liên kết thuộc tên miền chính thức của Suno (suno.com / suno.ai).',
    };
  }

  const songMatch = parsed.pathname.match(/\/song\/([a-zA-Z0-9-]{8,64})/);
  const cdnMatch = parsed.pathname.match(/\/([a-f0-9-]{36})\.mp3$/i);
  const songId = songMatch?.[1] ?? cdnMatch?.[1];

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    songId,
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractMetaContent(html: string, propertyOrName: string): string | undefined {
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const pattern2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(pattern1) ?? html.match(pattern2);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : undefined;
}

export function parseSunoHtmlMeta(html: string, sourceUrl: string): Partial<SunoTrack> | null {
  if (!html || typeof html !== 'string') {
    return null;
  }

  const ogTitle = extractMetaContent(html, 'og:title');
  const ogAudio = extractMetaContent(html, 'og:audio');
  const ogImage = extractMetaContent(html, 'og:image');
  const ogDesc = extractMetaContent(html, 'og:description');
  const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

  const rawTitle = ogTitle || (titleTagMatch ? decodeHtmlEntities(titleTagMatch[1].trim()) : undefined);

  // Clean Suno suffix like "Song Title | Suno" or "Song Title by @creator | Suno"
  let cleanTitle = rawTitle?.replace(/\s*\|\s*Suno\s*$/i, '').trim();
  let artist = 'Suno Creator';

  if (cleanTitle) {
    const byMatch = cleanTitle.match(/^(.+?)\s+by\s+(@?[^\s|]+.*)$/i);
    if (byMatch) {
      cleanTitle = byMatch[1].trim();
      artist = byMatch[2].trim();
    }
  }

  // Attempt to extract embedded clip JSON fields if present in hydrated payload
  const audioJsonMatch = html.match(/"audio_url"\s*:\s*"(https:[^"]+\.mp3[^"]*)"/);
  const imageJsonMatch = html.match(/"image_(?:large_)?url"\s*:\s*"(https:[^"]+)"/);
  const promptJsonMatch = html.match(/"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  const tagsJsonMatch = html.match(/"tags"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  const displayNameMatch = html.match(/"display_name"\s*:\s*"((?:[^"\\]|\\.)*)"/);

  const resolvedAudioUrl = ogAudio || audioJsonMatch?.[1]?.replace(/\\u002F/g, '/');
  const resolvedCoverUrl = ogImage || imageJsonMatch?.[1]?.replace(/\\u002F/g, '/');

  let lyrics = ogDesc || '';
  if (promptJsonMatch?.[1]) {
    try {
      lyrics = JSON.parse(`"${promptJsonMatch[1]}"`);
    } catch {
      lyrics = promptJsonMatch[1];
    }
  }

  const styleTags = tagsJsonMatch?.[1]
    ? tagsJsonMatch[1]
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5)
    : ['Suno AI'];

  if (displayNameMatch?.[1]) {
    artist = displayNameMatch[1];
  }

  if (!cleanTitle && !resolvedAudioUrl) {
    return null;
  }

  return {
    title: cleanTitle || 'Bài hát Suno chưa đặt tên',
    artist,
    audioUrl: resolvedAudioUrl,
    coverUrl: resolvedCoverUrl,
    lyrics,
    styleTags,
    sunoUrl: sourceUrl,
  };
}

export function selectTopOneTrack(tracks: SunoTrack[]): SunoTrack | null {
  if (!tracks.length) {
    return null;
  }
  const sorted = [...tracks].sort((a, b) => {
    if (a.rank !== b.rank) {
      return a.rank - b.rank;
    }
    return b.plays - a.plays;
  });
  return sorted[0];
}

export function isDuplicateTrack(trackId: string, recordedFiles: RecordedFile[]): boolean {
  return recordedFiles.some((file) => file.trackId === trackId);
}
