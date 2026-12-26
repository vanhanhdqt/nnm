import type { SunoTrack } from '../types/suno';

export const STUDIO_SUNO_CATALOG: SunoTrack[] = [
  {
    id: 'suno-top1-midnight-echo',
    rank: 1,
    title: 'Đêm Mưa Phố Thị (Midnight Echo)',
    artist: '@nguyen_synthwave',
    styleTags: ['Lo-Fi Chill', 'Vietnamese R&B', 'Warm Rhodes'],
    durationSec: 158,
    plays: 184290,
    likes: 24610,
    lyrics: `[Verse 1]
Ánh đèn vàng hắt lên mặt đường sau cơn mưa
Từng nhịp bass trôi nhẹ qua khung cửa thưa
Đêm nay thành phố ngủ yên trong tiếng đàn
Chỉ còn lại giai điệu vang lên dịu dàng.

[Chorus]
Ghi lại khoảnh khắc Top 1 giữa màn đêm
Âm thanh mộc mạc, từng nốt trầm êm đềm
Lưu vào ký ức, giữ trọn vẹn từng thanh âm
Một bản nhạc dành riêng cho những phút lặng thầm.`,
    sunoUrl: 'https://suno.com/song/midnight-echo-top1',
    coverUrl: '/src/assets/images/suno_cover_midnight_echo_1796464470583.jpg',
    sourceType: 'studio-synth',
    synthPreset: 'midnight',
    fetchedAt: new Date().toISOString(),
  },
  {
    id: 'suno-top2-saigon-cassette',
    rank: 2,
    title: 'Băng Cassette Sài Gòn 1998',
    artist: '@analog_hoang',
    styleTags: ['Acoustic Soul', 'Tape Saturation', 'Indie Pop'],
    durationSec: 174,
    plays: 142650,
    likes: 19300,
    lyrics: `[Verse 1]
Cuộn băng cũ quay đều trên bàn gỗ nâu
Tiếng kim đồng hồ VU khẽ nhảy theo nhịp sầu
Cà phê sữa đá tan chậm bên hiên nhà
Giai điệu Suno ngân lên khúc hoài ca.

[Chorus]
Quay ngược thời gian qua từng dải tần số
Giữ lại thanh xuân trong kho nhạc riêng tư.`,
    sunoUrl: 'https://suno.com/song/saigon-cassette-top2',
    coverUrl: '/src/assets/images/suno_cover_saigon_lofi_1796464471682.jpg',
    sourceType: 'studio-synth',
    synthPreset: 'lofi',
    fetchedAt: new Date().toISOString(),
  },
  {
    id: 'suno-top3-solar-drift',
    rank: 3,
    title: 'Nắng Sớm Trên Đĩa Nhựa (Solar Drift)',
    artist: '@minh_ambient',
    styleTags: ['Neo-Classical', 'Ambient Synth', 'Instrumental'],
    durationSec: 142,
    plays: 98410,
    likes: 13840,
    lyrics: `[Instrumental Break]
Giai điệu không lời với tiếng pad analog ấm áp, arpeggio trong trẻo và nhịp trống nhẹ nhàng như ánh nắng buổi sáng chiếu qua phòng thu.`,
    sunoUrl: 'https://suno.com/song/solar-drift-top3',
    coverUrl: '/src/assets/images/suno_cover_solar_drift_1796464471764.jpg',
    sourceType: 'studio-synth',
    synthPreset: 'solar',
    fetchedAt: new Date().toISOString(),
  },
];
