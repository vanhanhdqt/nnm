import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

function isSafeSunoUrl(rawUrl: string): { ok: boolean; url?: URL; reason?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, reason: 'Thiếu đường dẫn URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'URL không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Chỉ hỗ trợ giao thức HTTP/HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'URL không được chứa thông tin xác thực.' };
  }
  const host = parsed.hostname.toLowerCase();
  const allowed =
    ALLOWED_SUNO_HOSTS.has(host) ||
    host.endsWith('.suno.com') ||
    host.endsWith('.suno.ai');
  if (!allowed) {
    return { ok: false, reason: 'Chỉ cho phép tên miền chính thức của Suno (suno.com / suno.ai).' };
  }
  return { ok: true, url: parsed };
}

async function safeFetchSuno(
  initialUrl: string,
  options: { accept?: string; method?: string; timeoutMs?: number } = {}
): Promise<Response> {
  let currentUrl = initialUrl;
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = isSafeSunoUrl(currentUrl);
    if (!check.ok || !check.url) {
      throw new Error(check.reason || 'URL đích không hợp lệ.');
    }

    const res = await fetch(check.url.toString(), {
      method: options.method || 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: options.accept || 'application/json, text/html;q=0.9, */*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      signal: AbortSignal.timeout(options.timeoutMs ?? 6000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return res;
      }
      currentUrl = new URL(location, check.url).toString();
      continue;
    }

    return res;
  }

  throw new Error('Quá nhiều chuyển hướng từ Suno.');
}

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractMeta(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const p1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const p2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
    'i'
  );
  const m = html.match(p1) ?? html.match(p2);
  return m?.[1] ? decodeHtml(m[1].trim()) : undefined;
}

function parseSunoHtml(html: string, sourceUrl: string, songId?: string) {
  const ogTitle = extractMeta(html, 'og:title');
  const ogAudio = extractMeta(html, 'og:audio');
  const ogImage = extractMeta(html, 'og:image');
  const ogDesc = extractMeta(html, 'og:description');
  const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];

  const rawTitle = ogTitle || (titleTag ? decodeHtml(titleTag.trim()) : '');
  let title = rawTitle.replace(/\s*\|\s*Suno\s*$/i, '').trim();
  let artist = 'Suno Creator';

  const byMatch = title.match(/^(.+?)\s+by\s+(@?[^\s|]+.*)$/i);
  if (byMatch) {
    title = byMatch[1].trim();
    artist = byMatch[2].trim();
  }

  const audioJson = html.match(/"audio_url"\s*:\s*"(https:[^"]+\.mp3[^"]*)"/)?.[1]?.replace(/\\u002F/g, '/');
  const imageJson = html.match(/"image_(?:large_)?url"\s*:\s*"(https:[^"]+)"/)?.[1]?.replace(/\\u002F/g, '/');
  const promptJson = html.match(/"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1];
  const tagsJson = html.match(/"tags"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1];
  const displayNameJson = html.match(/"display_name"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1];

  let lyrics = ogDesc || '';
  if (promptJson) {
    try {
      lyrics = JSON.parse(`"${promptJson}"`);
    } catch {
      lyrics = promptJson;
    }
  }

  const styleTags = tagsJson
    ? tagsJson
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5)
    : ['Suno Live'];

  const audioUrl = ogAudio || audioJson || (songId ? `https://cdn1.suno.ai/${songId}.mp3` : undefined);
  const coverUrl = ogImage || imageJson || '/src/assets/images/suno_cover_midnight_echo_1796464470583.jpg';

  return {
    id: songId ? `suno-${songId}` : `suno-${Date.now()}`,
    rank: 1,
    title: title || (songId ? `Suno Track ${songId.slice(0, 8)}` : 'Bài hát Suno'),
    artist: displayNameJson || artist,
    styleTags,
    durationSec: 150,
    plays: 0,
    likes: 0,
    lyrics: lyrics || 'Nội dung trích xuất trực tiếp từ đường dẫn Suno.',
    sunoUrl: sourceUrl,
    audioUrl,
    coverUrl,
    sourceType: 'live-suno' as const,
    fetchedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sunovault-studio' });
  });

  app.get('/api/suno/trending', async (_req, res) => {
    try {
      const apiRes = await safeFetchSuno(
        'https://studio-api.prod.suno.com/api/feed/v2?hide_disliked=true&is_public=true',
        { accept: 'application/json', timeoutMs: 5000 }
      );

      if (apiRes.ok) {
        const data = (await apiRes.json()) as {
          clips?: Array<{
            id?: string;
            title?: string;
            display_name?: string;
            handle?: string;
            audio_url?: string;
            image_url?: string;
            image_large_url?: string;
            play_count?: number;
            upvote_count?: number;
            metadata?: {
              tags?: string;
              prompt?: string;
              duration?: number;
            };
          }>;
        };

        const clips = Array.isArray(data?.clips) ? data.clips : [];
        const validClips = clips
          .filter((c) => c?.id && c?.audio_url && c?.title)
          .sort((a, b) => (b.play_count ?? 0) - (a.play_count ?? 0))
          .slice(0, 10);

        if (validClips.length > 0) {
          const tracks = validClips.map((c, idx) => ({
            id: `suno-${c.id}`,
            rank: idx + 1,
            title: c.title || 'Untitled Suno Track',
            artist: c.handle ? `@${c.handle}` : c.display_name || 'Suno Creator',
            styleTags: c.metadata?.tags
              ? c.metadata.tags
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 4)
              : ['Suno Trending'],
            durationSec: Math.round(c.metadata?.duration || 150),
            plays: c.play_count ?? 0,
            likes: c.upvote_count ?? 0,
            lyrics: c.metadata?.prompt || 'Bài hát thịnh hành từ bảng xếp hạng Suno.',
            sunoUrl: `https://suno.com/song/${c.id}`,
            audioUrl: c.audio_url,
            coverUrl:
              c.image_large_url ||
              c.image_url ||
              '/src/assets/images/suno_cover_midnight_echo_1796464470583.jpg',
            sourceType: 'live-suno' as const,
            fetchedAt: new Date().toISOString(),
          }));

          res.json({ mode: 'live', tracks, fetchedAt: new Date().toISOString() });
          return;
        }
      }

      res.json({
        mode: 'studio-fallback',
        reason:
          'Nguồn bảng xếp hạng Suno công khai cần liên kết trực tiếp hoặc phiên trình duyệt; đang dùng danh mục Studio Top 1 tích hợp.',
        tracks: [],
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.json({
        mode: 'studio-fallback',
        reason:
          'Không thể kết nối trực tiếp bảng xếp hạng Suno từ môi trường máy chủ hiện tại; đã kích hoạt bộ phát Top 1 Studio nội bộ.',
        tracks: [],
        fetchedAt: new Date().toISOString(),
      });
    }
  });

  app.post('/api/suno/extract', async (req, res) => {
    const rawUrl = req.body?.url;
    const check = isSafeSunoUrl(rawUrl);
    if (!check.ok || !check.url) {
      res.status(400).json({ ok: false, error: check.reason || 'URL Suno không hợp lệ.' });
      return;
    }

    const normalizedUrl = check.url.toString();
    const songMatch = check.url.pathname.match(/\/song\/([a-zA-Z0-9-]{8,64})/);
    const songId = songMatch?.[1];

    try {
      const pageRes = await safeFetchSuno(normalizedUrl, {
        accept: 'text/html,application/xhtml+xml',
        timeoutMs: 6000,
      });

      if (!pageRes.ok) {
        if (songId) {
          res.json({
            ok: true,
            partial: true,
            track: {
              id: `suno-${songId}`,
              rank: 1,
              title: `Suno Song ${songId.slice(0, 8)}`,
              artist: '@suno_creator',
              styleTags: ['Suno Link'],
              durationSec: 150,
              plays: 0,
              likes: 0,
              lyrics: 'Đã nhận diện ID bài hát Suno từ liên kết.',
              sunoUrl: normalizedUrl,
              audioUrl: `https://cdn1.suno.ai/${songId}.mp3`,
              coverUrl: '/src/assets/images/suno_cover_midnight_echo_1796464470583.jpg',
              sourceType: 'live-suno',
              fetchedAt: new Date().toISOString(),
            },
          });
          return;
        }
        res.status(502).json({
          ok: false,
          error: `Suno từ chối phản hồi (mã ${pageRes.status}). Hãy thử dùng nguồn Studio hoặc ghi âm trực tiếp từ tab trình duyệt.`,
        });
        return;
      }

      const html = await pageRes.text();
      const track = parseSunoHtml(html, normalizedUrl, songId);
      res.json({ ok: true, partial: false, track });
    } catch {
      res.status(502).json({
        ok: false,
        error:
          'Không thể tải trang Suno trực tiếp từ máy chủ. Bạn vẫn có thể chọn nguồn Studio hoặc ghi âm qua Tab trình duyệt.',
      });
    }
  });

  app.get('/api/suno/audio', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const check = isSafeSunoUrl(rawUrl);
    if (!check.ok || !check.url) {
      res.status(400).json({ error: check.reason || 'URL âm thanh không hợp lệ.' });
      return;
    }

    try {
      const upstream = await safeFetchSuno(check.url.toString(), {
        accept: 'audio/mpeg, audio/wav, audio/*;q=0.9, */*;q=0.5',
        timeoutMs: 12000,
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'Không thể tải luồng âm thanh từ Suno CDN.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      if (!contentType.startsWith('audio/') && !contentType.includes('octet-stream')) {
        res.status(415).json({ error: 'Nội dung trả về không phải tệp âm thanh.' });
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=300');
      const arrayBuffer = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).json({ error: 'Lỗi kết nối khi phát luồng âm thanh Suno.' });
    }
  });

  const vaultDir = path.resolve(__dirname, 'personal_pc_vault');
  fs.mkdirSync(vaultDir, { recursive: true });

  const sanitizeVaultName = (raw: string): string => {
    const base = path.basename(raw || 'Suno_Track.wav');
    const cleaned = base
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
      .replace(/\.\.+/g, '.')
      .replace(/^_+/, '');
    return cleaned || `Suno_Track_${Date.now()}.wav`;
  };

  app.post(
    '/api/pc-vault/save',
    express.raw({ type: ['audio/wav', 'audio/webm', 'application/octet-stream'], limit: '120mb' }),
    async (req, res) => {
      try {
        const rawName = typeof req.query.fileName === 'string' ? req.query.fileName : 'recording.wav';
        const safeName = sanitizeVaultName(rawName);
        if (!/\.(wav|webm|mp3)$/i.test(safeName)) {
          res.status(400).json({ ok: false, error: 'Định dạng tệp không hợp lệ.' });
          return;
        }

        const resolvedAudioPath = path.resolve(vaultDir, safeName);
        if (!resolvedAudioPath.startsWith(vaultDir + path.sep)) {
          res.status(400).json({ ok: false, error: 'Đường dẫn tệp không hợp lệ.' });
          return;
        }

        const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (bodyBuffer.length === 0) {
          res.status(400).json({ ok: false, error: 'Dữ liệu âm thanh trống.' });
          return;
        }

        await fs.promises.writeFile(resolvedAudioPath, bodyBuffer);

        const metaHeader = req.headers['x-suno-meta'];
        if (typeof metaHeader === 'string' && metaHeader.length > 0 && metaHeader.length < 16384) {
          try {
            const decodedMeta = decodeURIComponent(metaHeader);
            const parsedMeta = JSON.parse(decodedMeta);
            const jsonName = safeName.replace(/\.(wav|webm|mp3)$/i, '.json');
            const resolvedMetaPath = path.resolve(vaultDir, jsonName);
            if (resolvedMetaPath.startsWith(vaultDir + path.sep)) {
              await fs.promises.writeFile(resolvedMetaPath, JSON.stringify(parsedMeta, null, 2), 'utf8');
            }
          } catch {
            // ignore optional metadata write errors
          }
        }

        res.json({
          ok: true,
          fileName: safeName,
          vaultPath: `personal_pc_vault/${safeName}`,
          sizeBytes: bodyBuffer.length,
        });
      } catch {
        res.status(500).json({ ok: false, error: 'Không thể ghi tệp vào kho lưu trữ cục bộ.' });
      }
    }
  );

  app.get('/api/pc-vault/list', async (_req, res) => {
    try {
      const entries = await fs.promises.readdir(vaultDir, { withFileTypes: true });
      const files = await Promise.all(
        entries
          .filter((e) => e.isFile() && /\.(wav|webm|mp3)$/i.test(e.name))
          .map(async (e) => {
            const fullPath = path.resolve(vaultDir, e.name);
            const stat = await fs.promises.stat(fullPath);
            return {
              fileName: e.name,
              sizeBytes: stat.size,
              modifiedAt: stat.mtime.toISOString(),
            };
          })
      );
      res.json({ ok: true, vaultDir: 'personal_pc_vault', files });
    } catch {
      res.status(500).json({ ok: false, files: [] });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SunoVault Studio server running on http://localhost:${PORT}`);
  });
}

startServer();
