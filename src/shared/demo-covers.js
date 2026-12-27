/**
 * Generates a curated 56-track demo playlist with 50 unique album covers
 * (plus 6 intentional duplicate-album songs scattered in Top 50, so users can
 * test the "同专辑封面去重并从第 51 首起递补" toggle offline!).
 */

import { extractDominantColorFromImage } from './color-sort.js';

const DEMO_ALBUM_SEEDS = [
  { album: 'Midnight Velvet', artist: 'LUNA WAVE', palette: ['#FF2D55', '#581845', '#FFD166'], motif: 'vinyl' },
  { album: 'Neon Harbor', artist: 'Kaito & The Pulse', palette: ['#00D2FF', '#1D2B64', '#F8CDDA'], motif: 'rings' },
  { album: 'Amber Horizon', artist: 'Sora Takahashi', palette: ['#F97316', '#7C2D12', '#FDE68A'], motif: 'sun' },
  { album: 'Glass Gardens', artist: 'Mireille', palette: ['#10B981', '#064E3B', '#A7F3D0'], motif: 'arch' },
  { album: 'Ultraviolet Tape', artist: 'SYNTHIA', palette: ['#8B5CF6', '#311068', '#F472B6'], motif: 'stripes' },
  { album: 'Paper Planes', artist: 'The Quiet North', palette: ['#E2E8F0', '#334155', '#38BDF8'], motif: 'diag' },
  { album: 'Crimson Echoes', artist: 'Valerie Chen', palette: ['#E11D48', '#1F1221', '#FB7185'], motif: 'orb' },
  { album: 'Cobalt Dreams', artist: 'Azure Transit', palette: ['#2563EB', '#0F172A', '#93C5FD'], motif: 'grid' },
  { album: 'Golden Hour 94', artist: 'Nostalgia Club', palette: ['#F59E0B', '#451A03', '#FEF3C7'], motif: 'sun' },
  { album: 'Velvet Rain', artist: 'Nocturne Trio', palette: ['#6366F1', '#1E1B4B', '#C7D2FE'], motif: 'waves' },
  { album: 'Matcha Static', artist: 'Yuki Mori', palette: ['#84CC16', '#1A2E05', '#ECFCCB'], motif: 'blocks' },
  { album: 'Coral Boulevard', artist: 'Sunset FM', palette: ['#FB7185', '#9F1239', '#FFE4E6'], motif: 'vinyl' },
  { album: 'Obsidian Heart', artist: 'MONO//CHROME', palette: ['#27272A', '#09090B', '#F4F4F5'], motif: 'rings' },
  { album: 'Cyanide Pop', artist: 'Vespera', palette: ['#06B6D4', '#083344', '#CFFAFE'], motif: 'diag' },
  { album: 'Tangerine Sky', artist: 'Harbor Kids', palette: ['#FB923C', '#9A3412', '#FFEDD5'], motif: 'orb' },
  { album: 'Lavender Haze II', artist: 'Celine Park', palette: ['#C084FC', '#3B0764', '#F3E8FF'], motif: 'waves' },
  { album: 'Emerald City', artist: 'Jade Circuit', palette: ['#059669', '#022C22', '#6EE7B7'], motif: 'arch' },
  { album: 'Starlight Motel', artist: 'Electric Motel', palette: ['#EC4899', '#500724', '#FBCFE8'], motif: 'stripes' },
  { album: 'Polaroid Winter', artist: 'Nordic Youth', palette: ['#CBD5E1', '#475569', '#F8FAFC'], motif: 'blocks' },
  { album: 'Saffron Nights', artist: 'Rohan & Maya', palette: ['#EAB308', '#713F12', '#FEF08A'], motif: 'sun' },
  { album: 'Deep Indigo', artist: 'Tidal Drift', palette: ['#4338CA', '#0C0A3E', '#A5B4FC'], motif: 'vinyl' },
  { album: 'Rosewater', artist: 'Aoi Lin', palette: ['#F43F5E', '#881337', '#FECDD3'], motif: 'orb' },
  { album: 'Mint Condition', artist: 'Stereo Botanica', palette: ['#34D399', '#065F46', '#D1FAE5'], motif: 'grid' },
  { album: 'Copper Wire', artist: 'Analog Ghosts', palette: ['#EA580C', '#431407', '#FDBA74'], motif: 'stripes' },
  { album: 'Electric Violet', artist: 'Nova IX', palette: ['#9333EA', '#2E1065', '#E9D5FF'], motif: 'rings' },
  { album: 'Pacific Highway', artist: 'Coastline 88', palette: ['#0EA5E9', '#0C4A6E', '#BAE6FD'], motif: 'waves' },
  { album: 'Cherry Soda', artist: 'Pop Arcade', palette: ['#DC2626', '#450A0A', '#FCA5A5'], motif: 'blocks' },
  { album: 'Teal Horizon', artist: 'Deep Submerge', palette: ['#14B8A6', '#134E4A', '#99F6E4'], motif: 'arch' },
  { album: 'Champagne Dust', artist: 'Atelier Blanc', palette: ['#D6D3D1', '#57534E', '#FAFAF9'], motif: 'diag' },
  { album: 'Magenta Rush', artist: 'Hyperdrive', palette: ['#D946EF', '#4A044E', '#F5D0FE'], motif: 'orb' },
  { album: 'Forest Floor', artist: 'Moss & Echo', palette: ['#22C55E', '#14532D', '#BBF7D0'], motif: 'vinyl' },
  { album: 'Solar Flare', artist: 'Helios', palette: ['#FACC15', '#854D0E', '#FEF9C3'], motif: 'sun' },
  { album: 'Sapphire Lounge', artist: 'Blue Note Lab', palette: ['#1D4ED8', '#172554', '#BFDBFE'], motif: 'grid' },
  { album: 'Blush Vinyl', artist: 'Peach Fuzz', palette: ['#FDA4AF', '#881337', '#FFF1F2'], motif: 'rings' },
  { album: 'Graphite Beat', artist: 'Klangwerk', palette: ['#52525B', '#18181B', '#E4E4E7'], motif: 'stripes' },
  { album: 'Turquoise Mirage', artist: 'Oasis Drive', palette: ['#22D3EE', '#164E63', '#A5F3FC'], motif: 'waves' },
  { album: 'Vermilion Sun', artist: 'Kurenai', palette: ['#EF4444', '#7F1D1D', '#FEE2E2'], motif: 'sun' },
  { album: 'Periwinkle Sky', artist: 'Cloud Atlas', palette: ['#818CF8', '#312E81', '#E0E7FF'], motif: 'arch' },
  { album: 'Pistachio Groove', artist: 'Funk Botanist', palette: ['#A3E635', '#365314', '#F7FEE7'], motif: 'diag' },
  { album: 'Plum Shadows', artist: 'Velvet Room', palette: ['#A855F7', '#3B0764', '#F3E8FF'], motif: 'vinyl' },
  { album: 'Scarlet Letter', artist: 'Red Tape', palette: ['#BE123C', '#2B0713', '#FDA4AF'], motif: 'blocks' },
  { album: 'Arctic Signal', artist: 'Glacier FM', palette: ['#38BDF8', '#082F49', '#E0F2FE'], motif: 'grid' },
  { album: 'Honeycomb', artist: 'Amber Waves', palette: ['#D97706', '#451A03', '#FDE68A'], motif: 'orb' },
  { album: 'Jade Lantern', artist: 'Nara Sound', palette: ['#10B981', '#042F2E', '#A7F3D0'], motif: 'rings' },
  { album: 'Fuchsia Dream', artist: 'Disco Fever', palette: ['#E879F9', '#701A75', '#FAE8FF'], motif: 'stripes' },
  { album: 'Midnight Espresso', artist: 'Café Noir', palette: ['#78350F', '#1C1917', '#FDE68A'], motif: 'arch' },
  { album: 'Skyline Blur', artist: 'Metro Lines', palette: ['#3B82F6', '#1E3A8A', '#DBEAFE'], motif: 'waves' },
  { album: 'Apricot Dawn', artist: 'Morningside', palette: ['#FDBA74', '#7C2D12', '#FFF7ED'], motif: 'sun' },
  { album: 'Orchid Pulse', artist: 'Lumen', palette: ['#F472B6', '#831843', '#FCE7F3'], motif: 'vinyl' },
  { album: 'Silver Lining', artist: 'Chrome Choir', palette: ['#94A3B8', '#0F172A', '#F1F5F9'], motif: 'diag' }
];

function paintSyntheticCover(seed, index, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const [c1, c2, c3] = seed.palette;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  switch (seed.motif) {
    case 'vinyl': {
      ctx.fillStyle = 'rgba(10,10,14,0.68)';
      ctx.beginPath();
      ctx.arc(size * 0.52, size * 0.52, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let r = 0.16; r <= 0.33; r += 0.055) {
        ctx.beginPath();
        ctx.arc(size * 0.52, size * 0.52, size * r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(size * 0.52, size * 0.52, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sun': {
      const sunGrad = ctx.createRadialGradient(size * 0.5, size * 0.44, 6, size * 0.5, size * 0.44, size * 0.34);
      sunGrad.addColorStop(0, c3);
      sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.44, size * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, size * 0.64, size, size * 0.36);
      break;
    }
    case 'rings': {
      ctx.strokeStyle = c3;
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 4; i += 1) {
        ctx.lineWidth = Math.max(4, 14 - i * 3);
        ctx.beginPath();
        ctx.arc(size * 0.5, size * 0.5, size * (0.14 + i * 0.1), 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'arch': {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.46, size * 0.28, Math.PI, 0);
      ctx.lineTo(size * 0.78, size * 0.86);
      ctx.lineTo(size * 0.22, size * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.54, size * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'stripes': {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.3;
      for (let i = -2; i < 7; i += 1) {
        ctx.save();
        ctx.translate(size * 0.5, size * 0.5);
        ctx.rotate(-0.45);
        ctx.fillRect(-size, i * 28 - 90, size * 2, 13);
        ctx.restore();
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = c3;
      ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.14);
      break;
    }
    case 'diag': {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.moveTo(0, size * 0.72);
      ctx.lineTo(size * 0.78, 0);
      ctx.lineTo(size, 0);
      ctx.lineTo(size, size * 0.26);
      ctx.lineTo(size * 0.26, size);
      ctx.lineTo(0, size);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'waves': {
      ctx.strokeStyle = c3;
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.65;
      for (let row = 0; row < 5; row += 1) {
        ctx.beginPath();
        const baseY = size * (0.2 + row * 0.15);
        for (let x = 0; x <= size; x += 12) {
          const y = baseY + Math.sin(x * 0.045 + row) * 16;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.35;
      const step = size / 4;
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          if ((r + c) % 2 === 0) {
            ctx.fillRect(c * step + 8, r * step + 8, step - 16, step - 16);
          }
        }
      }
      break;
    }
    case 'blocks': {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(size * 0.14, size * 0.16, size * 0.42, size * 0.42);
      ctx.globalAlpha = 0.45;
      ctx.fillRect(size * 0.44, size * 0.44, size * 0.42, size * 0.42);
      break;
    }
    default: {
      const orb = ctx.createRadialGradient(size * 0.35, size * 0.35, 10, size * 0.5, size * 0.5, size * 0.45);
      orb.addColorStop(0, c3);
      orb.addColorStop(0.55, c1);
      orb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, size, size);
      break;
    }
  }
  ctx.restore();

  // Subtle album sleeve typography strip
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `700 ${Math.round(size * 0.075)}px "Segoe UI", sans-serif`;
  ctx.fillText(seed.album.slice(0, 14).toUpperCase(), size * 0.08, size * 0.84);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = `500 ${Math.round(size * 0.055)}px "Segoe UI", sans-serif`;
  ctx.fillText(seed.artist.slice(0, 18), size * 0.08, size * 0.92);
  ctx.restore();

  // Crisp subtle edge vignette
  const edge = ctx.createLinearGradient(0, 0, 0, size);
  edge.addColorStop(0, 'rgba(255,255,255,0.12)');
  edge.addColorStop(0.18, 'rgba(255,255,255,0)');
  edge.addColorStop(0.82, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);

  const color = extractDominantColorFromImage(canvas);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  return { canvas, dataUrl, color, key: `demo-album-${index}` };
}

/**
 * Create a rich 56-song demo playlist (including 6 duplicate-album songs in Top 50,
 * plus 6 fresh albums at ranks #51-#56 so deduplication backfills seamlessly to 50 unique covers!).
 */
export function buildDemoPlaylist() {
  const renderedAlbums = DEMO_ALBUM_SEEDS.map((seed, idx) => ({
    seed,
    ...paintSyntheticCover(seed, idx, 256)
  }));

  // Build 56 tracks: Ranks 1..44 use unique albums 0..43,
  // Ranks 45..50 reuse albums 0, 1, 2, 4, 6, 8 (simulating favorite albums with multiple songs!),
  // Ranks 51..56 use unique albums 44..49 (ready to backfill when Deduplicate is enabled!).
  const albumOrder = [
    ...Array.from({ length: 44 }, (_, i) => i),
    0, 1, 2, 4, 6, 8,
    44, 45, 46, 47, 48, 49
  ];

  const tracks = albumOrder.map((albumIdx, trackIdx) => {
    const a = renderedAlbums[albumIdx];
    const isRepeat = trackIdx >= 44 && trackIdx < 50;
    return {
      id: `demo-track-${trackIdx + 1}`,
      rank: trackIdx + 1,
      title: isRepeat ? `${a.seed.album} (Pt. II)` : `${a.seed.album} — Track ${trackIdx + 1}`,
      artist: a.seed.artist,
      album: a.seed.album,
      artworkUrl: a.dataUrl,
      thumbUrl: a.dataUrl,
      artworkKey: a.key,
      image: a.canvas,
      color: a.color
    };
  });

  return {
    ok: true,
    source: 'demo',
    playlistTitle: 'Replay 2026（演示歌单）',
    playlistUrl: 'https://music.apple.com/cn/playlist/replay-2026/demo',
    userName: 'AppleMusic',
    isReplay: true,
    tracks,
    extractedAt: Date.now()
  };
}
