import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDuplicateTrack,
  parseSunoHtmlMeta,
  selectTopOneTrack,
  validateSunoUrl,
} from './sunoParser';
import { buildRecordingFileName, formatBytes, formatDuration, sanitizeFileName } from './fileNaming';
import type { RecordedFile, SunoTrack } from '../types/suno';

test('validateSunoUrl accepts official Suno domains and extracts song ID', () => {
  const valid = validateSunoUrl('https://suno.com/song/12345678-aaaa-bbbb-cccc-1234567890ab');
  assert.equal(valid.valid, true);
  assert.equal(valid.songId, '12345678-aaaa-bbbb-cccc-1234567890ab');

  const cdn = validateSunoUrl('https://cdn1.suno.ai/12345678-aaaa-bbbb-cccc-1234567890ab.mp3');
  assert.equal(cdn.valid, true);
});

test('validateSunoUrl blocks non-Suno hosts, localhost, and private IPs', () => {
  assert.equal(validateSunoUrl('http://127.0.0.1:8080/secret').valid, false);
  assert.equal(validateSunoUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateSunoUrl('https://evil.example.com/suno.com').valid, false);
  assert.equal(validateSunoUrl('javascript:alert(1)').valid, false);
  assert.equal(validateSunoUrl('').valid, false);
});

test('parseSunoHtmlMeta extracts title, artist, audio, and prompt from Suno HTML', () => {
  const sampleHtml = `
    <html>
      <head>
        <meta property="og:title" content="Midnight Neon by @suno_star | Suno" />
        <meta property="og:audio" content="https://cdn1.suno.ai/abc-123.mp3" />
        <meta property="og:image" content="https://cdn2.suno.ai/image_abc-123.jpeg" />
        <meta property="og:description" content="[Verse 1] Rain on the window" />
      </head>
    </html>
  `;
  const parsed = parseSunoHtmlMeta(sampleHtml, 'https://suno.com/song/abc-123');
  assert.ok(parsed);
  assert.equal(parsed.title, 'Midnight Neon');
  assert.equal(parsed.artist, '@suno_star');
  assert.equal(parsed.audioUrl, 'https://cdn1.suno.ai/abc-123.mp3');
  assert.equal(parsed.lyrics, '[Verse 1] Rain on the window');
});

test('selectTopOneTrack picks rank #1 and falls back to highest plays', () => {
  const tracks: SunoTrack[] = [
    {
      id: 't2',
      rank: 2,
      title: 'Track 2',
      artist: 'A',
      styleTags: [],
      durationSec: 120,
      plays: 5000,
      likes: 100,
      lyrics: '',
      sunoUrl: 'https://suno.com/song/2',
      coverUrl: '',
      sourceType: 'studio-synth',
      fetchedAt: '',
    },
    {
      id: 't1',
      rank: 1,
      title: 'Track 1',
      artist: 'B',
      styleTags: [],
      durationSec: 120,
      plays: 1000,
      likes: 50,
      lyrics: '',
      sunoUrl: 'https://suno.com/song/1',
      coverUrl: '',
      sourceType: 'studio-synth',
      fetchedAt: '',
    },
  ];
  assert.equal(selectTopOneTrack(tracks)?.id, 't1');
  assert.equal(selectTopOneTrack([]), null);
});

test('isDuplicateTrack detects already-recorded tracks', () => {
  const saved: RecordedFile[] = [
    {
      id: 'rec-1',
      trackId: 'suno-top1',
      rank: 1,
      title: 'Top 1',
      artist: 'Creator',
      format: 'wav',
      fileName: 'Top1.wav',
      sizeBytes: 1024,
      durationSec: 12,
      recordedAt: '2026-12-05T00:00:00Z',
      savedToPcFolder: false,
    },
  ];
  assert.equal(isDuplicateTrack('suno-top1', saved), true);
  assert.equal(isDuplicateTrack('suno-top2', saved), false);
});

test('fileNaming builds safe PC filenames and formats durations/sizes', () => {
  assert.equal(sanitizeFileName('Bad:Name/With\\Illegal*Chars?'), 'Bad_Name_With_Illegal_Chars');
  const fileName = buildRecordingFileName(
    { rank: 1, title: 'Đêm Mưa: Phố Thị?', artist: '@nguyen' },
    'wav',
    '{rank}_{title}_{date}',
    new Date('2026-12-05T10:30:00Z')
  );
  assert.equal(fileName, 'Top1_Đêm_Mưa_Phố_Thị_2026-12-05.wav');
  assert.equal(formatDuration(75), '01:15');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});
